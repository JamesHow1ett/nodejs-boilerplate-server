# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

| Task | Command |
|------|---------|
| Dev server (hot reload via nodemon + tsx) | `npm run dev` |
| Type-check only (no emit) | `npm run typecheck` |
| Lint | `npm run lint` |
| Lint with autofix | `npm run lint:fix` |
| Format (Prettier) | `npm run format` |
| Check formatting | `npm run format:check` |
| Production bundle (esbuild → `dist/main.js`) | `npm run build` |
| Run built bundle | `npm run start` |

Unit and property tests run via `npm test` (Vitest). Verify changes via `typecheck`, `lint`, `build`, `npm test`, and manual curl against `/health` and `/health/ping`.

### Consuming @oskorokhod/usecase
The service-layer core (`ServiceBase`, `ServiceError`, `Validator`) is an external dependency: **[`@oskorokhod/usecase`](https://www.npmjs.com/package/@oskorokhod/usecase)**, published to the public npm registry. A plain `npm install` pulls it in — no special registry configuration required.

`zod` (`^4.3.6`, already a direct dependency here) satisfies the package's peer dependency and is shared as a single instance — do not let a second zod copy slip in.

## Architecture

### Two-layer entry point
The startup path crosses two files for a reason — keep them separated:

- `src/main.ts` is the minimal entry compiled by esbuild. It only invokes `startApplication()`.
- `src/server-setup.ts` owns *process-level* concerns: SIGTERM/SIGINT/`uncaughtException`/`unhandledRejection` handlers, a guarded `gracefulShutdown(signal)` with a forced-exit timer (`config.SHUTDOWN_TIMEOUT_MS`, default 10s), and a `serverInstance`/`isShuttingDown` invariant against double-shutdown.
- `src/app/server.ts` owns *Fastify* concerns: `createServer(testStream?)` builds the instance with the Zod type-provider and a configurable logger stream (for tests); `startServer()` calls `listen()`.
- `src/app/app.ts` is the composition root: register plugins → set global error handler → register routes. **Order matters** — see below.

### Plugin order is load-bearing
`src/app/plugins/register.ts` composes plugins in this exact order:
1. `axilix.plugin.ts` (Awilix DI — note the misspelled filename) — registers `@fastify/awilix` then calls `diContainer.initialize(fastify)`.
2. `cors.plugin.ts`
3. `cookie.plugin.ts`

Routes resolve dependencies via `diContainer.get(...)` at registration time, so the DI plugin **must** run before route registration. Do not reorder without verifying every route handler still resolves.

### Dependency injection facade
`src/app/di/dependency-injection.ts` wraps Awilix behind a `diContainer` singleton (`initialize`, `get`, `getScoped`). The shape of resolvable names is the `ICradle` interface, composed from three sub-cradles:

- `IControllersCradle` (`registry/controllers.registry.ts`) — singletons by default
- `IServicesCradle` (`registry/services.registry.ts`)
- `IIntegrationsCradle` (`registry/integration.registry.ts`)

**When adding a new injectable, both the interface entry and the `NameAndRegistrationPair` entry must be added in the same registry file** — TypeScript will catch any drift between them. Route files always resolve via `diContainer.get('name')`, never via `fastify.diContainer` directly.

### ServiceBase pipeline
`ServiceBase`, `ServiceError`, and `Validator`/`IValidator` live in the external **`@oskorokhod/usecase`** package (extracted from this repo; see its README). Import them from `'@oskorokhod/usecase'`, **not** from `@app/base/*` — the local copies were removed during the extraction:

```ts
import { ServiceBase, ServiceError } from '@oskorokhod/usecase';
```

The package is published on the public npm registry — see "Consuming @oskorokhod/usecase" above. The abstract `ServiceBase<TValidParams, TServiceResult>` drives every concrete service through this pipeline via `run(inputData)`:

```
validate() → checkPermissions() → aroundExecute() → execute() → onSuccess | onError
```

- `static validation` (a `ZodType`) is the validation schema; the resulting `Validator` is cached on the constructor as `__validator` per subclass.
- `aroundExecute(cleanData, proceed)` is the wrapping seam for cross-cutting concerns (transactions, retries) — override and call `proceed(cleanData)`.
- `execute()` and `checkPermissions()` are abstract; `onSuccess`/`onError` default to no-ops.
- For ad-hoc rules, use `validateWithRules<T>(data, rules)` (does *not* cache).
- Validation failures throw `ServiceError` with structured `fields` (auto-converted from `ZodError` when needed) and a `code` (default `'VALIDATION_ERROR'`).

### Validation everywhere via Zod
- Env parsing: `src/app/config/app.config.ts` validates `process.env` at import time. Always import `config` rather than touching `process.env` elsewhere.
- Request/response schemas: `fastify-type-provider-zod` is registered in `server.ts`. Route schemas live in `src/app/schemas/*.schema.ts`. Status codes use `HTTP_CODES.*` from `src/app/constants/http-codes.ts` rather than literal numbers.
- Service-layer validation: `Validator`/`IValidator` are provided by the `@oskorokhod/usecase` package; `ServiceBase` uses them through the cached path.

### Error pipeline
- `globalErrorHandler` in `src/app/middleware/gloabl-error-handler.ts` (filename misspells "global") catches every thrown error. It maps `error.statusCode` directly when present, treats `error.validation` as a 400 "Validation Error", and otherwise returns 500.
- The response shape is `TErrorSchema` from `src/app/schemas/error.response.schema.ts`, which accepts three forms: structured `{ fields, code }`, generic record, or plain string.
- Outbound HTTP uses `typeSafeFetch` from `src/app/base/type-safe-fetch.ts`, which throws `HttpError` on non-2xx with `statusCode`/`statusText`/optional `cause`.

### Logging
`src/app/logger/index.ts` exports a pino `logger` plus `getLoggerOptions(testStream?)`. Dev mode (driven by `config.NODE_ENV === 'dev'`) enables `pino-pretty` and *disables* redaction; the `production` env enable the redact list — extend it when adding new sensitive fields. `BaseController` (`src/app/base/base.controller.ts`) hands each controller a child logger tagged with `{ context: this.constructor.name }`.

## Conventions

- Module system: ESM (`"type": "module"`, esbuild `format: 'esm'`, tsx ESM dev). Be deliberate with CJS-only deps.
- Path alias: `@app/*` → `src/app/*` (defined in `tsconfig.json`). Prefer it over deep relative imports from inside `src/app/`.
- TypeScript: `strict: true`; ESLint enforces `@typescript-eslint/consistent-type-imports` — use `import type { … }` for type-only imports.
- Plugins must be wrapped with `fastify-plugin` (`fp`) so decorators/registrations escape encapsulation.
- Controllers are thin (parse request → delegate → reply); business logic belongs in `ServiceBase` subclasses.
- Per-directory documentation lives in `AGENTS.md` files (root + every meaningful directory under `src/`). When investigating a directory, read its `AGENTS.md` first — they capture gotchas and conventions specific to that area.

## Known filename quirks

Two filenames are misspelled but referenced throughout the codebase. Either rename in lock-step with every import, or leave them — do not "fix" one in isolation:

- `src/app/middleware/gloabl-error-handler.ts` (should be "global")
- `src/app/plugins/axilix.plugin.ts` (should be "awilix")
