import { createHash, randomBytes } from "node:crypto";
import { sql } from "drizzle-orm";

import { db } from "@/db/client.server";

/**
 * OAuth 2.1 untuk server MCP: penautan akun memakai Google lewat Better Auth yang sudah ada.
 * Token disimpan sebagai hash SHA-256; plaintext dikirim sekali ke klien. Semua tool ber-token
 * memfilter `subject = token.subject` — tidak ada parameter yang bisa mengganti pemilik data.
 */
export const MCP_SCOPES = {
  "orders:read": "Melihat pesananmu sendiri (status, nominal).",
  "esim:read": "Melihat eSIM dan sisa kuotamu.",
} as const;
export type McpScope = keyof typeof MCP_SCOPES;

export const ACCESS_TTL_S = 60 * 60;
export const REFRESH_TTL_S = 30 * 24 * 60 * 60;
export const CODE_TTL_S = 5 * 60;

export const hashToken = (value: string) => createHash("sha256").update(value).digest("hex");
export const newToken = () => randomBytes(32).toString("base64url");
export const newClientId = () => `djiwa_${randomBytes(9).toString("hex")}`;

/** Drizzle mengikat array JS sebagai record; text[] harus dibangun eksplisit. */
const scopeArray = (scopes: string[]) =>
  sql`array[${sql.join(
    scopes.map((scope) => sql`${scope}`),
    sql`, `,
  )}]::text[]`;

export function parseScopes(raw: string | null | undefined): McpScope[] {
  const wanted = (raw ?? "").split(/[\s,]+/).filter(Boolean);
  return wanted.filter((scope): scope is McpScope => scope in MCP_SCOPES);
}

export async function registerClient(clientName: string, redirectUris: string[]) {
  const clientId = newClientId();
  await db.execute(sql`
    insert into public.mcp_oauth_clients (client_id, client_name, redirect_uris)
    values (${clientId}, ${clientName.slice(0, 120)}, ${JSON.stringify(redirectUris)}::jsonb)`);
  return clientId;
}

export async function findClient(clientId: string) {
  const rows = await db.execute(sql`
    select client_id, client_name, redirect_uris from public.mcp_oauth_clients
     where client_id = ${clientId} limit 1`);
  const row = rows.rows[0] as
    { client_id: string; client_name: string; redirect_uris: string[] } | undefined;
  return row ?? null;
}

export async function createCode(input: {
  clientId: string;
  subject: string;
  scopes: McpScope[];
  codeChallenge: string;
  redirectUri: string;
}) {
  const code = newToken();
  await db.execute(sql`
    insert into public.mcp_oauth_codes
      (code_hash, client_id, subject, scopes, code_challenge, redirect_uri, expires_at)
    values (${hashToken(code)}, ${input.clientId}, ${input.subject}, ${scopeArray(input.scopes)},
            ${input.codeChallenge}, ${input.redirectUri},
            now() + interval '${sql.raw(String(CODE_TTL_S))} seconds')`);
  return code;
}

export async function consumeCode(input: {
  code: string;
  clientId: string;
  codeVerifier: string;
  redirectUri: string;
}) {
  const codeHash = hashToken(input.code);
  const rows = await db.execute(sql`
    select client_id, subject, scopes, code_challenge, redirect_uri, expires_at, used_at
      from public.mcp_oauth_codes where code_hash = ${codeHash} limit 1`);
  const row = rows.rows[0] as
    | {
        client_id: string;
        subject: string;
        scopes: string[];
        code_challenge: string;
        redirect_uri: string;
        expires_at: string;
        used_at: string | null;
      }
    | undefined;
  if (!row) return { error: "invalid_grant" as const };
  if (row.used_at) return { error: "invalid_grant" as const };
  if (new Date(row.expires_at).getTime() <= Date.now()) return { error: "invalid_grant" as const };
  if (row.client_id !== input.clientId) return { error: "invalid_grant" as const };
  if (row.redirect_uri !== input.redirectUri) return { error: "invalid_grant" as const };
  const challenge = createHash("sha256").update(input.codeVerifier).digest("base64url");
  if (challenge !== row.code_challenge) return { error: "invalid_grant" as const };
  const used = await db.execute(sql`
    update public.mcp_oauth_codes set used_at = now()
     where code_hash = ${codeHash} and used_at is null returning code_hash`);
  if (used.rows.length === 0) return { error: "invalid_grant" as const };
  return {
    subject: row.subject,
    scopes: row.scopes.filter((scope): scope is McpScope => scope in MCP_SCOPES),
  };
}

export async function issueTokens(input: {
  clientId: string;
  subject: string;
  scopes: McpScope[];
}) {
  const access = newToken();
  const refresh = newToken();
  await db.execute(sql`
    insert into public.mcp_oauth_tokens (token_hash, client_id, subject, scopes, kind, expires_at)
    values (${hashToken(access)}, ${input.clientId}, ${input.subject}, ${scopeArray(input.scopes)}, 'access',
            now() + interval '${sql.raw(String(ACCESS_TTL_S))} seconds'),
           (${hashToken(refresh)}, ${input.clientId}, ${input.subject}, ${scopeArray(input.scopes)}, 'refresh',
            now() + interval '${sql.raw(String(REFRESH_TTL_S))} seconds')`);
  return {
    access_token: access,
    refresh_token: refresh,
    token_type: "Bearer",
    expires_in: ACCESS_TTL_S,
    scope: input.scopes.join(" "),
  };
}

/** Bearer token dari header Authorization → subject + scopes, atau null. */
export async function readBearer(header: string | null) {
  const match = /^Bearer\s+(.+)$/i.exec((header ?? "").trim());
  if (!match) return null;
  const tokenHash = hashToken(match[1] as string);
  const rows = await db.execute(sql`
    select client_id, subject, scopes, expires_at, revoked_at
      from public.mcp_oauth_tokens
     where token_hash = ${tokenHash} and kind = 'access' limit 1`);
  const row = rows.rows[0] as
    | {
        client_id: string;
        subject: string;
        scopes: string[];
        expires_at: string;
        revoked_at: string | null;
      }
    | undefined;
  if (!row || row.revoked_at) return null;
  if (new Date(row.expires_at).getTime() <= Date.now()) return null;
  return {
    clientId: row.client_id,
    subject: row.subject,
    scopes: row.scopes.filter((scope): scope is McpScope => scope in MCP_SCOPES),
  };
}

export async function audit(
  subject: string,
  clientId: string | null,
  tool: string,
  scopes: string[],
) {
  await db
    .execute(
      sql`
    insert into public.mcp_oauth_audit (subject, client_id, tool, scopes)
    values (${subject}, ${clientId}, ${tool}, ${scopeArray(scopes)})`,
    )
    .catch(() => undefined);
}

export const AUTH_SERVER_METADATA = (site: string) => ({
  issuer: site,
  authorization_endpoint: `${site}/oauth/authorize`,
  token_endpoint: `${site}/oauth/token`,
  registration_endpoint: `${site}/oauth/register`,
  revocation_endpoint: `${site}/oauth/revoke`,
  response_types_supported: ["code"],
  grant_types_supported: ["authorization_code", "refresh_token"],
  code_challenge_methods_supported: ["S256"],
  token_endpoint_auth_methods_supported: ["none"],
  scopes_supported: Object.keys(MCP_SCOPES),
  service_documentation: `${site}/untuk-ai`,
});
