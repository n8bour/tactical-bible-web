import {
  FORMATION_BY_ID,
  FORMATIONS,
  MENTALITIES,
  PI_BY_KEY,
  PLAYER_INSTRUCTIONS,
  ROLE_BY_ID,
  ROLES,
  rolesForSlot,
  TEAM_INSTRUCTIONS,
  TI_BY_KEY,
  TI_DEFAULTS,
  type PIKey,
  type TIKey,
} from '../data';
import { getFormation } from './pitch';
import { isFmfArchive, parseFmfTactic } from './fmf';
import type { FmfImportResult, TacticConfig } from './types';

// ── 1. Compact Shareable URL Hash Serialization ───────────────────────────────

export function serializeTacticToHash(config: TacticConfig): string {
  const params = new URLSearchParams();
  params.set('v', '1');
  if (config.name && config.name.trim()) {
    params.set('n', config.name.trim());
  }
  params.set('ip', config.ipFormation);
  params.set('oop', config.oopFormation);
  params.set('m', String(Math.max(0, Math.min(6, Math.round(config.mentality)))));

  const ipForm = getFormation(config.ipFormation);
  const oopForm = getFormation(config.oopFormation);

  const nonDefaultTis = Object.entries(config.tis)
    .filter(([k, v]) => {
      const def = TI_BY_KEY[k as TIKey];
      return def !== undefined && typeof v === 'number' && v !== def.defaultIndex;
    })
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${k}:${v}`);
  if (nonDefaultTis.length > 0) {
    params.set('ti', nonDefaultTis.join(','));
  }

  const ipDefaults = new Map(ipForm.slots.map((s) => [s.code, s.defaultIpRole]));
  const nonDefaultIpRoles = Object.entries(config.ipRoles)
    .filter(([slot, rid]) => ipDefaults.has(slot) && rid !== ipDefaults.get(slot))
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([slot, rid]) => `${slot}:${rid}`);
  if (nonDefaultIpRoles.length > 0) {
    params.set('ir', nonDefaultIpRoles.join(','));
  }

  const oopDefaults = new Map(oopForm.slots.map((s) => [s.code, s.defaultOopRole]));
  const nonDefaultOopRoles = Object.entries(config.oopRoles)
    .filter(([slot, rid]) => oopDefaults.has(slot) && rid !== oopDefaults.get(slot))
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([slot, rid]) => `${slot}:${rid}`);
  if (nonDefaultOopRoles.length > 0) {
    params.set('or', nonDefaultOopRoles.join(','));
  }

  const piEntries = Object.entries(config.pis)
    .filter(([, list]) => Array.isArray(list) && list.length > 0)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([slot, list]) => `${slot}:${list.join('.')}`);
  if (piEntries.length > 0) {
    params.set('pi', piEntries.join(','));
  }

  return params.toString();
}

export function parseTacticFromHash(query: string): Partial<TacticConfig> | null {
  if (!query || typeof query !== 'string') return null;
  let clean = query.trim();
  const qIdx = clean.indexOf('?');
  if (qIdx >= 0) {
    clean = clean.slice(qIdx + 1);
  } else if (clean.startsWith('#')) {
    clean = clean.slice(1);
  }
  if (!clean) return null;

  const params = new URLSearchParams(clean);
  const result: Partial<TacticConfig> = {};
  let hasAny = false;

  const name = params.get('n');
  if (name && name.trim()) {
    result.name = name.trim();
    hasAny = true;
  }

  const ip = params.get('ip');
  if (ip && FORMATION_BY_ID[ip]) {
    result.ipFormation = ip;
    hasAny = true;
  }

  const oop = params.get('oop');
  if (oop && FORMATION_BY_ID[oop]) {
    result.oopFormation = oop;
    hasAny = true;
  }

  const mRaw = params.get('m');
  if (mRaw !== null && mRaw !== '') {
    const mNum = Number(mRaw);
    if (Number.isInteger(mNum) && mNum >= 0 && mNum <= 6) {
      result.mentality = mNum;
      hasAny = true;
    }
  }

  const tiRaw = params.get('ti');
  if (tiRaw) {
    const tis: Record<string, number> = { ...TI_DEFAULTS };
    for (const pair of tiRaw.split(',')) {
      const [k, vRaw] = pair.split(':');
      const def = TI_BY_KEY[k as TIKey];
      const v = Number(vRaw);
      if (def && Number.isInteger(v) && v >= 0 && v < def.options.length) {
        tis[k] = v;
        hasAny = true;
      }
    }
    result.tis = tis;
  }

  const irRaw = params.get('ir');
  if (irRaw) {
    const ipRoles: Record<string, string> = {};
    if (result.ipFormation) {
      for (const s of getFormation(result.ipFormation).slots) {
        ipRoles[s.code] = s.defaultIpRole;
      }
    }
    for (const pair of irRaw.split(',')) {
      const [slot, rid] = pair.split(':');
      if (slot && rid && ROLE_BY_ID[rid]?.phase === 'ip') {
        ipRoles[slot] = rid;
        hasAny = true;
      }
    }
    result.ipRoles = ipRoles;
  }

  const orRaw = params.get('or');
  if (orRaw) {
    const oopRoles: Record<string, string> = {};
    if (result.oopFormation) {
      for (const s of getFormation(result.oopFormation).slots) {
        oopRoles[s.code] = s.defaultOopRole;
      }
    }
    for (const pair of orRaw.split(',')) {
      const [slot, rid] = pair.split(':');
      if (slot && rid && ROLE_BY_ID[rid]?.phase === 'oop') {
        oopRoles[slot] = rid;
        hasAny = true;
      }
    }
    result.oopRoles = oopRoles;
  }

  const piRaw = params.get('pi');
  if (piRaw) {
    const pis: Record<string, PIKey[]> = {};
    for (const entry of piRaw.split(',')) {
      const [slot, keysStr] = entry.split(':');
      if (!slot || !keysStr) continue;
      const validKeys = keysStr
        .split('.')
        .filter((k): k is PIKey => Boolean(PI_BY_KEY[k as PIKey]));
      if (validKeys.length > 0) {
        pis[slot] = validKeys;
        hasAny = true;
      }
    }
    result.pis = pis;
  }

  return hasAny ? result : null;
}

// ── 2. Lossless JSON Export (`tactical-bible-v1`) ─────────────────────────────

interface TacticalBibleJsonV1 {
  schema: 'tactical-bible-v1';
  name?: string;
  ipFormation: string;
  oopFormation: string;
  mentality: number;
  tis: Record<string, number>;
  ipRoles: Record<string, string>;
  oopRoles: Record<string, string>;
  pis: Record<string, PIKey[]>;
}

export function exportTacticJson(config: TacticConfig): string {
  const payload: TacticalBibleJsonV1 = {
    schema: 'tactical-bible-v1',
    ...(config.name ? { name: config.name } : {}),
    ipFormation: config.ipFormation,
    oopFormation: config.oopFormation,
    mentality: config.mentality,
    tis: { ...config.tis },
    ipRoles: { ...config.ipRoles },
    oopRoles: { ...config.oopRoles },
    pis: Object.fromEntries(
      Object.entries(config.pis).map(([slot, list]) => [slot, [...list]]),
    ),
  };
  return JSON.stringify(payload, null, 2);
}

// ── 3. File Import: `tactical-bible-v1` JSON & FM `.fmf` Binary ──────────────

function stripExt(name?: string): string {
  if (!name) return 'Imported Tactic';
  return name.replace(/\.(fmf|json)$/i, '').trim() || 'Imported Tactic';
}

function parseJsonTactic(text: string, fileName?: string): FmfImportResult {
  try {
    const raw = JSON.parse(text) as Record<string, unknown>;
    if (!raw || typeof raw !== 'object') {
      return {
        ok: false,
        format: 'json',
        confidence: 'fallback',
        tacticName: stripExt(fileName),
        tactic: {},
        matched: [],
        warnings: [],
        error: 'JSON root must be an object.',
      };
    }

    const matched: string[] = [];
    const warnings: string[] = [];
    const tactic: Partial<TacticConfig> = {};

    if (raw.schema === 'tactical-bible-v1') {
      matched.push('Schema: tactical-bible-v1');
    } else {
      warnings.push('Missing "schema": "tactical-bible-v1"; imported matching fields defensively.');
    }

    const tacticName =
      typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim() : stripExt(fileName);
    tactic.name = tacticName;

    if (typeof raw.ipFormation === 'string' && FORMATION_BY_ID[raw.ipFormation]) {
      tactic.ipFormation = raw.ipFormation;
      matched.push(`IP Formation: ${raw.ipFormation}`);
    } else if (raw.ipFormation !== undefined) {
      warnings.push(`Unknown IP formation "${String(raw.ipFormation)}" ignored.`);
    }

    if (typeof raw.oopFormation === 'string' && FORMATION_BY_ID[raw.oopFormation]) {
      tactic.oopFormation = raw.oopFormation;
      matched.push(`OOP Formation: ${raw.oopFormation}`);
    } else if (raw.oopFormation !== undefined) {
      warnings.push(`Unknown OOP formation "${String(raw.oopFormation)}" ignored.`);
    }

    if (typeof raw.mentality === 'number' && raw.mentality >= 0 && raw.mentality <= 6) {
      tactic.mentality = Math.round(raw.mentality);
      matched.push(`Mentality: ${MENTALITIES[tactic.mentality].name}`);
    }

    if (raw.tis && typeof raw.tis === 'object') {
      const tis: Record<string, number> = { ...TI_DEFAULTS };
      let tiCount = 0;
      for (const [k, v] of Object.entries(raw.tis as Record<string, unknown>)) {
        const def = TI_BY_KEY[k as TIKey];
        if (def && typeof v === 'number' && v >= 0 && v < def.options.length) {
          tis[k] = Math.round(v);
          tiCount++;
        }
      }
      tactic.tis = tis;
      if (tiCount > 0) matched.push(`${tiCount} Team Instructions`);
    }

    if (raw.ipRoles && typeof raw.ipRoles === 'object') {
      const ipRoles: Record<string, string> = {};
      for (const [slot, rid] of Object.entries(raw.ipRoles as Record<string, unknown>)) {
        if (typeof rid === 'string' && ROLE_BY_ID[rid]?.phase === 'ip') {
          ipRoles[slot] = rid;
        }
      }
      tactic.ipRoles = ipRoles;
      if (Object.keys(ipRoles).length > 0) {
        matched.push(`${Object.keys(ipRoles).length} IP Roles`);
      }
    }

    if (raw.oopRoles && typeof raw.oopRoles === 'object') {
      const oopRoles: Record<string, string> = {};
      for (const [slot, rid] of Object.entries(raw.oopRoles as Record<string, unknown>)) {
        if (typeof rid === 'string' && ROLE_BY_ID[rid]?.phase === 'oop') {
          oopRoles[slot] = rid;
        }
      }
      tactic.oopRoles = oopRoles;
      if (Object.keys(oopRoles).length > 0) {
        matched.push(`${Object.keys(oopRoles).length} OOP Roles`);
      }
    }

    if (raw.pis && typeof raw.pis === 'object') {
      const pis: Record<string, PIKey[]> = {};
      let piTotal = 0;
      for (const [slot, list] of Object.entries(raw.pis as Record<string, unknown>)) {
        if (Array.isArray(list)) {
          const valid = list.filter(
            (k): k is PIKey => typeof k === 'string' && Boolean(PI_BY_KEY[k as PIKey]),
          );
          if (valid.length > 0) {
            pis[slot] = valid;
            piTotal += valid.length;
          }
        }
      }
      tactic.pis = pis;
      if (piTotal > 0) matched.push(`${piTotal} Player Instructions`);
    }

    const isExact = raw.schema === 'tactical-bible-v1' && warnings.length === 0;
    return {
      ok: matched.length > 0,
      format: 'json',
      confidence: isExact ? 'exact' : matched.length > 0 ? 'partial' : 'fallback',
      tacticName,
      tactic,
      matched,
      warnings,
      ...(matched.length === 0 ? { error: 'No recognizable tactical fields found in JSON.' } : {}),
    };
  } catch (err) {
    return {
      ok: false,
      format: 'json',
      confidence: 'fallback',
      tacticName: stripExt(fileName),
      tactic: {},
      matched: [],
      warnings: [],
      error: `Invalid JSON: ${err instanceof Error ? err.message : String(err)}`,
    };
  }
}

export async function parseTacticFile(
  bytes: Uint8Array,
  fileName?: string,
): Promise<FmfImportResult> {
  const fallbackName = stripExt(fileName);
  if (!bytes || bytes.byteLength === 0) {
    return {
      ok: false,
      format: 'unknown',
      confidence: 'fallback',
      tacticName: fallbackName,
      tactic: {},
      matched: [],
      warnings: [],
      error: 'File is empty.',
    };
  }

  // Path A: JSON (`tactical-bible-v1`)
  const headText = new TextDecoder('utf-8', { fatal: false })
    .decode(bytes.subarray(0, Math.min(bytes.byteLength, 64)))
    .trimStart();
  if (headText.startsWith('{') || fileName?.toLowerCase().endsWith('.json')) {
    const fullText = new TextDecoder('utf-8', { fatal: false }).decode(bytes);
    return parseJsonTactic(fullText, fileName);
  }

  if (isFmfArchive(bytes) || fileName?.toLowerCase().endsWith('.fmf')) {
    return parseFmfTactic(bytes, fallbackName);
  }

  return {
    ok: false,
    format: 'unknown',
    confidence: 'fallback',
    tacticName: fallbackName,
    tactic: {},
    matched: [],
    warnings: [],
    error: 'Could not recognize file format. Upload a Tactical Bible .json or Football Manager .fmf file.',
  };
}
