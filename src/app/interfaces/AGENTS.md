<!-- Parent: ../AGENTS.md -->
<!-- Generated: 2026-05-18 | Updated: 2026-05-18 -->

# interfaces

## Purpose
Shared TypeScript interface definitions that are reused across multiple layers of the application. Acts as a small, stable type registry that other modules can import from without circular dependencies.

## Key Files

| File | Description |
|------|-------------|
| `index.ts` | Currently exports a single placeholder `ITest { id: number }` interface. Real cross-cutting types will accumulate here. |

## Subdirectories

None.

## For AI Agents

### Working In This Directory
- This directory is intentionally a thin barrel — keep it light. Feature-specific types belong with the feature, not here.
- Only promote a type here when it is truly shared by two or more modules across different layers.
- The `ITest` placeholder can be deleted as soon as a real type is added — preserve only what is in active use.
- This directory is untracked at the time of generation (see `git status`); once meaningful types land, commit them with their consumers.

### Testing Requirements
- No runtime — pure type definitions, checked by `tsc`.

### Common Patterns
- Prefer named interfaces (`IThing`) for object shapes, `type` aliases for unions or mapped types.

## Dependencies

### Internal
None.

### External
None.

<!-- MANUAL: -->
