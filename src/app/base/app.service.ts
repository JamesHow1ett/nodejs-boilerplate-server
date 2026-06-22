import { ServiceBase } from '@oskorokhod/usecase';

import { getActiveScope } from '@app/db/request-context.js';

import type { UnitOfWork } from '@app/db/unit-of-work.js';

/**
 * App-wide intermediate base class that wires `ServiceBase` to the scoped
 * `UnitOfWork` via `aroundExecute`.
 *
 * ## How transactions work
 *
 * `aroundExecute` resolves the `UnitOfWork` from whichever scope is active —
 * either the Fastify request scope (`request.diScope`) via `@fastify/awilix`,
 * or an ALS-wrapped scope created by `runInScope()` (for cron/SQS jobs).
 * It then delegates to `unitOfWork.transaction(...)`, which:
 *   1. Opens a Drizzle/postgres.js transaction.
 *   2. Binds the `tx` handle into the `UnitOfWork` so `uow.client` returns it.
 *   3. Calls `proceed(cleanData)` — which calls `execute()`.
 *   4. Commits on success, rolls back on any throw, and always clears `_tx`.
 *
 * Repositories injected into concrete services must call `uow.client` (not
 * accept `tx` as a constructor/method parameter) so they participate in the
 * active transaction automatically.
 *
 * ## Opting out of transactions
 *
 * For read-only services, extend `ReadonlyAppService` instead. It skips
 * `unitOfWork.transaction(...)` and calls `proceed` directly, avoiding the
 * overhead of a transaction round-trip to Postgres.
 *
 * ## How scope resolution works
 *
 * ```
 * HTTP path:
 *   Fastify request → request.diScope (set by @fastify/awilix)
 *                   → ALS store is not consulted
 *
 * ALS / job path:
 *   runInScope() → requestAls.run(store, fn)
 *               → getActiveScope() reads the ALS store
 *               → resolves unitOfWork from the manual scope
 * ```
 *
 * Both paths produce the same scoped `UnitOfWork` instance for the duration of
 * the request/job, so `execute()` always sees a consistent transaction.
 *
 * ## Example
 *
 * ```ts
 * import { z } from 'zod';
 * import { AppService } from '@app/base/app.service.js';
 * import { ServiceError } from '@oskorokhod/usecase';
 *
 * interface Params { userId: string; amountMl: number }
 * interface Result { logId: string }
 *
 * export class DrinkLogs_Create extends AppService<Params, Result> {
 *   static override validation = z.object({
 *     userId: z.string().uuid(),
 *     amountMl: z.number().positive(),
 *   });
 *
 *   // Repositories receive `uow` from DI; they call `uow.client` internally.
 *   constructor(
 *     private readonly drinkLogsRepo: DrinkLogsRepository,
 *   ) { super(); }
 *
 *   protected override async checkPermissions(): Promise<boolean> {
 *     return true;
 *   }
 *
 *   protected override async execute(data: Params): Promise<Result> {
 *     // drinkLogsRepo uses uow.client → sees the active tx.
 *     const log = await this.drinkLogsRepo.create(data);
 *     return { logId: log.id };
 *   }
 * }
 * ```
 */
export abstract class AppService<
  TValidParams = unknown,
  TServiceResult = unknown,
> extends ServiceBase<TValidParams, TServiceResult> {
  /**
   * Resolves the scoped `UnitOfWork` and wraps `proceed` inside a transaction.
   *
   * Resolution order:
   *  1. ALS store — set by `runInScope()` for jobs/cron.
   *  2. Throws if neither is present (service called outside any scope).
   *
   * If you need to add additional wrapping (e.g. retries), override
   * `aroundExecute` in your concrete service and call `super.aroundExecute()`
   * to preserve the transaction wrapper.
   */
  protected override async aroundExecute(
    cleanData: TValidParams,
    proceed: (data: TValidParams) => Promise<TServiceResult>,
  ): Promise<TServiceResult> {
    const uow = this.resolveUnitOfWork();
    return uow.transaction(() => super.aroundExecute(cleanData, proceed));
  }

  /**
   * Resolves the `UnitOfWork` from whichever scope is currently active.
   *
   * Checks the ALS store (non-HTTP path) first.
   * Throws a descriptive error when called outside any DI scope.
   */
  private resolveUnitOfWork(): UnitOfWork {
    const scope = getActiveScope();
    if (scope) {
      return scope.resolve('unitOfWork');
    }

    throw new Error(
      'AppService: no active DI scope. ' +
        'HTTP services are resolved inside a Fastify request scope automatically. ' +
        'For non-HTTP entry points (cron, SQS) wrap the call with runInScope().',
    );
  }
}

/**
 * Read-only variant of `AppService` — skips the transaction wrapper.
 *
 * Use this for services that only read from the database (e.g. list/get
 * queries) to avoid the overhead of a Postgres transaction round-trip.
 * The service still resolves from a scoped DI container so it can be
 * injected with other scoped dependencies if needed.
 *
 * @example
 * ```ts
 * export class DrinkLogs_List extends ReadonlyAppService<Params, Result[]> { ... }
 * ```
 */
export abstract class ReadonlyAppService<
  TValidParams = unknown,
  TServiceResult = unknown,
> extends ServiceBase<TValidParams, TServiceResult> {
  // No aroundExecute override — calls proceed() directly (no transaction).
}
