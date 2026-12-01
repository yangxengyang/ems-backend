export interface AuthenticatedUser {
  id: number;
  email: string;
  roleId: number;
  roleName: string;
  isActive: boolean;
  employeeId: number | null;
}

declare module '@nestjs/authentication' {
  interface AuthenticationTypes {
    user: AuthenticatedUser;
    refreshTokens: false;
  }
}
