export interface OidcTokenSession {
  accessToken: string;
  refreshToken?: string;
  expiresAtMs: number;
  subject: string;
  tenantId: string;
}

export class MobileSessionManager {
  private current: OidcTokenSession | null = null;

  setSession(session: OidcTokenSession): void {
    if (!session.accessToken.trim() || !session.subject.trim() || !session.tenantId.trim()) {
      throw new Error("Invalid mobile OIDC session: missing required token, subject, or tenantId.");
    }
    this.current = { ...session };
  }

  getActiveSession(nowMs = Date.now()): OidcTokenSession | null {
    if (!this.current) return null;
    if (nowMs >= this.current.expiresAtMs) return null;
    return { ...this.current };
  }

  isExpired(nowMs = Date.now()): boolean {
    return this.getActiveSession(nowMs) === null;
  }

  clearSession(): void {
    this.current = null;
  }
}
