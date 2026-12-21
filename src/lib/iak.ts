import { createHmac } from "node:crypto";

/**
 * Read-only access to eSIMs already bought through IAK (reached only via Djiwa Tentram's
 * `iak-ppob` gateway). IAK is retired for new sales: nothing here lists, prices or orders. It only
 * keeps the status, activation code and ICCID of an existing order readable for its customer.
 */
const DEFAULT_GATEWAY = "https://api.djiwatentram.web.id/api/ppob/iak/";

export class IakError extends Error {
  constructor(
    message: string,
    readonly code: string,
  ) {
    super(message);
    this.name = "IakError";
  }
}

type Json = Record<string, unknown>;

export type IakOrderStatus = "pending" | "success" | "failed";
export type IakOrder = {
  refId: string;
  status: IakOrderStatus;
  /** True only for "TRANSACTION NOT FOUND": the ref_id was never submitted. */
  notFound: boolean;
  message: string;
  activationCode: string | null;
  serialNumber: string | null;
  transactionId: string | null;
  priceIdr: number | null;
};

/**
 * IAK answers `sn` with the real ICCID only once the eSIM has been issued; before that it is empty,
 * a fake placeholder or a non-numeric ref. Only a plain 18-22 digit value is a usable ICCID, and
 * anything else must fall back to a synthetic key instead of pretending to be one.
 */
const REAL_ICCID_RE = /^\d{18,22}$/;
export function isRealIccid(sn: string | null | undefined): boolean {
  return REAL_ICCID_RE.test(String(sn ?? "").trim());
}

async function gateway<T = Json>(body: Json, timeoutMs = 60_000): Promise<T> {
  const secret = process.env["IAK_GATEWAY_SECRET"];
  if (!secret) throw new IakError("IAK belum dikonfigurasi di server", "iak_not_configured");
  const rawBody = JSON.stringify(body);
  const timestamp = String(Math.floor(Date.now() / 1000));
  const signature = createHmac("sha256", secret).update(`${timestamp}.${rawBody}`).digest("hex");
  const response = await fetch(process.env["IAK_GATEWAY_URL"] || DEFAULT_GATEWAY, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-djiwa-source": "djiwa-travel",
      "x-djiwa-timestamp": timestamp,
      "x-djiwa-signature": signature,
    },
    body: rawBody,
    signal: AbortSignal.timeout(timeoutMs),
  });
  const payload = (await response.json().catch(() => ({}))) as {
    success?: boolean;
    data?: { data?: unknown } & Json;
    error?: { code?: string; message?: string };
  };
  if (!response.ok || payload.success === false) {
    throw new IakError(
      payload.error?.message ?? `IAK gateway ${response.status}`,
      payload.error?.code ?? `http_${response.status}`,
    );
  }
  return payload.data as T;
}

export function isIakPackageCode(code: string): boolean {
  return code.trim().startsWith("iak:");
}

function parseOrder(refId: string, data: Json): IakOrder {
  const raw = ((data["raw"] as Json | undefined)?.["data"] ?? data) as Json;
  const status = String(data["status"] ?? "pending") as IakOrderStatus;
  const message = String(raw["message"] ?? data["message"] ?? "");
  const price = Number(raw["price"]);
  return {
    refId,
    status: status === "success" || status === "failed" ? status : "pending",
    notFound: /not found/i.test(message) || String(raw["rc"] ?? "") === "06",
    message,
    activationCode: (raw["activation_code"] as string | undefined)?.trim() || null,
    serialNumber: (raw["sn"] as string | undefined)?.trim() || null,
    transactionId: raw["tr_id"] == null ? null : String(raw["tr_id"]),
    priceIdr: Number.isFinite(price) ? price : null,
  };
}

export async function fetchIakOrder(refId: string): Promise<IakOrder> {
  return parseOrder(refId, await gateway<Json>({ action: "check-status", ref_id: refId }, 30_000));
}
