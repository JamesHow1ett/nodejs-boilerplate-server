# Contributing

## Conventions

### Module System

Uses **CommonJS** (`"type": "commonjs"` in package.json). Be deliberate with ESM-only dependencies.

### Path Aliases

Use `@app/*` instead of relative imports:

```typescript
// ✅ Preferred
import { config } from '@app/config/app.config';

// ❌ Avoid
import { config } from '../../../config/app.config';
```

### Type Imports

ESLint enforces `@typescript-eslint/consistent-type-imports`. Use type-only imports:

```typescript
import type { Request, Reply } from 'fastify';
```

### Controllers

Keep controllers thin — parse request, delegate to service, reply:

```typescript
async handle(request: Request, reply: Reply) {
  const result = await this.userService.run(request.body);
  reply.code(HTTP_CODES.CREATED).send(result);
}
```

### Services

Implement business logic in `ServiceBase` subclasses (imported from the `@oskorokhod/usecase` package):

```typescript
import { ServiceBase } from '@oskorokhod/usecase';

export class CreateUserService extends ServiceBase<CreateUserParams, User> {
  static validation = CreateUserSchema;

  async checkPermissions(): Promise<boolean> {
    return true;
  }

  async execute(cleanData: CreateUserParams): Promise<User> {
    // Business logic here
    return user;
  }
}
```

### Plugins

Wrap all plugins with `fastify-plugin` (`fp`) so decorators escape encapsulation:

```typescript
export default fp(async (fastify) => {
  // Plugin code
});
```

## Getting Help

- Review `CLAUDE.md` for detailed architecture and design decisions
- Check `AGENTS.md` files in each directory for local conventions
- See `src/app/config/app.config.ts` for all configuration options
- Consult the [`@oskorokhod/usecase`](https://www.npmjs.com/package/@oskorokhod/usecase) package README for the service pipeline (`ServiceBase`)
- Read `ARCHITECTURE.md` for a deeper dive into system design

## Adding a New Endpoint

Follow these steps to add a new REST endpoint:

1. **Create a schema** in `src/app/schemas/my-endpoint.schema.ts`
   - Define request and response shapes using Zod
   - Export both for import in other files

2. **Create a service** extending `ServiceBase` in `src/app/services/my-endpoint.service.ts`
   - Define `static validation = MySchema`
   - Implement `execute()` with business logic
   - Override `checkPermissions()` if needed

3. **Register the service** in `src/app/di/registry/services.registry.ts`
   - Add to both `IServicesCradle` interface and registrations

4. **Create a controller** in `src/app/controllers/my-endpoint.controller.ts`
   - Extend `BaseController`
   - Inject the service via constructor
   - Keep the handler thin

5. **Register the controller** in `src/app/di/registry/controllers.registry.ts`
   - Add to both `IControllersCradle` interface and registrations

6. **Add a route** in `src/app/routes/my-endpoint.route.ts`
   - Define the HTTP method, path, and handler
   - Use Zod schemas for type safety

7. **Register the route** in `src/app/app.ts`
   - Import and register before routes are frozen

## Code Quality

### Type Checking

Run type checking without emitting:

```bash
npm run typecheck
```

### Linting

Check for style violations:

```bash
npm run lint
```

Autofix issues:

```bash
npm run lint:fix
```

### Formatting

Format code with Prettier:

```bash
npm run format
```

Check formatting without changes:

```bash
npm run format:check
```

### Pre-Commit Workflow

Before committing, run:

```bash
npm run format:fix
npm run lint:fix
npm run typecheck
npm run build
```

This ensures all checks pass and the production bundle is valid.

## Development Tips

### Testing an Endpoint Locally

After starting the dev server with `npm run dev`, test your endpoint:

```bash
# GET request
curl http://localhost:3000/api/users

# POST with JSON body
curl -X POST http://localhost:3000/api/users \
  -H "Content-Type: application/json" \
  -d '{"name": "John", "email": "john@example.com"}'
```

### Adding Environment Variables

1. Add the variable to `src/app/config/app.config.ts` with a Zod schema
2. Create a `.env` file in the project root
3. Set the variable
4. Restart the dev server

Configuration is validated at startup — invalid values will prevent the server from starting.

### Working with the Service Pipeline

The `ServiceBase` pipeline handles validation and error transformation automatically:

```typescript
import { ServiceBase, ServiceError } from '@oskorokhod/usecase';

export class MyService extends ServiceBase<MyParams, MyResult> {
  static validation = MyParamsSchema;

  async checkPermissions(cleanData: MyParams): Promise<boolean> {
    if (!cleanData.userId) {
      throw new ServiceError({ code: 'UNAUTHORIZED', fields: { userId: 'REQUIRED' } });
    }
    return true;
  }

  async execute(cleanData: MyParams): Promise<MyResult> {
    // This code runs only after validation + permissions pass
    return { success: true };
  }

  async onSuccess(result: MyResult): Promise<void> {
    // Optional: handle post-execution logic
  }

  async onError(error: Error): Promise<void> {
    // Optional: log or transform errors
  }
}
```

### Cross-Cutting Concerns

Use `aroundExecute()` to wrap execution with retry logic, transactions, or other concerns:

```typescript
async aroundExecute(
  cleanData: MyParams,
  proceed: (data: MyParams) => Promise<MyResult>
): Promise<MyResult> {
  let attempts = 0;
  while (attempts < 3) {
    try {
      return await proceed(cleanData);
    } catch (error) {
      attempts++;
      if (attempts >= 3) throw error;
    }
  }
}
```

### Dependency Injection Best Practices

- Inject dependencies via constructor, never import singletons directly
- Register in the appropriate registry (controllers, services, or integrations)
- Use `diContainer.get()` only within routes for on-demand resolution
- Use `diContainer.getScoped()` for request-scoped instances

## Commit Guidelines

- Write clear, descriptive commit messages
- Keep commits atomic — one logical change per commit
- Test locally before pushing
- Ensure CI passes before merging to main
