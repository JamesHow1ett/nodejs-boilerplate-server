import { diRegistry } from './registry';

import type { AwilixContainer } from 'awilix';
import type { FastifyInstance } from 'fastify';
import type { ICradle } from './registry';

type AwilixContainerWithCradle = AwilixContainer<ICradle>;

/**
 * Framework-agnostic facade over the Awilix DI container.
 *
 * Keeps route/service code decoupled from Fastify while preserving
 * all `@fastify/awilix` features (scoped containers, dispose-on-close).
 *
 * @example
 * ```ts
 * import diContainer from './di/dependency-injection';
 *
 * // Resolve a singleton from the root container
 * const controller: AuthController = diContainer.get('authController'); // Type automatically inherited from ICradle
 *
 * // Resolve a scoped dependency inside a request handler
 * fastify.get('/foo', (request, reply) => {
 *   const service: MyService = diContainer.getScoped(request.diScope, 'myService'); // Type automatically inherited from ICradle
 * });
 * ```
 */
class DependencyInjection {
  private container: AwilixContainerWithCradle | null = null;

  initialize(fastify: FastifyInstance): void {
    if (this.container) {
      throw new Error('DI container is already initialized');
    }

    if (!fastify.diContainer) {
      throw new Error('fastify-awilix plugin must be registered before init');
    }

    this.container = fastify.diContainer as AwilixContainerWithCradle;

    this.container.register({ ...diRegistry });
  }

  get<K extends keyof ICradle>(key: K): ICradle[K] {
    if (!this.container) {
      throw new Error('DI container is not initialized. Call initialize() first.');
    }

    return this.container.resolve(key);
  }

  getScoped<K extends keyof ICradle>(scope: AwilixContainerWithCradle, name: K): ICradle[K] {
    return scope.resolve(name);
  }

  /**
   * Creates a child scope from the root container.
   * SCOPED registrations get a fresh instance per scope; singletons are shared.
   * The caller is responsible for calling `scope.dispose()` when done.
   */
  createScope<T extends object = object>(): AwilixContainer<ICradle & T> {
    if (!this.container) {
      throw new Error('DI container is not initialized. Call initialize() first.');
    }
    return this.container.createScope<T>();
  }

  get isInitialized(): boolean {
    return this.container !== null;
  }
}

const diContainer = new DependencyInjection();

export type IDependencyInjection = typeof diContainer;
export default diContainer;
