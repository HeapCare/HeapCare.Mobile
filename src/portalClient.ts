import type { MobileSessionManager } from "./sessionManager.js";

export interface PortalLinkRequestInput {
  patientId: string;
  channel: "App" | "Web";
}

export interface PortalLinkRequestDto {
  id: string;
  hospitalId: string;
  patientId: string;
  channel: string;
  status: string;
  createdAtUtc: string;
}

export interface PatientNotificationPreferences {
  appointmentReminders: boolean;
  labResultReadyAlerts: boolean;
  preferredLocale: "en-IN" | "hi-IN" | "mr-IN";
  dpdpConsentAccepted: boolean;
}

export interface PatientAppointmentSummary {
  appointmentId: string;
  hospitalId: string;
  departmentName: string;
  startsAtUtc: string;
  status: string;
}

export class MobilePortalError extends Error {
  readonly status: number;
  readonly isActivationGated: boolean;

  constructor(status: number, message: string) {
    super(message);
    this.name = "MobilePortalError";
    this.status = status;
    this.isActivationGated = status === 409;
  }
}

export class HeapCareMobilePortalClient {
  private readonly baseUrl: string;
  private readonly sessionManager: MobileSessionManager;
  private readonly fetchImpl: typeof fetch;

  constructor(
    baseUrl: string,
    sessionManager: MobileSessionManager,
    fetchImpl: typeof fetch = fetch
  ) {
    this.baseUrl = baseUrl.replace(/\/+$/, "");
    this.sessionManager = sessionManager;
    this.fetchImpl = fetchImpl;
  }

  async requestPortalLink(
    tenantId: string,
    hospitalId: string,
    input: PortalLinkRequestInput
  ): Promise<PortalLinkRequestDto> {
    this.assertScope(tenantId, hospitalId, input.patientId);
    return this.sendJson<PortalLinkRequestDto>(
      "POST",
      `/api/v1/hospitals/${encodeURIComponent(hospitalId)}/portal/link-requests`,
      tenantId,
      input
    );
  }

  async listPatientAppointments(
    tenantId: string,
    hospitalId: string,
    patientId: string
  ): Promise<PatientAppointmentSummary[]> {
    this.assertScope(tenantId, hospitalId, patientId);
    return this.sendJson<PatientAppointmentSummary[]>(
      "GET",
      `/api/v1/hospitals/${encodeURIComponent(hospitalId)}/portal/patients/${encodeURIComponent(patientId)}/appointments`,
      tenantId
    );
  }

  async updateNotificationPreferences(
    tenantId: string,
    hospitalId: string,
    patientId: string,
    prefs: PatientNotificationPreferences
  ): Promise<PatientNotificationPreferences> {
    this.assertScope(tenantId, hospitalId, patientId);
    if (!prefs.dpdpConsentAccepted) {
      throw new MobilePortalError(400, "DPDP privacy consent is required before enabling portal notifications.");
    }
    return this.sendJson<PatientNotificationPreferences>(
      "PUT",
      `/api/v1/hospitals/${encodeURIComponent(hospitalId)}/portal/patients/${encodeURIComponent(patientId)}/preferences`,
      tenantId,
      prefs
    );
  }

  private assertScope(tenantId: string, hospitalId: string, patientId: string): void {
    const session = this.sessionManager.getActiveSession();
    if (!session) {
      throw new MobilePortalError(401, "Session expired or not signed in.");
    }
    if (session.tenantId !== tenantId) {
      throw new MobilePortalError(403, "Cross-tenant mobile portal access is denied.");
    }
    if (!hospitalId.trim() || !patientId.trim()) {
      throw new MobilePortalError(400, "Hospital and patient scope identifiers are required.");
    }
  }

  private async sendJson<T>(
    method: string,
    path: string,
    tenantId: string,
    body?: unknown
  ): Promise<T> {
    const session = this.sessionManager.getActiveSession();
    if (!session) {
      throw new MobilePortalError(401, "Session expired or not signed in.");
    }

    const res = await this.fetchImpl(`${this.baseUrl}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${session.accessToken}`,
        "X-Tenant-Id": tenantId,
        ...(body !== undefined ? { "Content-Type": "application/json" } : {})
      },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {})
    });

    if (!res.ok) {
      let detail = `Request failed (${res.status})`;
      try {
        const problem = (await res.json()) as { detail?: string; title?: string };
        detail = problem.detail || problem.title || detail;
      } catch {
        // Keep safe generic fallback message
      }
      throw new MobilePortalError(res.status, detail);
    }

    return (await res.json()) as T;
  }
}
