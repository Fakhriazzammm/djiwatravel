# PLAN — MCP auth (akun tersambung) untuk Djiwa Travel

Status: **rencana disetujui, belum diimplementasikan.** Keputusan pemilik (2026-12-28):
penautan akun memakai **Google Sign-In lewat Better Auth yang sudah berjalan di
djiwatravel.com** — tidak ada sistem login baru.

## Kenapa
Server MCP `/mcp` sekarang hanya membuka katalog publik (tanpa kredensial). Supaya asisten bisa
menjawab "sisa kuota eSIM saya", "pesanan saya", dan "tambahkan kuota", ia butuh izin eksplisit dari
pemilik akun. Tanpa OAuth, membuka data itu berarti membocorkan pesanan orang lain.

## Arsitektur
Djiwa Travel menjadi **OAuth 2.1 authorization server** untuk klien MCP, dengan Better Auth (Google)
sebagai identity provider. Tidak ada password yang disimpan/dilihat server MCP.

- `/.well-known/oauth-protected-resource` → metadata resource `/mcp` (issuer, scopes)
- `/.well-known/oauth-authorization-server` → authorization endpoint, token endpoint, PKCE S256,
  dynamic client registration (RFC 7591) agar klien MCP bisa mendaftar sendiri
- `GET /oauth/authorize` → redirect ke Google (Better Auth) → **layar consent** yang menyebut nama
  klien + daftar scope dalam bahasa manusia
- `POST /oauth/token` → authorization_code + PKCE, lalu refresh_token
- `GET /profile` → kartu **"Akses AI"**: daftar klien tersambung, scope, tombol cabut per klien

## Data (migrasi additive, idempotent)
- `mcp_oauth_clients(client_id pk, name, redirect_uris jsonb, created_at)`
- `mcp_oauth_codes(code_hash pk, client_id, subject, scopes text[], expires_at, used_at)`
- `mcp_oauth_tokens(token_hash pk, client_id, subject, scopes text[], expires_at, revoked_at)`
- `mcp_oauth_audit(id, subject, client_id, tool, scopes, at)` — hanya nama tool, tanpa isi data

Token disimpan **hash**-nya saja (SHA-256), plaintext hanya dikirim sekali ke klien.

## Scope
| Scope | Tool | Data |
|---|---|---|
| `catalog:read` (publik, tanpa token) | search_packages, get_price, create_checkout_link, order_status | katalog |
| `orders:read` | my_orders | pesanan milik subject |
| `esim:read` | my_esims, my_quota | eSIM + pembacaan kuota milik subject |
| `topup:write` (fase 2) | topup_esim | membuat pesanan tambah kuota atas nama subject |

## Aturan keamanan (tidak bisa dinegosiasikan)
1. Setiap tool ber-token **wajib** memfilter `subject = token.subject`; tidak ada parameter yang bisa
   mengganti subject.
2. Tanpa token → `401` + `WWW-Authenticate: Bearer resource_metadata=…` (bukan 200 kosong).
3. Scope kurang → `403` dengan nama scope yang dibutuhkan.
4. Consent menampilkan daftar scope apa adanya, dan bisa ditolak.
5. Cabut akses = `revoked_at` + hapus refresh; tool langsung 401.
6. Tidak ada PII (email/WhatsApp) di respons tool; hanya status, nominal, dan angka kuota.
7. Rate limit per token; audit mencatat tool + scope, bukan payload.

## Uji wajib sebelum rilis
- Unit: matriks scope (setiap tool × setiap scope).
- Integrasi: authorize → code → token (PKCE) → `tools/call my_quota` mengembalikan hanya eSIM akun uji.
- Negatif: tanpa token 401; scope salah 403; token dicabut 401; code dipakai dua kali ditolak.
- Regresi: tool publik tetap jalan tanpa token.

## Rollout
`DJIWA_MCP_OAUTH` default **mati**. Nyalakan setelah uji integrasi lulus, lalu: (1) read-only
(`orders:read`, `esim:read`), (2) `topup:write` setelah read stabil. Halaman `/untuk-ai` dan
`/.well-known/mcp.json` diperbarui pada langkah yang sama supaya janji ke pengguna = kemampuan nyata.
