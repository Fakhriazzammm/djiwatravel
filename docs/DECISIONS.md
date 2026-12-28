# Decisions (ADR)

> One entry per significant decision. Newest on top.

## ADR-0002 — Reseller program: wholesale orders paid from the member's Djiwa Pay wallet

- **Date:** 2026-12-29
- **Status:** accepted
- **Context:** Resellers sell Djiwa eSIMs under their own brand and price. Repo policy says Djiwa Pay owns balance, ledger and settlement; Travel must not duplicate a wallet ledger.
- **Decision:** A reseller is a normal signed-in member with a `resellers` row. A reseller order is a normal `customer_orders` row paid through the existing `djiwa_pay` flow, priced at **wholesale** (provider cost x tier multiplier 1.35/1.30/1.25 by 30-day paid volume, hard floor 1.20 and Rp5.000, never above our retail). Wholesale is computed inside the order transaction from the same package object (`resolveWholesaleIdr`), never from browser input. Deposit = the member's Djiwa Pay balance (top-up via the existing `/wallet` flow). The reseller's sell price lives in `reseller_prices` / `resellers.markup_percent`, clamped to [retail x 0.95, retail x 1.5]. The public store `/r/<slug>` shows reseller prices and orders through the reseller's WhatsApp; **customers pay the reseller directly**, so Travel holds no customer money and needs no sales-balance or withdrawal ledger. Pricing config is the versioned admin setting `reseller_pricing`, edited at `/admin/resellers` with audit rows.
- **Consequences:** No new ledger or payout code. Deferred: custom-domain automation and wildcard subdomains (Admin records the domain and its status only), buying domains through Helipod, per-customer checkout and promo codes. Resellers' eSIMs are delivered to the reseller account (`/my-esim`) to forward to the customer.

## ADR-0001 — Use the 4-agent crew (orchestrator / planner+video / image / executor)

- **Date:** YYYY-MM-DD
- **Status:** accepted
- **Context:** Multiple agent CLIs available (Hermes, Claude Code, Codex, pi); without role separation they step on each other.
- **Decision:** Hermes orchestrates only; Claude Code plans + renders video; Codex generates images; pi executes code.
- **Consequences:** One writer per area; approvals gate paid/destructive actions; tasks run in worktrees.
