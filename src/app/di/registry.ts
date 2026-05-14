import { controllerRegistry } from './registry/controllers.registry';
import { servicesRegistry } from './registry/services.registry';
import { integrationRegistry } from './registry/integration.registry';

import type { NameAndRegistrationPair } from 'awilix';
import type { IControllersCradle } from './registry/controllers.registry';
import type { IServicesCradle } from './registry/services.registry';
import type { IIntegrationsCradle } from './registry/integration.registry';

/**
 * Main dependency injection container interface.
 * Combines all service, controller, and integration dependencies into a single cradle.
 *
 * @extends IControllersCradle - Controller dependencies
 * @extends IServicesCradle - Service layer dependencies
 * @extends IIntegrationsCradle - External integration dependencies
 */
export interface ICradle extends IControllersCradle, IServicesCradle, IIntegrationsCradle {}

export const diRegistry: NameAndRegistrationPair<ICradle> = {
  ...controllerRegistry,
  ...servicesRegistry,
  ...integrationRegistry,
};
