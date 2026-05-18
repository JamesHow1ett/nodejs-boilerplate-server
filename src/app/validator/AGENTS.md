<!-- Parent: ../AGENTS.md -->
<!-- Generated: 2026-05-18 | Updated: 2026-05-18 -->

# validator

## Purpose
Lightweight Zod-based validator wrapper used by `ServiceBase`. Provides a typed `IValidator` interface and a concrete `Validator` class that runs `safeParseAsync` and exposes the parsed result or accumulated errors.

## Key Files

| File | Description |
|------|-------------|
| `schema.validator.ts` | `IValidator<TInput>` interface (`validate`, `getErrors`, `prepare`) and `Validator<TInput>` implementation that stores the last `ZodSafeParseResult` and lets the caller retrieve a `ZodError` on failure. `validate(data)` returns the parsed data on success or `false` on failure. |

## Subdirectories

None.

## For AI Agents

### Working In This Directory
- Prefer using validators *through* `ServiceBase` (`static validation = …`) rather than directly. The service base caches one validator per class.
- `Validator.validate()` returns `false` (not throws) on failure — `ServiceBase.doValidationWithValidator` wraps the failure into a `ServiceError`. Preserve this contract: callers may rely on the boolean for branching, while the service layer translates it into a typed error.
- `getErrors()` returns the last `ZodError` (or `null`). Only meaningful after a failed `validate()` call.
- `prepare()` is currently a no-op hook reserved for future setup work (e.g. async rule compilation). Keep it on the interface so consumers can chain it.
- The `Validator<TInput>` generic carries through to `IValidator<TInput>` so consumers get typed `validate(data: TInput)`.

### Testing Requirements
- Exercise both branches: a successful parse (returns typed data) and a failed parse (`false`, with `getErrors()` returning a `ZodError`).
- For service-layer integration, throw a `ServiceError` and inspect `error.fields` to confirm the Zod-to-fields conversion is applied (see `../base/service.error.ts`).

### Common Patterns
- One validator instance per rule set; reuse across calls (this is what `ServiceBase` caches).
- For ad-hoc validation, prefer `ServiceBase.validateWithRules<T>(data, rules)` over instantiating `Validator` directly — it keeps validation centralized.

## Dependencies

### Internal
- Consumed by `../base/service.base.ts` (cached `__validator` on each subclass).

### External
- `zod` — `ZodError`, `ZodSafeParseResult`, `ZodType` types and `safeParseAsync` runtime.

<!-- MANUAL: -->
