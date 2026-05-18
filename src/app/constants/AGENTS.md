<!-- Parent: ../AGENTS.md -->
<!-- Generated: 2026-05-18 | Updated: 2026-05-18 -->

# constants

## Purpose
Cross-cutting constant values used throughout the application. Currently houses HTTP status code mappings and wildcard groupings for use in schemas, controllers, and error handlers.

## Key Files

| File | Description |
|------|-------------|
| `http-codes.ts` | `HTTP_CODES` — frozen-by-convention (`as const`) object mapping common HTTP status names to numeric codes (200, 201, 202, 204, 302, 400, 401, 403, 404, 409, 413, 500, 501, 503, 504). Also exports `HTTP_CODES_WILDCARDS` (`'4xx'`, `'5xx'`) and the derived `HttpCode` / `HttpCodeWildcard` types. |

## Subdirectories

None.

## For AI Agents

### Working In This Directory
- Use `HTTP_CODES.<NAME>` instead of magic numbers when setting response codes or building response schemas — e.g., `[HTTP_CODES.OK]: zod.object({...})`.
- The `as const` assertion keeps the literal types narrow; preserve it when editing.
- `HTTP_CODES_WILDCARDS` exists so Fastify response schemas can target whole status-code ranges (e.g. `4xx`, `5xx`).
- Add new codes here rather than introducing inline numbers elsewhere; bias toward names that match the HTTP specification.

### Testing Requirements
- No standalone tests; correctness is enforced by TypeScript.

### Common Patterns
- Consumers: `middleware/gloabl-error-handler.ts`, `schemas/health.route.schema.ts`.

## Dependencies

### Internal
None.

### External
None.

<!-- MANUAL: -->
