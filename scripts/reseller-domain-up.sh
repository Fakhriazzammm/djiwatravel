#!/usr/bin/env bash
# Run on the Travel VPS (as ubuntu, sudo) AFTER the domain's A record points here and Admin
# has verified it. Adds an nginx server block that proxies to the app and issues HTTPS.
# Usage: scripts/reseller-domain-up.sh tokoanda.com
set -euo pipefail
d="${1:?domain}"
[[ "$d" =~ ^([a-z0-9-]+\.)+[a-z]{2,}$ ]] || { echo "domain tidak valid" >&2; exit 2; }
conf="/etc/nginx/sites-available/reseller-$d"
sudo tee "$conf" >/dev/null <<NG
server {
    server_name $d;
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
sudo ln -sf "$conf" "/etc/nginx/sites-enabled/reseller-$d"
sudo nginx -t
sudo systemctl reload nginx
sudo certbot --nginx -d "$d" --non-interactive --agree-tos --register-unsafely-without-email --redirect
echo "OK $d"
