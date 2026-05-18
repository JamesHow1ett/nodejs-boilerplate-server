<!-- Parent: ../AGENTS.md -->
<!-- Generated: 2026-05-18 | Updated: 2026-05-18 -->

# schemas

## Purpose
Zod schemas used by routes (via `fastify-type-provider-zod`) for request validation and response serialization. Also exports the shared error-response schema consumed by the global error handler.

## Key Files

| File | Description |
|------|-------------|
| `error.response.schema.ts` | `ErrorSchema` (Zod) — supports two shapes for the `error` field: structured `{ fields, code }` (business/validation errors) or a flexible `record<string, unknown>` / plain string for generic errors. Exports the inferred `TErrorSchema` type. |
| `health.route.schema.ts` | `healthResponseSchema` — Fastify route options with a `200 OK` response shape of `{ message: string }`. Uses `HTTP_CODES.OK` as the status key. |

## Subdirectories

None.

## For AI Agents

### Working In This Directory
- Schemas are written in Zod and consumed by `fastify-type-provider-zod` (registered globally in `../server.ts`). Use `zod.object(...)` and friends — do not introduce JSON Schema directly.
- Response schemas key responses by status code; prefer using `HTTP_CODES.*` from `@app/constants/http-codes` rather than hard-coding numbers.
- The current `healthResponseSchema` only validates the `200 OK` response shape. To validate request inputs, add a top-level `body`/`querystring`/`params` to the wrapping `schema` object.
- The error schema purposely accepts multiple shapes (structured business errors, generic objects, and plain strings) to keep the global error handler permissive. Tighten if you add response validation in production.
- File names follow the `*.schema.ts` pattern.

### Testing Requirements
- Type provider generates types automatically — `npm run typecheck` catches mismatches between handler return values and the declared schema.
- Hit endpoints to confirm Zod serialization/validation runs as expected.

### Common Patterns
- One schema file per feature route.
- Exports both the Zod schema constant and the inferred TypeScript type (`T<Name>`).

## Dependencies

### Internal
- `../constants/http-codes` — `HTTP_CODES` for response status keys.
- Consumed by `../routes/*.route.ts` and `../middleware/gloabl-error-handler.ts`.

### External
- `zod` — schema authoring.

<!-- MANUAL: -->
