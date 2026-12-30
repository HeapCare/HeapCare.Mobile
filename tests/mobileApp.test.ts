import { afterEach, describe, expect, it, vi } from "vitest";
import {
  ApiError,
  listPatientPortalAppointments,
  requestPatientPortalLink,
  transitionQueueEntry,
  updatePatientPortalPreferences,
} from "../app/src/api/heapcareApi.js";
import { detectDefaultWorkspace, parseJwtClaims } from "../app/src/auth/jwt.js";
import type { StoredSession } from "../app/src/auth/sessionTypes.js";

const sampleSession: StoredSession = {
  accessToken: "eyJhbGciOiJub25lIn0.eyJzdWIiOiJ1c2VyLTEifQ.",
  expiresAtMs: Date.now() + 60_000,
  subject: "user-1",
  email: "dr.priya@heapcare.in",
  emailVerified: true,
  tenantId: "tenant-1",
  hospitalId: "hosp-1",
  roles: ["Doctor"],
  displayName: "Dr. Priya",
};

describe("Expo app JWT & role routing", () => {
  it("parses Base64URL JWT claims safely", () => {
    const payload = btoa(
      JSON.stringify({
        sub: "abc-123",
        email: "nurse@heapcare.in",
        email_verified: true,
        realm_access: { roles: ["Nurse"] },
      })
    )
      .replace(/\+/g, "-")
      .replace(/\//g, "_")
      .replace(/=+$/, "");
    const claims = parseJwtClaims(`header.${payload}.sig`);
    expect(claims.sub).toBe("abc-123");
    expect(claims.email).toBe("nurse@heapcare.in");
    expect(claims.email_verified).toBe(true);
    expect(claims.realm_access?.roles).toEqual(["Nurse"]);
  });

  it("returns empty object for malformed tokens", () => {
    expect(parseJwtClaims("not-a-jwt")).toEqual({});
    expect(parseJwtClaims("a.!!!.c")).toEqual({});
  });

  it("routes staff roles to staff workspace and others to patient workspace", () => {
    expect(detectDefaultWorkspace(["HospitalAdmin"])).toBe("staff");
    expect(detectDefaultWorkspace(["Doctor"])).toBe("staff");
    expect(detectDefaultWorkspace(["PatientRegistrar"])).toBe("staff");
    expect(detectDefaultWorkspace(["Patient"])).toBe("patient");
    expect(detectDefaultWorkspace([])).toBe("patient");
  });
});

describe("Expo app API client", () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it("sends POST queue transition with Authorization and X-Tenant-Id headers", async () => {
    const mockFetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ id: "q-1", tokenNumber: "01", patientName: "Aarav", departmentName: "OPD", status: "Called" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      })
    );
    globalThis.fetch = mockFetch as unknown as typeof fetch;

    const result = await transitionQueueEntry(sampleSession, "hosp-1", "q-1", "call");
    expect(result.status).toBe("Called");
    expect(mockFetch).toHaveBeenCalledTimes(1);
    const [url, init] = mockFetch.mock.calls[0];
    expect(String(url)).toContain("/api/v1/hospitals/hosp-1/queue/q-1/call");
    expect(init.method).toBe("POST");
    expect(init.headers.Authorization).toBe(`Bearer ${sampleSession.accessToken}`);
    expect(init.headers["X-Tenant-Id"]).toBe("tenant-1");
  });

  it("surfaces 409 ActivationGated cleanly for patient portal appointments", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ detail: "M23 portal gate closed." }), {
        status: 409,
        headers: { "Content-Type": "application/json" },
      })
    ) as unknown as typeof fetch;

    await expect(
      listPatientPortalAppointments(sampleSession, "hosp-1", "user-1")
    ).rejects.toSatisfy(
      (err: unknown) => err instanceof ApiError && err.status === 409 && err.isActivationGated
    );
  });

  it("sends portal link requests to the hospital link-requests endpoint", async () => {
    const mockFetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          id: "req-1",
          hospitalId: "hosp-1",
          patientId: "user-1",
          channel: "App",
          status: "Pending",
          createdAtUtc: "2026-12-30T09:00:00Z",
        }),
        { status: 201, headers: { "Content-Type": "application/json" } }
      )
    );
    globalThis.fetch = mockFetch as unknown as typeof fetch;

    const res = await requestPatientPortalLink(sampleSession, "hosp-1", {
      patientId: "user-1",
      channel: "App",
    });
    expect(res.status).toBe("Pending");
    expect(String(mockFetch.mock.calls[0][0])).toContain(
      "/api/v1/hospitals/hosp-1/portal/link-requests"
    );
  });

  it("blocks updating portal preferences without explicit DPDP consent", async () => {
    await expect(
      updatePatientPortalPreferences(sampleSession, "hosp-1", "user-1", {
        appointmentReminders: true,
        labResultReadyAlerts: true,
        preferredLocale: "en-IN",
        dpdpConsentAccepted: false,
      })
    ).rejects.toThrow(/DPDP privacy consent/i);
  });
});
