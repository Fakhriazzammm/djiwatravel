import { encryptEsimSecret } from "./esim-secret-crypto";
import type { EsimProfileRecord } from "./reseller-repository";

type ProviderProfilePayload = Record<string, unknown>;
const first = (source: ProviderProfilePayload, keys: string[]) =>
  keys.map((key) => source[key]).find((value) => typeof value === "string" && value.length > 0) as
    string | undefined;

function providerTimestamp(value: string | undefined) {
  if (!value) return undefined;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? new Date(parsed).toISOString() : undefined;
}

/** Converts provider profile fields into the encrypted DB shape; plaintext is not returned. */
export function protectProviderProfile(
  orderId: string,
  payload: ProviderProfilePayload,
): EsimProfileRecord {
  const nested = (payload["obj"] ?? payload["data"] ?? payload) as ProviderProfilePayload;
  const profile = (nested["esimProfile"] ?? nested["profile"] ?? nested) as ProviderProfilePayload;
  const iccid = first(profile, ["iccid", "ICCID"]);
  const esimTranNo = first(profile, ["esimTranNo", "esim_tran_no"]);
  const activationCode = first(profile, ["activationCode", "activation_code", "ac"]);
  // Firsty and eSIM Access send only the full LPA string: the SM-DP+ host is its second part.
  const lpaHost = /^LPA:1\$([^$]+)\$/i.exec((activationCode ?? first(profile, ["qrCode", "lpa"]) ?? "").trim())?.[1];
  const smdp = first(profile, ["smdpAddress", "smdp", "smdp_address"]) ?? lpaHost;
  const qrPayload =
    first(profile, ["qrCode", "qrPayload", "qr_payload", "lpa"]) ??
    // eSIM Access and Firsty return the complete "LPA:1$smdp$code" string in `ac`.
    (activationCode?.toUpperCase().startsWith("LPA:") ? activationCode : undefined) ??
    (smdp && activationCode ? `LPA:1$${smdp}$${activationCode}` : undefined);
  if (!iccid) throw new Error("Response provider tidak berisi ICCID");
  if (!activationCode && !qrPayload)
    throw new Error("Response provider tidak berisi activation code atau QR payload");
  const expiresAt = providerTimestamp(
    first(profile, ["expiredTime", "expirationTime", "expiresAt", "expires_at"]),
  );
  const activatedAt = providerTimestamp(
    first(profile, ["activatedTime", "activatedAt", "activated_at"]),
  );
  return {
    orderId,
    iccid,
    ...(esimTranNo ? { esimTranNo } : {}),
    ...(smdp ? { smdpAddress: smdp } : {}),
    status: first(profile, ["status", "profileStatus", "esimStatus", "smdpStatus"]) ?? "RELEASED",
    ...(qrPayload ? { qrPayloadEncrypted: encryptEsimSecret(qrPayload) } : {}),
    ...(activationCode ? { activationCodeEncrypted: encryptEsimSecret(activationCode) } : {}),
    ...(activatedAt ? { activatedAt } : {}),
    ...(expiresAt ? { expiresAt } : {}),
  };
}
