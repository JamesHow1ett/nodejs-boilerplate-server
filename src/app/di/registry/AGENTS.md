<!-- Parent: ../AGENTS.md -->
<!-- Generated: 2026-05-18 | Updated: 2026-05-18 -->

# registry

## Purpose
Per-layer Awilix cradles — one file each for controllers, services, and integrations. Each file exports a typed cradle interface plus a `NameAndRegistrationPair` constant. The parent `../registry.ts` merges them into a single `diRegistry` and a unified `ICradle`.

## Key Files

| File | Description |
|------|-------------|
| `controllers.registry.ts` | `IControllersCradle` + `controllerRegistry`. Currently registers `healthController: HealthController` as a singleton. |
| `services.registry.ts` | `IServicesCradle` + `servicesRegistry`. Currently empty — populated as services are added. |
| `integration.registry.ts` | `IIntegrationsCradle` + `integrationRegistry`. Currently empty — populated as external-system clients are added. |

## Subdirectories

None.

## For AI Agents

### Working In This Directory
- When adding a new component:
  1. Pick the right file (controller, service, integration).
  2. Add the entry to the cradle *interface* (typed property).
  3. Add the entry to the exported `NameAndRegistrationPair` constant.
  Both must stay in sync — TypeScript will surface mismatches at compile time.
- Default lifetime is `Lifetime.SINGLETON` (see `controllers.registry.ts`). Use `Lifetime.SCOPED` for per-request state.
- Prefer `asClass(...)` for class registrations. Use `asFunction` / `asValue` only if a factory or literal is needed.
- Keep file names singular-or-plural consistent with the existing pattern (`controllers.registry.ts`, `services.registry.ts`, `integration.registry.ts`).
- Do *not* import these directly from feature code — go through `diContainer.get(...)`.

### Testing Requirements
- `npm run typecheck` catches mismatches between cradle interfaces and constructors.
- Runtime resolution is exercised by booting the server and hitting any route that resolves the dep.

### Common Patterns
- Each cradle interface uses an empty `interface IXCradle {}` skeleton when no entries exist yet — this preserves the merged type structure.
- Both names (interface and pair) are imported into `../registry.ts` and unioned into `ICradle`/`diRegistry`.

## Dependencies

### Internal
- `@app/controllers/health.controller` — example controller wired in `controllers.registry.ts`.
- Consumed by `../registry.ts`.

### External
- `awilix` — `asClass`, `Lifetime`, `NameAndRegistrationPair`.

<!-- MANUAL: -->
