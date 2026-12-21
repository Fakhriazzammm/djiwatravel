import { describe, expect, it } from "vitest";
import { FIRSTY_WEBHOOK_URL, firstyWebhookStatus, wantedFirstyEventTypes } from "@/lib/firsty-webhook-config";

describe("firsty webhook config", () => {
  const wanted = wantedFirstyEventTypes(["esim.installed", "package.usage", "sms.received"]);
  it("wants only esim and package events", () => expect(wanted).toEqual(["esim.installed", "package.usage"]));
  it("reports missing when no endpoint has our url", () => {
    expect(firstyWebhookStatus([{ webhookEndpointReference: "A", url: "https://x.test", eventTypes: [] }], wanted)).toEqual({ state: "missing" });
  });
  it("reports the gap and inactive endpoints", () => {
    const e = { webhookEndpointReference: "K", url: `${FIRSTY_WEBHOOK_URL}/`, eventTypes: ["esim.installed"] };
    expect(firstyWebhookStatus([e], wanted)).toEqual({ state: "gap", reference: "K", active: true, missing: ["package.usage"] });
    expect(firstyWebhookStatus([{ ...e, eventTypes: wanted, active: false }], wanted)).toMatchObject({ state: "gap", active: false });
    expect(firstyWebhookStatus([{ ...e, eventTypes: wanted }], wanted).state).toBe("ok");
  });
});
