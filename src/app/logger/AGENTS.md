<!-- Parent: ../AGENTS.md -->
<!-- Generated: 2026-05-18 | Updated: 2026-05-18 -->

# logger

## Purpose
Centralized pino-based logging configuration. Exposes a singleton `logger` instance for module-level logging and a `getLoggerOptions(testStream?)` factory that the Fastify server uses to inject a configured logger (or a test stream).

## Key Files

| File | Description |
|------|-------------|
| `index.ts` | `baseLoggerOptions` (level + formatters + redact list), `getLogStream(testStream?)` (pretty in dev, stdout otherwise, override for tests), `logger` (singleton pino instance), `getLoggerOptions(testStream?)` (returns full options including stream for Fastify). |

## Subdirectories

None.

## For AI Agents

### Working In This Directory
- The dev mode flag derives from `config.NODE_ENV === 'dev'`. `local` and `production` both skip pretty-printing.
- Redaction is *disabled in dev* and active outside of dev. The redact list covers common secrets: `authorization` headers, `password`, `token`, `secret`, `creditCard`, `cvv`, `email`, `mobile`, `accessToken`, `idToken`, `refreshToken`, `sessionId`, and assorted wildcard variants (`*.password`, etc.). When introducing new sensitive fields, add them here.
- `getLoggerOptions` returns a shape Fastify accepts directly: `{ ...baseLoggerOptions, stream }`. Do not remove the `stream` property — Fastify uses it instead of the default destination.
- The fallback log level is `debug` in dev and `info` otherwise. `config.API_LOG_LEVEL` overrides both.
- Prefer the exported `logger` over manually constructing pino instances. For component-scoped logging, use `.child({ context: 'foo' })` (see `BaseController` for a worked example).

### Testing Requirements
- Pass a custom `DestinationStream` to `getLoggerOptions(testStream)` (or `createServer(testStream)` in `../server.ts`) to capture log output during tests.

### Common Patterns
- Level formatter outputs `{ level: 'info' }` instead of pino's default numeric level.
- Pretty printing uses `colorize`, time format `HH:MM:ss Z`, hides `pid` and `hostname`.

## Dependencies

### Internal
- `../config/app.config` — provides `NODE_ENV` and `API_LOG_LEVEL`.
- Consumed by virtually every module that logs (`server.ts`, `server-setup.ts`, `BaseController`, error handler, `typeSafeFetch`, …).

### External
- `pino` — core logger.
- `pino-pretty` — dev-mode pretty stream.

<!-- MANUAL: -->
