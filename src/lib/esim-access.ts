import { createHmac, randomUUID } from "node:crypto";

/**
 * Read-only access to eSIMs already bought through eSIM Access. The provider is retired for new
 * sales: nothing here lists, prices or orders. It only reads the issued profiles of an existing
 * order so its customer keeps their activation code, status and usage.
 */
const BASE_URL = "https://api.esimaccess.com";

type JsonValue = null | boolean | number | string | JsonValue[] | { [key: string]: JsonValue };
type ApiResponse<T extends JsonValue = JsonValue> = {
  errorCode?: string | number;
  errorMessage?: string;
  errorMsg?: string;
  obj?: T;
  data?: T;
};

export function buildEsimAccessSignature(input: {
  timestamp: string;
  requestId: string;
  accessCode: string;
  requestBody: string;
  secretKey: string;
}) {
  return createHmac("sha256", input.secretKey)
    .update(input.timestamp + input.requestId + input.accessCode + input.requestBody)
    .digest("hex");
}

export function providerErrorMessage(payload: ApiResponse, status?: number) {
  const code = payload.errorCode == null ? undefined : String(payload.errorCode);
  return (
    payload.errorMessage ?? payload.errorMsg ?? `eSIM Access error ${code ?? status ?? "unknown"}`
  );
}

async function request<T extends JsonValue = JsonValue>(
  path: string,
  body: Record<string, unknown> = {},
) {
  const accessCode = process.env["ESIM_ACCESS_CODE"];
  const secretKey = process.env["ESIM_ACCESS_SECRET_KEY"];
  if (!accessCode || !secretKey) throw new Error("eSIM Access belum dikonfigurasi di server");
  const requestId = randomUUID();
  const timestamp = String(Date.now());
  const requestBody = JSON.stringify(body);
  const signature = buildEsimAccessSignature({
    timestamp,
    requestId,
    accessCode,
    requestBody,
    secretKey,
  });
  const response = await fetch(`${BASE_URL}${path}`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "RT-AccessCode": accessCode,
      "RT-RequestID": requestId,
      "RT-Timestamp": timestamp,
      "RT-Signature": signature,
    },
    body: requestBody,
    signal: AbortSignal.timeout(15_000),
  });
  const payload = (await response.json()) as ApiResponse<T>;
  const code = payload.errorCode == null ? undefined : String(payload.errorCode);
  if (!response.ok || (code && code !== "0")) {
    throw new Error(providerErrorMessage(payload, response.status));
  }
  return payload;
}

/** Reads the eSIM profiles the provider has issued for one provider order number. */
export async function queryEsimAccessProfilesServer(input: { orderNo: string }) {
  return request("/api/v1/open/esim/query", {
    pager: { pageNum: 1, pageSize: 20 },
    orderNo: input.orderNo,
  });
}
