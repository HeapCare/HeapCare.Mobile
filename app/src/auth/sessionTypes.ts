export interface StoredSession {
  accessToken: string;
  refreshToken?: string;
  expiresAtMs: number;
  subject: string;
  email: string;
  emailVerified: boolean;
  tenantId: string;
  hospitalId?: string;
  roles: string[];
  displayName: string;
}
