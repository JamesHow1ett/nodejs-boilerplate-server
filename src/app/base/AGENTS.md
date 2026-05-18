<!-- Parent: ../AGENTS.md -->
<!-- Generated: 2026-05-18 | Updated: 2026-05-18 -->

# base

## Purpose
Foundational, framework-adjacent building blocks reused across the codebase. Defines the abstract `ServiceBase` for the service layer (with validation, permission checks, and lifecycle hooks), a `BaseController` that supplies a context-scoped logger, the `ServiceError` class used by services, and a type-safe `fetch` wrapper for outbound HTTP calls.

## Key Files

| File | Description |
|------|-------------|
| `base.controller.ts` | `BaseController` — supplies `this.logger` as a pino child logger tagged with `{ context: this.constructor.name }`. All controllers must extend this. |
| `service.base.ts` | Abstract `ServiceBase<TValidParams, TServiceResult>` — `run() → validate() → checkPermissions() → aroundExecute() → execute() → onSuccess/onError` pipeline. Caches a `Validator` per subclass via `ctor.__validator`. Exposes `validateWithRules()` for ad-hoc validation. |
| `service.error.ts` | `ServiceError<T>` — typed error with `code` (default `'VALIDATION_ERROR'`) and `fields` (record or `ZodError`). `toObject()` returns a JSON-serializable shape. |
| `type-safe-fetch.ts` | `typeSafeFetch<TResponse>(input, init?, options?)` — wrapper around native `fetch`. Throws `HttpError` on non-2xx. Response parsing strategies: `auto`/`json`/`text`/`buffer`. |

## Subdirectories

None.

## For AI Agents

### Working In This Directory
- `ServiceBase` is an abstract class — `execute()` and `checkPermissions()` are abstract and *must* be implemented by subclasses. There are also runtime guards in `run()` for JavaScript callers.
- The `// eslint-disable @typescript-eslint/no-unused-vars` directive at the top of `service.base.ts` is intentional: the `onSuccess`/`onError` default impls accept parameters that are only used by subclasses.
- The `Validator` instance is cached on the class constructor as `__validator`. Be careful not to invalidate this cache when changing how validation rules are attached.
- `validateWithRules()` does *not* share the cache — it instantiates a new `Validator` each call. Use it for dynamic/per-call rule sets.
- `aroundExecute()` is the wrapping seam for cross-cutting concerns (transactions, retries). Subclasses override it and call `proceed(cleanData)` to invoke `execute()`.
- `HttpError` augments standard `Error` with `statusCode` and `statusText`. The default message is `HTTP Error: <code> <text>` if none is provided.

### Testing Requirements
- When adding lifecycle hooks, verify both success and error paths exercise the new code by stubbing `execute()` to throw.
- For `typeSafeFetch`, simulate non-2xx responses to confirm `HttpError` carries `cause` when body reading itself fails.

### Common Patterns
- All controllers extend `BaseController` so they share a logger interface (`this.logger`).
- All services should extend `ServiceBase`. The static `validation` property holds a `ZodType` (e.g., `zod.object({...})`).
- Throw `ServiceError` with structured fields for client-facing validation/business errors.
- Use `HttpError` only for outbound HTTP failures via `typeSafeFetch`.

## Dependencies

### Internal
- `../logger` — pino root logger (used by `BaseController` and `typeSafeFetch`).
- `../validator/schema.validator` — `Validator` class + `IValidator` interface used by `ServiceBase`.

### External
- `zod` — `ZodType`, `ZodError` types in `ServiceBase` and `ServiceError`.
- `fastify` — `FastifyBaseLogger` type imported by `BaseController`.

<!-- MANUAL: -->
