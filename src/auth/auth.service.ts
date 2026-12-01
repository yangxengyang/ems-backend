import { PasswordHasher, TokenService } from '@nestjs/authentication';
import { Injectable, UnauthorizedException } from '@nestjs/common';
import type { LoginInput } from './auth.schemas.js';
import type { AuthenticatedUser } from './auth.types.js';
import { UsersService } from '../users/users.service.js';

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly passwordHasher: PasswordHasher,
    private readonly tokenService: TokenService,
  ) {}

  async login(input: LoginInput) {
    const found = await this.usersService.findCredentialsByEmail(input.email);
    const valid = await this.passwordHasher.verify(input.password, found?.passwordHash);

    if (!valid || !found || !found.user.isActive) {
      throw new UnauthorizedException('Invalid email or password');
    }

    if (this.passwordHasher.needsRehash(found.passwordHash)) {
      const upgradedHash = await this.passwordHasher.hash(input.password);
      await this.usersService.updatePasswordHash(found.user.id, upgradedHash);
    }

    await this.usersService.recordLogin(found.user.id);
    const token = await this.tokenService.issue(String(found.user.id), { method: 'password' });

    return {
      ...token,
      user: found.user,
    };
  }

  async getProfile(user: AuthenticatedUser) {
    return this.usersService.findOne(user.id);
  }
}
