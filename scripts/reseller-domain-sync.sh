#!/usr/bin/env bash
# Root timer job on the Travel VPS: for each reseller domain waiting for HTTPS whose DNS already
# points here, issue a certificate and mark it live. Domains that do not resolve yet are skipped
# and retried on the next run.
set -uo pipefail
IP="${TRAVEL_VPS_IP:-43.173.37.168}"
here="$(cd "$(dirname "$0")" && pwd)"
call() { curl -fsS -m 30 -X POST -H "x-djiwa-task-secret: ${RESELLER_DOMAIN_TASK_SECRET}" \
  -H 'content-type: application/json' -d "$1" http://127.0.0.1:3000/api/tasks/reseller-domains; }
domains="$(call '{"action":"list"}' | grep -o '"domains":\[[^]]*\]' | grep -o '"[a-z0-9.-]*\.[a-z]*"' | tr -d '"')" || exit 0
for d in $domains; do
  [[ "$d" =~ ^([a-z0-9-]+\.)+[a-z]{2,}$ ]] || continue
  dig +short A "$d" @1.1.1.1 | grep -qx "$IP" || { echo "skip $d: DNS belum mengarah"; continue; }
  www=""; dig +short A "www.$d" @1.1.1.1 | grep -qx "$IP" && www="www"
  if "$here/reseller-domain-up.sh" "$d" $www; then
    call "{\"action\":\"verify\",\"domain\":\"$d\"}" >/dev/null && echo "live $d"
  else
    echo "gagal $d (akan dicoba lagi)"
  fi
done
