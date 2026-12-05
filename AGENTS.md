# AGENTS.md

## Context & Token Hygiene

- **Do not read, search, or list** generated or vendored paths:
  - `node_modules/`
  - `dist/`
  - `.wrangler/`
  - `test-results/`, `playwright-report/`
  - `.git/`
  - `package-lock.json` (large lockfile — check `package.json` instead)
- When searching or listing files, scope to `src/`, `test/`, `e2e/`, or `public/` rather than recursing from the repository root.

## Project Structure

- `src/data/` — Structured tactical knowledge base (roles, formations, instructions, attributes, guides, sources).
- `src/engine/` — Pure deterministic TypeScript tactical engine (no DOM/React imports, no `Math.random`).
- `src/components/` & `src/views/` — React 19 + `@ui-sdk/react` UI (`TacticsView`, `RolesView`, `InstructionsView`, `GuidesView`).
- `test/` — Vitest unit tests (data integrity + engine).
- `e2e/` — Playwright end-to-end tests.

## Commands

Requires Node `>=22`:

- `npm run typecheck` — Strict TypeScript check (`tsc --noEmit`)
- `npm test` — Vitest unit tests (`vitest run`)
- `npm run build` — Production build (`vite build` → `dist/`)
- `npm run e2e` — Playwright E2E suite (runs against built preview)

## Conventions

- Keep `README.md` updated in the same change as the code.
- Keep `src/engine/` pure and deterministic (no React/DOM imports or `Math.random`).

## Autonomy

- **Do without asking** (easy to undo): edit code, data and tests; run `npm run typecheck`, `npm test`, `npm run build`, `npm run e2e`; create local branches and commits.
- **Ask first** (hard to undo): deploying, `git push`, changing tactical facts in `src/data/` without a cited source in `sources`, and deleting files you did not create.
- Never present a tactical claim as fact unless it is in `src/data/` or a cited source; say when something is an inference.

## Sessions

- One task per session. Before ending a long session, or when asked for a handoff, write `handoff.md` at the repo root: what was decided and why, what is done and left, the files that matter, what was tried and failed. Keep it under one page. Do not commit it.
