#!/usr/bin/env node
// Registers the TripoSIM webhook once. The signing secret is returned only on creation, so it is
// written straight to the env file and never printed. Usage:
//   node scripts/register-triposim-webhook.mjs [--env /etc/djiwatravel.env] [--url https://djiwatravel.com/api/webhooks/triposim]
import { appendFileSync, readFileSync } from "node:fs";

const args = process.argv.slice(2);
const arg = (name, fallback) => (args.includes(name) ? args[args.indexOf(name) + 1] : fallback);
const envFile = arg("--env", ".env.local");
const url = arg("--url", "https://djiwatravel.com/api/webhooks/triposim");
const base = "https://api.triposim.com/v1";

const envText = readFileSync(envFile, "utf8");
const read = (key) => envText.match(new RegExp(`^${key}=(.*)$`, "m"))?.[1]?.trim();
const clientId = process.env.TRIPOSIM_CLIENT_ID || read("TRIPOSIM_CLIENT_ID");
const clientSecret = process.env.TRIPOSIM_CLIENT_SECRET || read("TRIPOSIM_CLIENT_SECRET");
if (!clientId || !clientSecret) throw new Error("TRIPOSIM_CLIENT_ID/SECRET missing");
if (read("TRIPOSIM_WEBHOOK_SECRET")) throw new Error("TRIPOSIM_WEBHOOK_SECRET already set; refusing to register twice");

const call = async (path, init = {}, token) => {
  const response = await fetch(base + path, {
    ...init,
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok || body.success === false) throw new Error(`${path} ${response.status} ${body?.error?.code ?? ""}`);
  return body.data ?? body;
};

const auth = await call("/auth/token", {
  method: "POST",
  body: JSON.stringify({ client_id: clientId, client_secret: clientSecret, grant_type: "client_credentials" }),
});
const existing = await call("/webhooks", {}, auth.access_token);
const list = Array.isArray(existing) ? existing : (existing.webhooks ?? []);
if (list.some((hook) => hook.url === url)) throw new Error("webhook for this URL already exists; rotate its secret in the portal");
const created = await call(
  "/webhooks",
  {
    method: "POST",
    body: JSON.stringify({ url, events: ["*"], description: "Djiwa Travel eSIM status" }),
  },
  auth.access_token,
);
const secret = created.signing_secret;
if (!secret) throw new Error("TripoSIM returned no signing secret");
appendFileSync(envFile, `\nTRIPOSIM_WEBHOOK_SECRET=${secret}\n`);
console.log(`Webhook ${created.id ?? ""} registered for ${url}; secret saved to ${envFile}.`);
