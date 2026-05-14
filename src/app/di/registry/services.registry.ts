import type { NameAndRegistrationPair } from 'awilix';

/**
 * Dependency injection cradle for all service layer dependencies.
 * Services contain the business logic and interact with repositories and other services.
 */
export interface IServicesCradle {}

export const servicesRegistry: NameAndRegistrationPair<IServicesCradle> = {};
