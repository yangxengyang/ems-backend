import { CurrentUser, Public } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import { Body, Controller, Get, HttpCode, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { loginSchema, type LoginInput } from './auth.schemas.js';
import { AuthService } from './auth.service.js';
import type { AuthenticatedUser } from './auth.types.js';

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('login')
  @Public()
  @HttpCode(200)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  login(@Body({ schema: loginSchema }) body: LoginInput) {
    return this.authService.login(body);
  }

  @Post('logout')
  @HttpCode(204)
  @ApiBearerAuth()
  @Can.Anyone()
  logout(): void {
    // Stateless JWT bearer token logout acknowledged on client
  }

  @Get('me')
  @ApiBearerAuth()
  @Can.Anyone()
  me(@CurrentUser() user: AuthenticatedUser) {
    return this.authService.getProfile(user);
  }
}
