<!-- Parent: ../AGENTS.md -->
<!-- Generated: 2026-05-18 | Updated: 2026-05-18 -->

# controllers

## Purpose
HTTP request controllers. Each controller is a class with handler methods that accept a `FastifyRequest`/`FastifyReply` pair, log via the inherited child logger, and produce a response. Controllers are resolved from the Awilix DI container — they should not be `new`'d directly by route registrations.

## Key Files

| File | Description |
|------|-------------|
| `health.controller.ts` | `HealthController extends BaseController` — `ok()` and `ping()` handlers. Both log the requesting `hostname` and reply with `{ status, timestamp, message }`. |

## Subdirectories

None.

## For AI Agents

### Working In This Directory
- Always extend `BaseController` so `this.logger` is available with the controller's class name pre-set as the `context` field.
- Register every new controller in the DI cradle at `../di/registry/controllers.registry.ts` — otherwise `diContainer.get('myController')` will fail at runtime and the type will be missing from `IControllersCradle`.
- Controllers stay thin: parse request, delegate to a service (when present), shape the reply. Business logic belongs in services (see `../base/AGENTS.md`).
- Use `this.logger.info(meta, msg)` (pino convention) — the logger is a `FastifyBaseLogger` child.
- Bind handlers in routes via arrow functions (`(req, reply) => controller.method(req, reply)`) so `this` stays correct.

### Testing Requirements
- Smoke test via the registered routes (e.g. `GET /health`, `GET /health/ping`).
- For larger handlers, add unit tests that mock the injected dependencies (no harness present yet — see root `AGENTS.md`).

### Common Patterns
- One controller per feature, one method per HTTP action.
- Singleton lifetime (`Lifetime.SINGLETON`) is the default in the controllers registry — controllers must be stateless across requests.

## Dependencies

### Internal
- `@app/base/base.controller` — superclass.
- `@app/di/registry/controllers.registry.ts` — registration site (sibling directory).

### External
- `fastify` — `FastifyRequest`, `FastifyReply` types.

<!-- MANUAL: -->
