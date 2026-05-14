import { z as zod } from 'zod';

/**
 * Zod schema for standardizing error responses across the application.
 *
 * This schema validates error objects that can have two different formats:
 * 1. Structured format with field-level errors and error codes
 * 2. Flexible format for generic error objects
 *
 * @example
 * // Structured error format for business errors (logic or validation)
 * const structuredError = {
 *   statusCode: 400,
 *   error: {
 *     fields: { email: "Invalid format", password: "Too short" },
 *     code: "VALIDATION_ERROR"
 *   }
 * };
 *
 * @example
 * // Flexible error format (e.g., 3d-party integrations)
 * const flexibleError = {
 *   statusCode: 500,
 *   error: { message: "Internal server error", details: {...} }
 * };
 */
export const ErrorSchema = zod.object({
  statusCode: zod.number().optional(),
  error: zod
    .object({
      fields: zod.record(zod.string(), zod.string()),
      code: zod.string(),
    })
    .or(zod.record(zod.string(), zod.unknown()))
    .or(zod.string()),
});

/**
 * TypeScript type inferred from the ErrorSchema.
 *
 * Use this type for type-safe error handling throughout the application.
 * It ensures error objects conform to one of the accepted formats.
 */
export type TErrorSchema = zod.infer<typeof ErrorSchema>;
