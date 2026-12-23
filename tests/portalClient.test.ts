import { describe, expect, it } from "vitest";
import { HeapCareMobilePortalClient, MobilePortalError } from "../src/portalClient.js";
import { MobileSessionManager } from "../src/sessionManager.js";

describe("HeapCareMobilePortalClient & MobileSessionManager", () => {
  it("enforces session lifecycle and blocks cross-tenant access", async () => {
    const mgr = new MobileSessionManager();
    mgr.setSession({
      accessToken: "tok-1",
      expiresAtMs: Date.now() + 60_000,
      subject: "patient-sub-1",
      tenantId: "tenant-a"
    });

    const client = new HeapCareMobilePortalClient("http://localhost:8081", mgr);
    await expect(
      client.listPatientAppointments("tenant-b", "hosp-1", "pat-1")
    ).rejects.toMatchObject({ status: 403 });

    mgr.clearSession();
    await expect(
      client.listPatientAppointments("tenant-a", "hosp-1", "pat-1")
    ).rejects.toMatchObject({ status: 401 });
  });

  it("surfaces 409 ActivationGated cleanly when M23 portal gate is closed", async () => {
    const mgr = new MobileSessionManager();
    mgr.setSession({
      accessToken: "tok-1",
      expiresAtMs: Date.now() + 60_000,
      subject: "patient-sub-1",
      tenantId: "tenant-a"
    });

    const mockFetch = async () =>
      new Response(
        JSON.stringify({ title: "Wave 4 operation failed", detail: "Module M23 is activation-gated." }),
        { status: 409, headers: { "Content-Type": "application/json" } }
      );

    const client = new HeapCareMobilePortalClient("http://localhost:8081", mgr, mockFetch as typeof fetch);
    try {
      await client.requestPortalLink("tenant-a", "hosp-1", { patientId: "pat-1", channel: "App" });
      expect.fail("Expected 409 MobilePortalError");
    } catch (err) {
      expect(err).toBeInstanceOf(MobilePortalError);
      expect((err as MobilePortalError).status).toBe(409);
      expect((err as MobilePortalError).isActivationGated).toBe(true);
    }
  });

  it("requires explicit DPDP consent before updating notification preferences", async () => {
    const mgr = new MobileSessionManager();
    mgr.setSession({
      accessToken: "tok-1",
      expiresAtMs: Date.now() + 60_000,
      subject: "patient-sub-1",
      tenantId: "tenant-a"
    });
    const client = new HeapCareMobilePortalClient("http://localhost:8081", mgr);
    await expect(
      client.updateNotificationPreferences("tenant-a", "hosp-1", "pat-1", {
        appointmentReminders: true,
        labResultReadyAlerts: true,
        preferredLocale: "hi-IN",
        dpdpConsentAccepted: false
      })
    ).rejects.toMatchObject({ status: 400 });
  });
});
