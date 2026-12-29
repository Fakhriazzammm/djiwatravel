#!/usr/bin/env bash
# Run on the Travel VPS as root. Adds an nginx server block for a reseller custom domain and issues
# HTTPS. nginx is only reloaded after `nginx -t` passes; any failure removes the new block again.
# Usage: scripts/reseller-domain-up.sh tokoanda.com [www]
set -euo pipefail
d="${1:?domain}"
www="${2:-}"
[[ "$d" =~ ^([a-z0-9-]+\.)+[a-z]{2,}$ ]] || { echo "domain tidak valid" >&2; exit 2; }
conf="/etc/nginx/sites-available/reseller-$d"
link="/etc/nginx/sites-enabled/reseller-$d"
names="$d"; args=(-d "$d")
if [ "$www" = "www" ]; then names="$d www.$d"; args+=(-d "www.$d"); fi
undo() { rm -f "$link" "$conf"; nginx -t >/dev/null 2>&1 && systemctl reload nginx || true; }
cat >"$conf" <<NG
server {
    server_name $names;
    client_max_body_size 8m;
    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
    }
    listen 80;
}
NG
ln -sf "$conf" "$link"
if ! nginx -t >/dev/null 2>&1; then undo; echo "nginx -t gagal untuk $d" >&2; exit 3; fi
systemctl reload nginx
if ! certbot --nginx "${args[@]}" --non-interactive --agree-tos --register-unsafely-without-email --redirect; then
  undo; echo "certbot gagal untuk $d" >&2; exit 4
fi
nginx -t >/dev/null 2>&1 || { undo; exit 5; }
echo "OK $d"
