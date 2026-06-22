<!-- Parent: ../AGENTS.md -->
<!-- Generated: 2026-05-18 | Updated: 2026-05-18 -->

# plugins

## Purpose
Fastify plugins wrapped with `fastify-plugin` (`fp`) so their decorators and registrations escape encapsulation and apply to the parent instance. The barrel `register.ts` registers all plugins in deliberate order.

## Key Files

| File | Description |
|------|-------------|
| `axilix.plugin.ts` | Awilix DI plugin — registers `@fastify/awilix` with `disposeOnClose: true` and `disposeOnResponse: true`, then calls `diContainer.initialize(fastify)`. **Must run before any plugin or route that resolves DI dependencies.** Filename misspelling is intentional/historical (see notes below). |
| `cors.plugin.ts` | Registers `@fastify/cors` with credentials, methods `[GET, HEAD, POST, PATCH, PUT]`, and allowed headers `[Authorization, Content-Type]`. |
| `cookie.plugin.ts` | Registers `@fastify/cookie` with default options. |
| `auth.plugin.ts` | Two concerns: (1) HTTP→ALS scope bridge — `onRequest` hook binds `request.diScope` into AsyncLocalStorage so `AppService.aroundExecute` can resolve `unitOfWork` via `getActiveScope()`; (2) Cognito JWT verifier — pre-warms JWKS, exposes `fastify.verifyAuth` preHandler decorator that verifies Bearer tokens, JIT-provisions users, sets `request.user`. Gracefully no-ops (401 with clear message) when Cognito env vars are absent. |
| `register.ts` | `registerPlugins(fastify)` — composes all plugins in order: awilix → cors → cookies → auth. |

## Subdirectories

None.

## For AI Agents

### Working In This Directory
- `axilix.plugin.ts` filename misspells "awilix" (`axilix`). It is imported by name elsewhere — rename together with the import in `register.ts` if you ever fix it.
- Always wrap new plugins with `fastify-plugin` (`fp`) when their effects should escape encapsulation (DI, decorators, hooks). Without `fp`, registrations stay local.
- Keep the registration order in `register.ts` stable: the DI container must be initialized before routes (which resolve from it) load. CORS and cookies have no inter-dependencies but conventionally follow DI.
- New plugins should follow the same pattern: a single default export from `fp(async function name(fastify) { … })`, registered in `register.ts`.

### Testing Requirements
- Boot the server and confirm preflight (`OPTIONS`) responses honor the configured CORS settings.
- Verify cookies round-trip with `Set-Cookie`/`Cookie` headers on a route that uses `reply.setCookie(...)`.
- Confirm DI works by hitting `/health` (which resolves `healthController` from the cradle).

### Common Patterns
- Plugin filename pattern: `*.plugin.ts`.
- One concern per plugin file.
- Async functions throughout; `await fastify.register(...)` inside.

## Dependencies

### Internal
- `@app/di/dependency-injection` — `diContainer` used by `axilix.plugin.ts`.
- Consumed by `../app.ts` via `registerPlugins`.

### External
- `fastify-plugin` (`fp`) — escape hatch for encapsulation.
- `@fastify/awilix`, `@fastify/cors`, `@fastify/cookie` — wrapped plugins.
- `fastify` — `FastifyInstance` type.

<!-- MANUAL: -->
