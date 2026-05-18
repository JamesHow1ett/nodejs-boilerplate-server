<!-- Parent: ../AGENTS.md -->
<!-- Generated: 2026-05-18 | Updated: 2026-05-18 -->

# routes

## Purpose
HTTP route registration grouped by feature. Each `*.route.ts` file declares Fastify routes for one feature, resolves its controller from the DI container, and binds handlers. The barrel `register.ts` mounts all feature routes under their respective prefixes.

## Key Files

| File | Description |
|------|-------------|
| `health.route.ts` | `healthRoutes(fastify)` — registers `GET /` → `controller.ok` and `GET /ping` → `controller.ping`. Uses `healthResponseSchema` from `@app/schemas/health.route.schema` and resolves `healthController` via `diContainer.get('healthController')`. |
| `register.ts` | `registerRoutes(fastify)` — registers `healthRoutes` under prefix `/health` (so paths become `/health` and `/health/ping`). |

## Subdirectories

None.

## For AI Agents

### Working In This Directory
- Always resolve controllers from `diContainer` rather than constructing them directly — this is what wires the request context to the singleton lifetime.
- Bind handlers with arrow functions (`(req, reply) => controller.method(req, reply)`) to preserve `this` on the controller.
- Each route file exports a single function taking `FastifyInstance` and registering a set of related routes. Mount it from `register.ts` with a `{ prefix: '/feature' }`.
- Schemas live in `../schemas/`. Use the existing `*.route.schema.ts` pattern.
- Routes registration is async because plugin registration inside is async (`await fastify.register(...)`). Even synchronous registrants should still be returned through `register.ts` consistently.
- New feature: create `feature.route.ts` (and likely a controller + schema), then add `await fastify.register(featureRoutes, { prefix: '/feature' })` in `register.ts`.

### Testing Requirements
- After adding routes, run `npm run dev` and `curl` each endpoint to confirm wiring.
- `npm run typecheck` will catch missing controllers or wrong schema shapes when using the Zod type-provider.

### Common Patterns
- One controller per route file (resolved via `diContainer.get`).
- Schemas passed as the second argument to `fastify.get/post/...` (`healthResponseSchema` in the example).
- All handlers async or return a promise; controllers do the actual `reply.send(...)`.

## Dependencies

### Internal
- `@app/schemas/health.route.schema` — response schema.
- `@app/di/dependency-injection` — controller resolution.
- Consumed by `../app.ts` via `registerRoutes`.

### External
- `fastify` — `FastifyInstance` type.

<!-- MANUAL: -->
