<!-- Parent: ../AGENTS.md -->
<!-- Generated: 2026-05-18 | Updated: 2026-05-18 -->

# middleware

## Purpose
Fastify-level middleware and hooks. Currently houses the global error handler that catches any thrown/forwarded error and shapes it into the standard error response.

## Key Files

| File | Description |
|------|-------------|
| `gloabl-error-handler.ts` | `globalErrorHandler(error, _request, reply)` — logs the error via the root pino logger, derives a `statusCode` (defaults to 500), translates validation errors to 400 ("Validation Error"), and replies with a `TErrorSchema`-shaped JSON payload. |

## Subdirectories

None.

## For AI Agents

### Working In This Directory
- The filename `gloabl-error-handler.ts` contains a typo (`gloabl` → `global`). Imports across the codebase reference the misspelled name (see `../app.ts`); rename in lock-step with all consumers if you ever fix it.
- The handler is registered in `../app.ts` via `fastify.setErrorHandler(globalErrorHandler)` *between* plugins and routes — preserve that order if extending the composition.
- Validation errors are detected via `error.validation` (Fastify's flag) and mapped to `HTTP_CODES.BAD_REQUEST` with the message `'Validation Error'`. If you need to surface validation field details, extend the response shape here rather than in route handlers.
- The response payload is built against `TErrorSchema` from `../schemas/error.response.schema.ts`. Keep the shape compatible if you add new fields.
- The error is spread into `error: { ...error, message }` so non-enumerable `Error` fields (like `stack`) are dropped — by design.

### Testing Requirements
- Trigger a thrown error inside a handler and confirm the JSON response matches `TErrorSchema`.
- Trigger a Zod validation failure on a request and confirm a 400 with `message: 'Validation Error'`.

### Common Patterns
- Use the root `logger.error(err, msg)` — handlers in this directory do *not* use a child logger because they run before the controller context is known.

## Dependencies

### Internal
- `../logger` — root logger.
- `@app/constants/http-codes` — `HTTP_CODES` for status mapping.
- `../schemas/error.response.schema` — `TErrorSchema` type.

### External
- `fastify` — `FastifyError`, `FastifyRequest`, `FastifyReply` types.

<!-- MANUAL: -->
