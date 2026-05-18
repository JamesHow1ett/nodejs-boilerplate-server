<!-- Parent: ../AGENTS.md -->
<!-- Generated: 2026-05-18 | Updated: 2026-05-18 -->

# di

## Purpose
Framework-agnostic facade over the Awilix dependency-injection container. Exposes a single `diContainer` singleton with `initialize()`, `get()`, and `getScoped()` methods, plus an `ICradle` interface composed from the controllers, services, and integrations registries. Routes and modules import from here instead of touching Awilix or Fastify directly.

## Key Files

| File | Description |
|------|-------------|
| `dependency-injection.ts` | `DependencyInjection` class + `diContainer` singleton default export. `initialize(fastify)` reads `fastify.diContainer` and registers all entries from `diRegistry`. `get(key)` resolves root-scoped deps; `getScoped(scope, name)` resolves per-request scoped deps. Guards against double-init and uninitialized access. |
| `registry.ts` | `ICradle` interface (extends the three sub-cradles) and the merged `diRegistry: NameAndRegistrationPair<ICradle>`. |

## Subdirectories

| Directory | Purpose |
|-----------|---------|
| `registry/` | Per-layer cradles: controllers, services, integrations (see `registry/AGENTS.md`) |

## For AI Agents

### Working In This Directory
- `diContainer.initialize(fastify)` is called once, from `@fastify/awilix` setup in `../plugins/axilix.plugin.ts`. Do not call it from anywhere else.
- The container guards: `initialize()` throws if called twice; `get()` throws if called before `initialize()`. Preserve these invariants.
- The `ICradle` type is the *single* source of truth for what can be resolved. Adding a new dependency requires (1) registering it in the appropriate `registry/*.registry.ts` file and (2) adding it to that file's cradle interface.
- `getScoped` takes the container itself (typically `request.diScope` from `@fastify/awilix`) so caller code stays type-safe without leaking Awilix types beyond this module.

### Testing Requirements
- Smoke test the wiring with `npm run dev` — if a controller can be retrieved and its routes respond, registration works.
- When adding a registration, run `npm run typecheck` to confirm the `ICradle` extension matches actual constructor signatures.

### Common Patterns
- Default lifetime for stateless components is `Lifetime.SINGLETON` (see `registry/controllers.registry.ts`).
- Use `asClass(SomeClass, { lifetime: Lifetime.SCOPED })` for per-request instances when needed.
- Route handlers resolve dependencies via `diContainer.get('name')`, not via Fastify's `fastify.diContainer` directly.

## Dependencies

### Internal
- `./registry` — exports the combined `diRegistry` and `ICradle`.
- `./registry/*` (controllers, services, integrations).
- Consumed by `../plugins/axilix.plugin.ts` and any route/module needing a dependency.

### External
- `awilix` — `AwilixContainer`, `NameAndRegistrationPair`, lifetime constants.
- `@fastify/awilix` — provides `fastify.diContainer` at runtime (used in the plugin).
- `fastify` — `FastifyInstance` type.

<!-- MANUAL: -->
