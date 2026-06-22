import { eq } from 'drizzle-orm';

import { users } from '@app/db/schema/index.js';

import type { UnitOfWork } from '@app/db/unit-of-work.js';
import type { User } from '@app/db/schema/index.js';

/**
 * Repository for the `users` table.
 *
 * Reads the active database handle from the scoped `UnitOfWork` via
 * `uow.client` — it never accepts a `tx` parameter directly. This ensures
 * that every repository method automatically participates in whatever
 * transaction `AppService.aroundExecute` has opened.
 *
 * Registered as SCOPED in the DI container (one instance per HTTP request
 * or `runInScope()` job) so it shares the same `UnitOfWork` instance as the
 * service that resolved it.
 */
export class UserRepository {
  constructor(private readonly unitOfWork: UnitOfWork) {}

  /**
   * Find a user by their Cognito subject identifier.
   * Returns `undefined` when no matching row exists.
   */
  async findByCognitoSub(cognitoSub: string): Promise<User | undefined> {
    const rows = await this.unitOfWork.client
      .select()
      .from(users)
      .where(eq(users.cognitoSub, cognitoSub))
      .limit(1);
    return rows[0];
  }

  /**
   * Race-safe upsert: insert the user by `cognito_sub`, doing nothing on
   * conflict (unique constraint on `cognito_sub`). If the INSERT is a no-op
   * (another request already inserted the same sub), fall back to a SELECT.
   *
   * Drizzle translates this to:
   *   INSERT INTO users (cognito_sub, email)
   *   VALUES ($1, $2)
   *   ON CONFLICT (cognito_sub) DO NOTHING
   *   RETURNING *
   *
   * When `RETURNING *` is empty (conflict path), we SELECT the existing row.
   * This guarantees exactly-one result without a transaction-level lock, which
   * is safe because `cognito_sub` is a stable external identifier and rows are
   * never deleted mid-request (soft-delete only via `deleted_at`).
   */
  async provisionByCognitoSub(params: { cognitoSub: string; email?: string }): Promise<User> {
    const inserted = await this.unitOfWork.client
      .insert(users)
      .values({ cognitoSub: params.cognitoSub, email: params.email })
      .onConflictDoNothing()
      .returning();

    if (inserted.length > 0) {
      return inserted[0]!;
    }

    // Conflict: row already exists — SELECT it.
    const existing = await this.findByCognitoSub(params.cognitoSub);
    if (!existing) {
      // Should be unreachable: conflict means the row exists.
      throw new Error(`UserRepository: expected row for cognito_sub=${params.cognitoSub} after conflict`);
    }
    return existing;
  }
}
