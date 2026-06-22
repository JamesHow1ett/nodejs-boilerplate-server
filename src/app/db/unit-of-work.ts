import { db } from './index.js';

import type { Db } from './index.js';

/**
 * The transaction handle type extracted from Drizzle's transaction callback.
 * This is the `tx` parameter passed to `db.transaction(async (tx) => ...)`.
 */
type DrizzleTx = Parameters<Parameters<Db['transaction']>[0]>[0];

/**
 * Request/job-scoped Unit of Work.
 *
 * Holds either an active Drizzle transaction handle (`tx`) or falls back to
 * the base `db` client when no transaction is open. Repositories should call
 * `unitOfWork.client` (not accept `tx` as a parameter) so they automatically
 * participate in whatever transaction context is active.
 *
 * ## Lifetime & connection release
 *
 * ### HTTP path (Fastify request scope)
 * `@fastify/awilix` is configured with `disposeOnResponse: true`, so Awilix
 * calls `dispose()` automatically when the response is sent. `dispose()` is a
 * no-op for UnitOfWork because postgres.js manages its own connection pool —
 * the connection is released as soon as `db.transaction()` returns (commit or
 * rollback). No explicit teardown is needed here.
 *
 * ### ALS / job path (non-HTTP, e.g. cron/SQS)
 * `runInScope()` (see `request-context.ts`) creates a manual Awilix scope,
 * runs the callback, and calls `scope.dispose()` in a `finally` block. This
 * triggers `dispose()` below and ensures the scope is cleaned up even if the
 * job throws. Again, the postgres.js connection is released as soon as the
 * transaction callback settles.
 *
 * ## Transaction invariant
 * `transaction()` always commits on success or rolls back on throw — it never
 * leaves a transaction open. postgres.js surfaces this through the return value
 * of `db.transaction()`: if the callback throws, the driver rolls back and
 * rethrows; if it resolves, the driver commits.
 */
export class UnitOfWork {
  /** Active transaction handle, or null when outside a transaction. */
  private _tx: DrizzleTx | null = null;

  /**
   * The active database client.
   * Returns the transaction handle when inside `transaction()`, otherwise
   * returns the base `db` instance. Repositories should use this property.
   *
   * @example
   * ```ts
   * class UsersRepository {
   *   constructor(private readonly uow: UnitOfWork) {}
   *
   *   async findById(id: string) {
   *     return this.uow.client.query.users.findFirst({ where: eq(users.id, id) });
   *   }
   * }
   * ```
   */
  get client(): Db | DrizzleTx {
    return this._tx ?? db;
  }

  /**
   * Runs `fn` inside a Drizzle transaction.
   *
   * - Opens `db.transaction(tx => ...)`.
   * - Binds `tx` into this UoW for the duration so `client` returns the tx.
   * - If `fn` resolves: postgres.js commits, `_tx` is cleared, result returned.
   * - If `fn` throws: postgres.js rolls back (rethrow propagates), `_tx` cleared.
   *
   * @param fn - Callback that runs inside the transaction. Should not open a
   *   nested transaction; nested calls are not supported.
   */
  async transaction<T>(fn: () => Promise<T>): Promise<T> {
    return db.transaction(async (tx) => {
      this._tx = tx;
      try {
        return await fn();
      } finally {
        // Clear the handle regardless of outcome so stale references cannot
        // slip through after the transaction settles.
        this._tx = null;
      }
    });
  }

  /**
   * Called by Awilix on scope disposal.
   * No-op: postgres.js releases connections back to the pool automatically
   * when the transaction callback returns. This method exists to satisfy
   * Awilix's disposer contract and to document the invariant.
   */
  async dispose(): Promise<void> {
    // Intentionally empty — see class-level JSDoc for the release guarantee.
  }
}
