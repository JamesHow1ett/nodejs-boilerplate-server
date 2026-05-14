import type { NameAndRegistrationPair } from 'awilix';

/**
 * Dependency injection cradle for all integrations.
 * Integrations handle communication with external systems and services.
 */
export interface IIntegrationsCradle {}

export const integrationRegistry: NameAndRegistrationPair<IIntegrationsCradle> = {};
