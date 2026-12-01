import {
  AuthenticationRegistry,
  JwtBearerProvider,
  type JwtClaims,
} from '@nestjs/authentication';
import { Injectable } from '@nestjs/common';
import type { AuthenticatedUser } from './auth.types.js';
import { UsersService } from '../users/users.service.js';

@Injectable()
export class JwtAuthProvider extends JwtBearerProvider<AuthenticatedUser> {
  constructor(
    private readonly usersService: UsersService,
    registry: AuthenticationRegistry,
  ) {
    super();
    registry.registerProvider(this, { order: 0 });
  }

  async validate({ sub }: JwtClaims): Promise<AuthenticatedUser | null> {
    if (!sub) {
      return null;
    }
    const userId = Number(sub);
    if (!Number.isInteger(userId) || userId <= 0) {
      return null;
    }
    return this.usersService.findAuthenticatedUserById(userId);
  }
}
