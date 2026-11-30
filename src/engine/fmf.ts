import { decompress as zstdDecompress } from 'fzstd';
import { FORMATIONS, rolesForSlot, type FormationDef, type RolePhase } from '../data';
import { FM27_IP_ROLE_IDS, FM27_OOP_ROLE_IDS, FM27_POSITION_SLOTS } from './fmfCatalog';
import type { FmfImportResult } from './types';

/**
 * Football Manager `.fmf` tactic archive (FMF v8) reader.
 *
 * Container: a 9-byte section header `[02 01][tag][08 00 00]` (`fmf.` = plain, `afe.` = encrypted by
 * FM27), a u64 size, a u64 `17`, a `03` byte, the entry payload, then a second header whose zstd
 * body is the table of contents (title, root files, root folders, nested folders).
 *
 * Plain plan (`.tac` entry, zstd): `03 01 "cat." 22 00` + plan. The plan is `22` + u16 revision +
 * u32 name length + UTF-8 name, a `LLUN` player-block marker, then 11 slots of two 50-byte records
 * (In Possession, then Out of Possession) followed by one mapping byte. Record: u16 revision, `02`,
 * u32 FM position mask at +3, u64 role|duty flags at +42.
 *
 * Encrypted (`afe.`) archives cannot be read without FM27's key and are rejected.
 */

const SECTION_HEADER_LEN = 9;
const PREAMBLE_LEN = SECTION_HEADER_LEN + 17;
const TAG_PLAIN = 'fmf.';
const TAG_ENCRYPTED = 'afe.';
const TAC_CONTENT_HEADER = [0x03, 0x01, 0x63, 0x61, 0x74, 0x2e]; // 03 01 "cat."
const TAC_CONTENT_PREFIX_LEN = 8;
const PLAYER_BLOCK_MARKER = 0x4e554c4c; // little-endian bytes "LLUN"
const RECORD_LEN = 50;
const RECORD_FLAGS_OFFSET = 42;
const SLOT_COUNT = 11;
/** Clears FM27 duty bits, leaving only the single role bit. */
const ROLE_MASK = 0xfffffffbf91fffffn;
const ENCRYPTED_MESSAGE =
  'This .fmf is encrypted by Football Manager 27, so its tactic cannot be read. Board not changed. ' +
  'Export the tactic as .json from this app instead.';

interface FmfEntry {
  name: string;
  ext: string;
  offset: number;
  stored: number;
}

interface FmfArchive {
  title: string;
  entries: FmfEntry[];
  payload: Uint8Array;
}

export interface FmfPlanRecord {
  /** FM27 position mask, e.g. `0x200010` (DCR). */
  position: number;
  /** Role flags including duty bits; mask with `ROLE_MASK` before lookup. */
  roleFlags: bigint;
}

interface FmfPlan {
  name: string;
  /** Index 0 = In Possession, 1 = Out of Possession. */
  phases: [FmfPlanRecord[], FmfPlanRecord[]];
}

class Cursor {
  private readonly view: DataView;
  constructor(
    readonly bytes: Uint8Array,
    public pos = 0,
  ) {
    this.view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  }
  private take(n: number): number {
    if (this.pos + n > this.bytes.byteLength) throw new Error('unexpected end of data');
    const at = this.pos;
    this.pos += n;
    return at;
  }
  u8(): number {
    return this.bytes[this.take(1)];
  }
  u16(): number {
    return this.view.getUint16(this.take(2), true);
  }
  u32(): number {
    return this.view.getUint32(this.take(4), true);
  }
  u64(): bigint {
    return this.view.getBigUint64(this.take(8), true);
  }
  size(): number {
    const v = this.u64();
    if (v > BigInt(Number.MAX_SAFE_INTEGER)) throw new Error('size field out of range');
    return Number(v);
  }
  str(): string {
    const len = this.u32();
    if (len > 4096) throw new Error('string field out of range');
    const at = this.take(len);
    return new TextDecoder('utf-8').decode(this.bytes.subarray(at, at + len));
  }
}

function sectionTag(bytes: Uint8Array, at: number): string | null {
  if (at + SECTION_HEADER_LEN > bytes.byteLength) return null;
  if (bytes[at] !== 0x02 || bytes[at + 1] !== 0x01) return null;
  if (bytes[at + 6] !== 0x08 || bytes[at + 7] !== 0x00 || bytes[at + 8] !== 0x00) return null;
  return String.fromCharCode(bytes[at + 2], bytes[at + 3], bytes[at + 4], bytes[at + 5]);
}

/** True when the bytes start with an FMF section header, plain or encrypted. */
export function isFmfArchive(bytes: Uint8Array): boolean {
  const tag = sectionTag(bytes, 0);
  return tag === TAG_PLAIN || tag === TAG_ENCRYPTED;
}

function readTocFolder(c: Cursor, out: FmfEntry[], depth: number): void {
  if (depth > 8) throw new Error('archive directory nested too deeply');
  const files = c.u32();
  for (let i = 0; i < files; i++) {
    const name = c.str();
    const ext = c.str();
    const offset = c.size();
    const stored = c.size();
    c.u64(); // uncompressed size
    c.pos += 16; // created and modified timestamps
    out.push({ name, ext, offset, stored });
  }
  const folders = c.u32();
  for (let i = 0; i < folders; i++) {
    c.str(); // folder name
    readTocFolder(c, out, depth + 1);
  }
}

function readArchive(bytes: Uint8Array): FmfArchive {
  if (sectionTag(bytes, 0) === null) throw new Error('missing FMF header');
  const head = new Cursor(bytes, SECTION_HEADER_LEN);
  const total = head.size();
  if (head.u64() !== 17n || head.u8() !== 3 || total < 17) throw new Error('unsupported FMF header');
  const tocAt = SECTION_HEADER_LEN + total;
  if (sectionTag(bytes, tocAt) !== TAG_PLAIN) throw new Error('missing FMF table of contents');

  const toc = new Cursor(zstdDecompress(bytes.subarray(tocAt + SECTION_HEADER_LEN)));
  const title = toc.str();
  const entries: FmfEntry[] = [];
  readTocFolder(toc, entries, 0);
  return { title, entries, payload: bytes.subarray(PREAMBLE_LEN, tocAt) };
}

function extractTacPlan(archive: FmfArchive): Uint8Array {
  const tac = archive.entries.find((e) => e.ext === '.tac');
  if (!tac) throw new Error('archive has no .tac tactic entry');
  if (tac.offset + tac.stored > archive.payload.byteLength) throw new Error('.tac entry out of bounds');
  const content = zstdDecompress(archive.payload.subarray(tac.offset, tac.offset + tac.stored));
  if (!TAC_CONTENT_HEADER.every((b, i) => content[i] === b)) throw new Error('.tac entry is not a plain tactic plan');
  return content.subarray(TAC_CONTENT_PREFIX_LEN);
}

function indexOfU32(bytes: Uint8Array, value: number, from: number): number {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  for (let o = from; o + 4 <= bytes.byteLength; o++) {
    if (view.getUint32(o, true) === value) return o;
  }
  return -1;
}

function decodeTacPlan(plan: Uint8Array): FmfPlan {
  const c = new Cursor(plan, 1);
  const revision = c.u16();
  c.pos = 8;
  const name = c.str();

  const marker = indexOfU32(plan, PLAYER_BLOCK_MARKER, c.pos);
  if (marker < 0) throw new Error('plan has no player block');
  c.pos = marker + 4;

  const phases: [FmfPlanRecord[], FmfPlanRecord[]] = [[], []];
  for (let slot = 0; slot < SLOT_COUNT; slot++) {
    for (const phase of phases) {
      const start = c.pos;
      if (c.u16() !== revision || c.u8() !== 0x02) throw new Error('unexpected player record layout');
      const position = c.u32();
      c.pos = start + RECORD_FLAGS_OFFSET;
      phase.push({ position, roleFlags: c.u64() });
      c.pos = start + RECORD_LEN;
    }
    c.u8(); // IP→OOP player mapping; not needed for the board
  }
  return { name, phases };
}

interface PhaseImport {
  formation: FormationDef;
  roles: Record<string, string>;
  matched: string[];
  warnings: string[];
}

function importPhase(records: readonly FmfPlanRecord[], phase: RolePhase): PhaseImport {
  const label = phase === 'ip' ? 'In Possession' : 'Out of Possession';
  const codes = records.map((r) => {
    const code = FM27_POSITION_SLOTS.get(r.position);
    if (!code) throw new Error(`${label} uses FM27 position 0x${r.position.toString(16)}, which has no slot here.`);
    return code;
  });
  const formation = FORMATIONS.find(
    (f) => f.slots.length === codes.length && codes.every((c) => f.slots.some((s) => s.code === c)),
  );
  if (!formation) {
    throw new Error(`${label} shape (${codes.join(' ')}) is not one of this app's formations. Board not changed.`);
  }

  const slotCodes = formation.slots.map((s) => s.code);
  const roleIds = phase === 'ip' ? FM27_IP_ROLE_IDS : FM27_OOP_ROLE_IDS;
  const roles: Record<string, string> = {};
  const matched: string[] = [];
  const warnings: string[] = [];
  records.forEach((r, i) => {
    const code = codes[i];
    const slot = formation.slots.find((s) => s.code === code)!;
    const fallback = phase === 'ip' ? slot.defaultIpRole : slot.defaultOopRole;
    const roleId = roleIds.get(r.roleFlags & ROLE_MASK);
    if (!roleId) {
      roles[code] = fallback;
      warnings.push(`${label} ${code}: unrecognised FM27 role flags; kept ${fallback}.`);
      return;
    }
    if (!rolesForSlot(code, slotCodes, phase).some((role) => role.id === roleId)) {
      roles[code] = fallback;
      warnings.push(`${label} ${code}: FM27 role ${roleId} is not valid in this slot; kept ${fallback}.`);
      return;
    }
    roles[code] = roleId;
    matched.push(`${label} ${code} → ${roleId}`);
  });
  return { formation, roles, matched, warnings };
}

/** Parses a plain FMF v8 tactic. Encrypted and unrecognised archives return `ok: false`. */
export function parseFmfTactic(bytes: Uint8Array, fallbackName: string): FmfImportResult {
  const fail = (error: string, tacticName = fallbackName): FmfImportResult => ({
    ok: false,
    format: 'fmf',
    confidence: 'fallback',
    tacticName,
    tactic: {},
    matched: [],
    warnings: [],
    error,
  });

  if (sectionTag(bytes, 0) === TAG_ENCRYPTED) return fail(ENCRYPTED_MESSAGE);

  let plan: FmfPlan;
  try {
    plan = decodeTacPlan(extractTacPlan(readArchive(bytes)));
  } catch (err) {
    return fail(`Could not read this .fmf tactic: ${err instanceof Error ? err.message : String(err)}. Board not changed.`);
  }

  try {
    const ip = importPhase(plan.phases[0], 'ip');
    const oop = importPhase(plan.phases[1], 'oop');
    return {
      ok: true,
      format: 'fmf',
      confidence: 'partial',
      tacticName: plan.name || fallbackName,
      tactic: {
        ipFormation: ip.formation.id,
        oopFormation: oop.formation.id,
        ipRoles: ip.roles,
        oopRoles: oop.roles,
      },
      matched: [`In Possession shape: ${ip.formation.id}`, `Out of Possession shape: ${oop.formation.id}`, ...ip.matched, ...oop.matched],
      warnings: [
        ...ip.warnings,
        ...oop.warnings,
        'Mentality, team instructions and player instructions are not read from .fmf files and were left unchanged.',
      ],
    };
  } catch (err) {
    return fail(err instanceof Error ? err.message : String(err), plan.name || fallbackName);
  }
}
