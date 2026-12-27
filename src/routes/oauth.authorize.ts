import { createFileRoute } from "@tanstack/react-router";

/**
 * Layar izin (consent) OAuth untuk MCP. Pengguna masuk dengan Google lewat Better Auth yang sudah
 * ada — halaman ini tidak pernah menerima password. Yang ditampilkan: nama klien + daftar scope
 * dalam bahasa manusia, dan pilihan menolak.
 */
const PAGE = (title: string, body: string) => `<!doctype html>
<html lang="id"><head><meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta name="robots" content="noindex" />
<title>${title} — Djiwa Travel</title>
<style>
 :root{color-scheme:light}
 body{margin:0;font:15px/1.55 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;background:#f6f6f7;color:#111}
 main{max-width:460px;margin:12vh auto;padding:24px;background:#fff;border-radius:18px;box-shadow:0 8px 30px rgba(0,0,0,.06)}
 h1{font-size:19px;margin:0 0 6px} p{margin:8px 0;color:#444}
 ul{padding-left:18px;margin:10px 0} li{margin:4px 0;color:#333}
 .muted{font-size:12.5px;color:#777}
 button{width:100%;padding:12px;border-radius:12px;border:0;font-weight:700;font-size:15px;cursor:pointer}
 .ok{background:#c8102e;color:#fff;margin-top:14px}
 .no{background:#eee;color:#333;margin-top:8px}
 .brand{font-weight:800;letter-spacing:-.02em;margin-bottom:10px}
</style></head><body><main>${body}</main></body></html>`;

const escape = (value: string) =>
  value.replace(
    /[&<>"']/g,
    (char) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char] as string,
  );

export const Route = createFileRoute("/oauth/authorize")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const params = url.searchParams;
        const clientId = params.get("client_id") ?? "";
        const redirectUri = params.get("redirect_uri") ?? "";
        const challenge = params.get("code_challenge") ?? "";
        const method = params.get("code_challenge_method") ?? "";
        const state = params.get("state") ?? "";
        const scopeParam = params.get("scope") ?? "orders:read esim:read";

        const { findClient, parseScopes, MCP_SCOPES } = await import("@/lib/mcp-oauth.server");
        const client = await findClient(clientId);
        if (
          !client ||
          !client.redirect_uris.includes(redirectUri) ||
          !challenge ||
          method !== "S256"
        )
          return new Response(
            PAGE(
              "Permintaan tidak valid",
              "<div class='brand'>Djiwa Travel</div><h1>Permintaan tidak valid</h1><p>Klien atau alamat pengembalian tidak dikenali. Coba sambungkan ulang dari aplikasi AI-mu.</p>",
            ),
            { status: 400, headers: { "content-type": "text/html; charset=utf-8" } },
          );

        const scopes = parseScopes(scopeParam);
        const { optionalSessionCustomer } = await import("@/lib/guest-orders.server");
        const user = await optionalSessionCustomer().catch(() => null);

        if (!user) {
          return new Response(
            PAGE(
              "Masuk untuk menyambungkan",
              `<div class='brand'>Djiwa Travel</div>
               <h1>Masuk untuk menyambungkan akun</h1>
               <p><b>${escape(client.client_name)}</b> meminta akses ke data akun Djiwa Travel-mu.</p>
               <p class="muted">Masuk dengan Google untuk melanjutkan. Kami tidak menerima atau menyimpan password.</p>
               <button class="ok" id="masuk">Masuk dengan Google</button>
               <script>
                 document.getElementById('masuk').addEventListener('click', async () => {
                   const response = await fetch('/api/auth/sign-in/social', {
                     method: 'POST', headers: { 'content-type': 'application/json' },
                     body: JSON.stringify({ provider: 'google', callbackURL: location.href }),
                   });
                   const data = await response.json().catch(() => ({}));
                   location.href = data.url || data.redirect || '/';
                 });
               </script>`,
            ),
            {
              status: 401,
              headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" },
            },
          );
        }

        const scopeItems = scopes
          .map((scope) => `<li><b>${escape(scope)}</b> — ${escape(MCP_SCOPES[scope])}</li>`)
          .join("");
        const hidden = (name: string, value: string) =>
          `<input type="hidden" name="${name}" value="${escape(value)}" />`;
        return new Response(
          PAGE(
            "Izinkan akses",
            `<div class='brand'>Djiwa Travel</div>
             <h1>Izinkan ${escape(client.client_name)}?</h1>
             <p>Masuk sebagai <b>${escape(user.email ?? "akun Djiwa")}</b>. Aplikasi ini akan bisa:</p>
             <ul>${scopeItems}</ul>
             <p class="muted">Hanya data akun ini. Pembayaran tetap di halaman checkout Djiwa Travel. Kamu bisa mencabut akses kapan saja dari Profil.</p>
             <form method="post">
               ${hidden("client_id", clientId)}${hidden("redirect_uri", redirectUri)}
               ${hidden("code_challenge", challenge)}${hidden("state", state)}
               ${hidden("scope", scopes.join(" "))}
               <button class="ok" name="decision" value="allow">Izinkan</button>
               <button class="no" name="decision" value="deny">Tolak</button>
             </form>`,
          ),
          { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } },
        );
      },

      POST: async ({ request }) => {
        const form = new URLSearchParams(await request.text());
        const clientId = form.get("client_id") ?? "";
        const redirectUri = form.get("redirect_uri") ?? "";
        const challenge = form.get("code_challenge") ?? "";
        const state = form.get("state") ?? "";
        const scopes = form.get("scope") ?? "";
        const decision = form.get("decision");
        const target = new URL(redirectUri);
        const keep = (extra: Record<string, string>) => {
          for (const [key, value] of Object.entries(extra)) target.searchParams.set(key, value);
          if (state) target.searchParams.set("state", state);
          return new Response(null, { status: 302, headers: { location: target.toString() } });
        };
        if (decision !== "allow") return keep({ error: "access_denied" });

        const { findClient, parseScopes, createCode } = await import("@/lib/mcp-oauth.server");
        const client = await findClient(clientId);
        if (!client || !client.redirect_uris.includes(redirectUri))
          return new Response("Klien tidak dikenali", { status: 400 });
        const { optionalSessionCustomer } = await import("@/lib/guest-orders.server");
        const user = await optionalSessionCustomer().catch(() => null);
        if (!user)
          return new Response("Sesi berakhir; ulangi dari aplikasi AI-mu.", { status: 401 });
        const code = await createCode({
          clientId,
          subject: user.id,
          scopes: parseScopes(scopes),
          codeChallenge: challenge,
          redirectUri,
        });
        return keep({ code });
      },
    },
  },
});
