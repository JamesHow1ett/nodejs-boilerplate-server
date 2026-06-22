import { asClass, Lifetime } from 'awilix';

import { UserRepository } from '@app/repositories/user.repository.js';
import { ProvisionUserService } from '@app/services/provision-user.service.js';

import type { NameAndRegistrationPair } from 'awilix';

/**
 * Dependency injection cradle for all service layer dependencies.
 * Services contain the business logic and interact with repositories and other services.
 */
export interface IServicesCradle {
  /**
   * Repository for the `users` table. SCOPED: one instance per request/job,
   * shares the same `UnitOfWork` as the service that resolved it.
   */
  userRepository: UserRepository;

  /**
   * Transactional service that JIT-provisions a Cognito user on first login.
   * SCOPED so it resolves within the active request's Awilix scope.
   */
  provisionUserService: ProvisionUserService;
}

export const servicesRegistry: NameAndRegistrationPair<IServicesCradle> = {
  userRepository: asClass(UserRepository, { lifetime: Lifetime.SCOPED }),
  provisionUserService: asClass(ProvisionUserService, { lifetime: Lifetime.SCOPED }),
};
