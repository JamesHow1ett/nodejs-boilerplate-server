<!-- Parent: ../AGENTS.md -->
<!-- Generated: 2026-05-18 | Updated: 2026-05-18 -->

# src

## Purpose
Top-level source directory. Contains the application entry point and the process-level bootstrap/shutdown logic. Application code (routes, plugins, DI, services) lives one level deeper under `app/`.

## Key Files

| File | Description |
|------|-------------|
| `main.ts` | Production entry point — single call to `startApplication()` from `server-setup.ts`. Compiled to `dist/main.js`. |
| `server-setup.ts` | Process-level lifecycle — `bootstrap`, `gracefulShutdown`, `registerProcessHandlers`, `startApplication`. Wires SIGTERM/SIGINT, `uncaughtException`, and `unhandledRejection` to a graceful shutdown with a configurable timeout (defaults to 10s, controlled by `SHUTDOWN_TIMEOUT_MS`). |

## Subdirectories

| Directory | Purpose |
|-----------|---------|
| `app/` | Fastify application — DI, routes, plugins, schemas, controllers, base classes (see `app/AGENTS.md`) |

## For AI Agents

### Working In This Directory
- Keep `main.ts` minimal — only the call into `startApplication()`. Process-handling logic belongs in `server-setup.ts`.
- The `serverInstance` and `isShuttingDown` flags in `server-setup.ts` form a guard against double-shutdown — preserve that invariant when modifying.
- Server creation (`createServer`/`startServer`) lives in `src/app/server.ts`, not here. `src/` is the *process* layer; `src/app/` is the *application* layer.
- When using `@app/...` imports, they resolve to `src/app/...` via the `tsconfig.json` path alias.

### Testing Requirements
- Validate that the process exits cleanly under SIGTERM/SIGINT by sending a signal while `npm run dev` is active.
- Confirm the forced-exit timer fires by injecting a never-resolving close; do not commit such test scaffolding.

### Common Patterns
- All async errors during bootstrap are caught and logged with `logger.fatal` before `process.exit(1)`.
- Shutdown handlers use `void` to detach the returned promise (signals are sync-fire-and-forget).

## Dependencies

### Internal
- `app/server` — provides `startServer()` used by `bootstrap()`.
- `app/logger` — pino logger used for shutdown/bootstrap logging.
- `app/config/app.config` — supplies `SHUTDOWN_TIMEOUT_MS`.

### External
- `fastify` — only for the `FastifyInstance` type used in the cached server reference.

<!-- MANUAL: -->
