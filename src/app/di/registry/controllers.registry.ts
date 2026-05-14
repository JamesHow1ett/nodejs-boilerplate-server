import { asClass, Lifetime } from 'awilix';

import { HealthController } from '@app/controllers/health.controller';

import type { NameAndRegistrationPair } from 'awilix';

/**
 * Dependency injection cradle for all HTTP route controllers.
 * Controllers handle incoming HTTP requests and coordinate responses.
 */
export interface IControllersCradle {
  healthController: HealthController;
}

export const controllerRegistry: NameAndRegistrationPair<IControllersCradle> = {
  healthController: asClass(HealthController, { lifetime: Lifetime.SINGLETON }),
};
