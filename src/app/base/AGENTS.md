<!-- Parent: ../AGENTS.md -->
<!-- Generated: 2026-05-18 | Updated: 2026-06-08 -->

# base

## Purpose
Foundational, framework-adjacent building blocks reused across the codebase: a `BaseController` that supplies a context-scoped logger, and a type-safe `fetch` wrapper for outbound HTTP calls.

> **Moved out:** the service layer (`ServiceBase`, `ServiceError`) and the `Validator` wrapper were extracted into the external **`@oskorokhod/usecase`** package. Import them from `'@oskorokhod/usecase'` — there are no local `service.base.ts` / `service.error.ts` files anymore. See the root `CLAUDE.md` → "Consuming @oskorokhod/usecase".

## Key Files

| File | Description |
|------|-------------|
| `base.controller.ts` | `BaseController` — supplies `this.logger` as a pino child logger tagged with `{ context: this.constructor.name }`. All controllers must extend this. |
| `type-safe-fetch.ts` | `typeSafeFetch<TResponse>(input, init?, options?)` — wrapper around native `fetch`. Throws `HttpError` on non-2xx. Response parsing strategies: `auto`/`json`/`text`/`buffer`. |

## Subdirectories

None.

## For AI Agents

### Working In This Directory
- `HttpError` augments standard `Error` with `statusCode` and `statusText`. The default message is `HTTP Error: <code> <text>` if none is provided.
- For `ServiceBase`/`ServiceError` behavior (the pipeline, the per-subclass `__validator` cache, `aroundExecute`, `validateWithRules`), see the `@oskorokhod/usecase` package README — that logic no longer lives here.

### Testing Requirements
- For `typeSafeFetch`, simulate non-2xx responses to confirm `HttpError` carries `cause` when body reading itself fails.

### Common Patterns
- All controllers extend `BaseController` so they share a logger interface (`this.logger`).
- All services should extend `ServiceBase` imported from `'@oskorokhod/usecase'`. The static `validation` property holds a `ZodType` (e.g., `zod.object({...})`).
- Throw `ServiceError` (from `'@oskorokhod/usecase'`) with structured fields for client-facing validation/business errors.
- Use `HttpError` only for outbound HTTP failures via `typeSafeFetch`.

## Dependencies

### Internal
- `../logger` — pino root logger (used by `BaseController` and `typeSafeFetch`).

### External
- `@oskorokhod/usecase` — `ServiceBase`, `ServiceError`, `Validator`/`IValidator` (the extracted service layer).
- `fastify` — `FastifyBaseLogger` type imported by `BaseController`.

<!-- MANUAL: -->
