import { z } from 'zod';

import { AppService } from '@app/base/app.service.js';

import type { UserRepository } from '@app/repositories/user.repository.js';
import type { User } from '@app/db/schema/index.js';

const provisionUserSchema = z.object({
  cognitoSub: z.string().min(1),
  email: z.string().email().optional(),
});

type ProvisionUserParams = z.infer<typeof provisionUserSchema>;

/**
 * Transactional service that JIT-provisions (or loads) a user record on login.
 *
 * Called from the auth plugin's `verifyAuth` preHandler after a valid Cognito
 * JWT is verified. The service:
 *   1. Validates the input (cognitoSub required, email optional).
 *   2. Delegates to `UserRepository.provisionByCognitoSub`, which uses a
 *      race-safe INSERT … ON CONFLICT DO NOTHING RETURNING * upsert.
 *   3. Returns the user row (newly inserted or pre-existing).
 *
 * Extends `AppService` so `aroundExecute` wraps the upsert in a transaction,
 * providing atomicity and automatic rollback on error. The repository reads
 * `uow.client` internally — no `tx` threading needed.
 *
 * Auth = Google SSO only (Cognito Hosted UI + Google federated IdP).
 * There is no email/password path; `cognitoSub` is always a Cognito
 * identifier from a federated identity token.
 */
export class ProvisionUserService extends AppService<ProvisionUserParams, User> {
  static override validation = provisionUserSchema;

  constructor(private readonly userRepository: UserRepository) {
    super();
  }

  protected override async checkPermissions(): Promise<boolean> {
    // Login provisioning path — always permitted. The caller (auth plugin)
    // has already verified the Cognito JWT before invoking this service.
    return true;
  }

  protected override async execute(data: ProvisionUserParams): Promise<User> {
    return this.userRepository.provisionByCognitoSub({
      cognitoSub: data.cognitoSub,
      email: data.email,
    });
  }
}
