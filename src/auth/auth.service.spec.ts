import { PasswordHasher, TokenService } from '@nestjs/authentication';
import { UnauthorizedException } from '@nestjs/common';
import { AuthService } from './auth.service.js';
import { AccessPolicy } from './policies/access.policy.js';
import type { UsersService } from '../users/users.service.js';

describe('AuthService & AccessPolicy', () => {
  const hasher = new PasswordHasher({ logN: 10 });

  it('always runs PasswordHasher.verify even when email is unknown (timing-safe)', async () => {
    const verifySpy = vi.spyOn(hasher, 'verify');
    const usersService = {
      findCredentialsByEmail: vi.fn().mockResolvedValue(null),
      recordLogin: vi.fn(),
      updatePasswordHash: vi.fn(),
    } as unknown as UsersService;
    const issueMock = vi.fn();
    const tokenService = {
      issue: issueMock,
    } as unknown as TokenService;

    const authService = new AuthService(usersService, hasher, tokenService);

    await expect(
      authService.login({ email: 'missing@ems.local', password: 'WrongPassword123' }),
    ).rejects.toBeInstanceOf(UnauthorizedException);

    expect(verifySpy).toHaveBeenCalledWith('WrongPassword123', undefined);
    expect(issueMock).not.toHaveBeenCalled();
  });

  it('issues token and updates lastLoginAt for active user, and rejects inactive user', async () => {
    const passwordHash = await hasher.hash('SecretPass123');
    const activeUser = {
      id: 7,
      email: 'hr@ems.local',
      roleId: 2,
      roleName: 'HR',
      isActive: true,
      employeeId: 12,
    };

    const recordLoginMock = vi.fn().mockResolvedValue(undefined);
    const usersService = {
      findCredentialsByEmail: vi
        .fn()
        .mockResolvedValueOnce({ user: activeUser, passwordHash })
        .mockResolvedValueOnce({ user: { ...activeUser, isActive: false }, passwordHash }),
      recordLogin: recordLoginMock,
      updatePasswordHash: vi.fn(),
    } as unknown as UsersService;

    const tokenService = {
      issue: vi.fn().mockResolvedValue({ accessToken: 'jwt-token', expiresIn: 900 }),
    } as unknown as TokenService;

    const authService = new AuthService(usersService, hasher, tokenService);

    const res = await authService.login({ email: 'hr@ems.local', password: 'SecretPass123' });
    expect(res.accessToken).toBe('jwt-token');
    expect(res.user).toEqual(activeUser);
    expect(recordLoginMock).toHaveBeenCalledWith(7);

    // Second call with inactive user must throw 401
    await expect(
      authService.login({ email: 'hr@ems.local', password: 'SecretPass123' }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('enforces RBAC abilities in AccessPolicy', () => {
    const policy = new AccessPolicy();
    const admin = { id: 1, email: 'a@x.com', roleId: 1, roleName: 'Admin', isActive: true, employeeId: null };
    const hr = { id: 2, email: 'h@x.com', roleId: 2, roleName: 'HR', isActive: true, employeeId: 1 };
    const emp = { id: 3, email: 'e@x.com', roleId: 4, roleName: 'Employee', isActive: true, employeeId: 2 };

    expect(policy.manageRoles(admin)).toBe(true);
    expect(policy.manageRoles(hr)).toBe(false);
    expect(policy.manageHr(hr)).toBe(true);
    expect(policy.manageHr(emp)).toBe(false);
    expect(policy.reviewLeaves(hr)).toBe(true);
    expect(policy.reviewLeaves(emp)).toBe(false);
  });
});
