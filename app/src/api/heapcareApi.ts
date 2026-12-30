import { appConfig } from "../config/env";
import type { StoredSession } from "../auth/tokenStorage";

export interface TenantContextSummary {
  tenantId: string;
  tenantName: string;
  tenantStatus: string;
  roles: string[];
  hospitalIds?: string[];
}

export interface QueueItemSummary {
  id: string;
  tokenNumber: string;
  patientName: string;
  departmentName: string;
  status: string;
  checkedInAt?: string;
}

export interface AppointmentItemSummary {
  id: string;
  patientName: string;
  doctorName: string;
  departmentName: string;
  startsAtUtc: string;
  status: string;
}

export interface PatientItemSummary {
  id: string;
  mrn: string;
  fullName: string;
  gender?: string;
  dateOfBirth?: string;
  phoneNumber?: string;
}

export interface InvoiceItemSummary {
  id: string;
  invoiceNumber: string;
  patientName: string;
  totalAmount: number;
  balanceDue: number;
  status: string;
  issuedAtUtc: string;
}

export interface PortalAppointmentItem {
  appointmentId: string;
  hospitalId: string;
  departmentName: string;
  startsAtUtc: string;
  status: string;
}

export interface PortalPreferences {
  appointmentReminders: boolean;
  labResultReadyAlerts: boolean;
  preferredLocale: "en-IN" | "hi-IN" | "mr-IN";
  dpdpConsentAccepted: boolean;
}

export class ApiError extends Error {
  readonly status: number;
  readonly isActivationGated: boolean;

  constructor(status: number, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.isActivationGated = status === 409;
  }
}

async function fetchJson<T>(
  path: string,
  session: StoredSession,
  options?: { method?: string; tenantId?: string; body?: unknown }
): Promise<T> {
  const headers: Record<string, string> = {
    Authorization: `Bearer ${session.accessToken}`,
  };
  if (options?.tenantId) {
    headers["X-Tenant-Id"] = options.tenantId;
  }
  if (options?.body !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  const res = await fetch(`${appConfig.apiBaseUrl}${path}`, {
    method: options?.method ?? "GET",
    headers,
    body: options?.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    try {
      const payload = (await res.json()) as { detail?: string; title?: string };
      detail = payload.detail || payload.title || detail;
    } catch {
      // Keep generic fallback message
    }
    throw new ApiError(res.status, detail);
  }

  return (await res.json()) as T;
}

export async function listTenantContexts(
  session: StoredSession
): Promise<TenantContextSummary[]> {
  const res = await fetchJson<{ items?: TenantContextSummary[] } | TenantContextSummary[]>(
    "/api/v1/me/tenant-contexts?page=1&pageSize=50",
    session
  );
  return Array.isArray(res) ? res : res.items ?? [];
}

export async function listQueue(
  session: StoredSession,
  hospitalId: string
): Promise<QueueItemSummary[]> {
  const res = await fetchJson<{ items?: QueueItemSummary[] } | QueueItemSummary[]>(
    `/api/v1/hospitals/${encodeURIComponent(hospitalId)}/queue?page=1&pageSize=50`,
    session,
    { tenantId: session.tenantId }
  );
  return Array.isArray(res) ? res : res.items ?? [];
}

export async function listAppointments(
  session: StoredSession,
  hospitalId: string
): Promise<AppointmentItemSummary[]> {
  const res = await fetchJson<{ items?: AppointmentItemSummary[] } | AppointmentItemSummary[]>(
    `/api/v1/hospitals/${encodeURIComponent(hospitalId)}/appointments?page=1&pageSize=50`,
    session,
    { tenantId: session.tenantId }
  );
  return Array.isArray(res) ? res : res.items ?? [];
}

export async function listPatients(
  session: StoredSession,
  hospitalId: string,
  search?: string
): Promise<PatientItemSummary[]> {
  const q = search?.trim() ? `&search=${encodeURIComponent(search.trim())}` : "";
  const res = await fetchJson<{ items?: PatientItemSummary[] } | PatientItemSummary[]>(
    `/api/v1/hospitals/${encodeURIComponent(hospitalId)}/patients?page=1&pageSize=50${q}`,
    session,
    { tenantId: session.tenantId }
  );
  return Array.isArray(res) ? res : res.items ?? [];
}

export async function listInvoices(
  session: StoredSession,
  hospitalId: string
): Promise<InvoiceItemSummary[]> {
  const res = await fetchJson<{ items?: InvoiceItemSummary[] } | InvoiceItemSummary[]>(
    `/api/v1/hospitals/${encodeURIComponent(hospitalId)}/billing/invoices?page=1&pageSize=50`,
    session,
    { tenantId: session.tenantId }
  );
  return Array.isArray(res) ? res : res.items ?? [];
}

export async function listPatientPortalAppointments(
  session: StoredSession,
  hospitalId: string,
  patientId: string
): Promise<PortalAppointmentItem[]> {
  return fetchJson<PortalAppointmentItem[]>(
    `/api/v1/hospitals/${encodeURIComponent(hospitalId)}/portal/patients/${encodeURIComponent(patientId)}/appointments`,
    session,
    { tenantId: session.tenantId }
  );
}

export async function updatePatientPortalPreferences(
  session: StoredSession,
  hospitalId: string,
  patientId: string,
  prefs: PortalPreferences
): Promise<PortalPreferences> {
  if (!prefs.dpdpConsentAccepted) {
    throw new ApiError(
      400,
      "DPDP privacy consent is required before enabling portal notifications."
    );
  }
  return fetchJson<PortalPreferences>(
    `/api/v1/hospitals/${encodeURIComponent(hospitalId)}/portal/patients/${encodeURIComponent(patientId)}/preferences`,
    session,
    { method: "PUT", tenantId: session.tenantId, body: prefs }
  );
}
