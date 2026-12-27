-- MCP OAuth: penautan akun Google (Better Auth) ke server MCP /mcp.
-- Token hanya disimpan sebagai hash SHA-256; plaintext dikirim sekali ke klien.
create table if not exists public.mcp_oauth_clients (
  client_id text primary key,
  client_name text not null,
  redirect_uris jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.mcp_oauth_codes (
  code_hash text primary key,
  client_id text not null,
  subject text not null,
  scopes text[] not null,
  code_challenge text not null,
  redirect_uri text not null,
  expires_at timestamptz not null,
  used_at timestamptz
);

create table if not exists public.mcp_oauth_tokens (
  token_hash text primary key,
  client_id text not null,
  subject text not null,
  scopes text[] not null,
  kind text not null,
  expires_at timestamptz not null,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists mcp_oauth_tokens_subject_idx on public.mcp_oauth_tokens (subject);
create index if not exists mcp_oauth_tokens_hash_idx on public.mcp_oauth_tokens (token_hash);

create table if not exists public.mcp_oauth_audit (
  id bigserial primary key,
  subject text not null,
  client_id text,
  tool text not null,
  scopes text[],
  at timestamptz not null default now()
);
