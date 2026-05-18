<!-- Parent: ../AGENTS.md -->
<!-- Generated: 2026-05-18 | Updated: 2026-05-18 -->

# config

## Purpose
Centralized, validated application configuration. Parses `process.env` at startup through a Zod schema, exposing a strongly-typed `config` object and an inferred `Config` type for the rest of the codebase.

## Key Files

| File | Description |
|------|-------------|
| `app.config.ts` | Defines `configSchema` (Zod), parses `process.env` once at module load, and exports the resulting `config` plus the `Config` type. Current keys: `SHUTDOWN_TIMEOUT_MS`, `NODE_ENV`, `API_PORT`, `API_HOST`, `API_PROTOCOL`, `API_LOG_LEVEL`. Database keys are commented placeholders. |

## Subdirectories

None.

## For AI Agents

### Working In This Directory
- Configuration is parsed at *module import time*. Any code that imports `config` from this file relies on `process.env` being populated before the import is evaluated (early in the bootstrap).
- `zod.coerce.number()` is used for numeric env vars — env values arrive as strings.
- `NODE_ENV` is constrained to `'local' | 'dev' | 'production'` and defaults to `'dev'`.
- `API_LOG_LEVEL` is constrained to pino's level enum (`fatal`/`error`/`warn`/`info`/`debug`/`trace`/`silent`).
- When adding a new env var, give it a sensible `.default()` unless the value is genuinely required — missing required values will throw at startup, which is intentional but should be explicit.
- The commented-out `DATABASE_URL`/`DB_*` block is a known placeholder for when persistence is added.

### Testing Requirements
- Smoke test by setting env values (`API_PORT=4000 npm run dev`) and confirming `Server listening on ...` logs reflect them.
- To exercise validation failures, set an invalid value (e.g. `NODE_ENV=foo`) and confirm the process exits with a Zod error.

### Common Patterns
- Always import `config` (not `process.env`) elsewhere in the codebase — this preserves the contract that env vars are validated and typed.

## Dependencies

### Internal
None (this module is a leaf).

### External
- `zod` — schema definition and parsing.

<!-- MANUAL: -->
