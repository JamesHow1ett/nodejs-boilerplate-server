import { asClass, Lifetime } from 'awilix';

import { UnitOfWork } from '@app/db/unit-of-work.js';

import type { NameAndRegistrationPair } from 'awilix';

/**
 * Dependency injection cradle for all integrations.
 * Integrations handle communication with external systems and services.
 */
export interface IIntegrationsCradle {
  /**
   * Request/job-scoped Unit of Work.
   *
   * Registered as SCOPED so each HTTP request or `runInScope()` job gets its
   * own instance. The instance holds the active transaction handle and falls
   * back to the base `db` client when no transaction is open.
   *
   * - HTTP path: disposed automatically by `@fastify/awilix` on response send.
   * - ALS path: disposed explicitly by `runInScope()` in its `finally` block.
   */
  unitOfWork: UnitOfWork;
}

export const integrationRegistry: NameAndRegistrationPair<IIntegrationsCradle> = {
  unitOfWork: asClass(UnitOfWork, { lifetime: Lifetime.SCOPED }),
};
