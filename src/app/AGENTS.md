<!-- Parent: ../AGENTS.md -->
<!-- Generated: 2026-05-18 | Updated: 2026-05-18 -->

# app

## Purpose
Core application layer. Composes the Fastify server: assembles plugins, wires routes, configures the global error handler, exposes the DI container, and provides the base classes that controllers and services extend. Everything HTTP/business-logic related lives here.

## Key Files

| File | Description |
|------|-------------|
| `app.ts` | `app(fastify)` — composes the Fastify instance: registers plugins, attaches `globalErrorHandler`, registers routes. Acts as the application's wiring root. |
| `server.ts` | `createServer(testStream?)` builds the Fastify instance with Zod type-provider and logger; `startServer()` calls `listen()` using `config.API_HOST`/`API_PORT`. |

## Subdirectories

| Directory | Purpose |
|-----------|---------|
| `base/` | Reusable base classes — `BaseController`, `ServiceBase`, `ServiceError`, `typeSafeFetch` (see `base/AGENTS.md`) |
| `config/` | Environment configuration parsed via Zod (see `config/AGENTS.md`) |
| `constants/` | Cross-cutting constants such as HTTP status codes (see `constants/AGENTS.md`) |
| `controllers/` | HTTP route controllers, all extending `BaseController` (see `controllers/AGENTS.md`) |
| `di/` | Awilix-backed dependency injection facade and registries (see `di/AGENTS.md`) |
| `interfaces/` | Cross-cutting TypeScript interfaces (see `interfaces/AGENTS.md`) |
| `logger/` | Pino logger configuration and factory (see `logger/AGENTS.md`) |
| `middleware/` | Fastify error/middleware handlers (see `middleware/AGENTS.md`) |
| `plugins/` | Fastify plugins wrapped with `fastify-plugin` (see `plugins/AGENTS.md`) |
| `routes/` | Route registration grouped by feature (see `routes/AGENTS.md`) |
| `schemas/` | Shared Zod schemas for requests/responses (see `schemas/AGENTS.md`) |
| `validator/` | Generic Zod-based `Validator` wrapper used by `ServiceBase` (see `validator/AGENTS.md`) |

## For AI Agents

### Working In This Directory
- This directory is reachable via the `@app/*` TypeScript path alias — prefer `@app/...` imports across modules under `src/app/`.
- Composition order in `app.ts` matters: plugins (which include the Awilix plugin that initializes the DI container) must be registered before routes that call `diContainer.get(...)`. Do not reorder without careful review.
- `server.ts` exposes a `testStream` parameter on `createServer` for injecting a custom pino destination; do not remove it.

### Testing Requirements
- Boot the server with `npm run dev` and hit `/health` and `/health/ping` to smoke-test plugin and route wiring.
- `npm run typecheck` validates that controller types resolved from `diContainer` match the cradle interfaces.

### Common Patterns
- Plugins are registered through `registerPlugins(fastify)` from `plugins/register.ts`.
- Routes are registered through `registerRoutes(fastify)` from `routes/register.ts`.
- The global error handler is set via `fastify.setErrorHandler(globalErrorHandler)` between plugins and routes.
- Type-provider is `ZodTypeProvider` from `fastify-type-provider-zod`.

## Dependencies

### Internal
- All subdirectories under `src/app/` participate in the composition.
- `../logger`, `../config/app.config` are consumed by `server.ts`.

### External
- `fastify`, `fastify-type-provider-zod`, `pino` (typings only here — runtime usage is in `logger/`).

<!-- MANUAL: -->
