# Djiwa Travel agent instructions

This is the shared entrypoint for Codex, Claude, OpenCode, IDE agents, and
deployment harnesses working in Djiwa Travel. Read it before changing files,
then use the canonical documents below rather than reconstructing the system
from memory:

- `PROJECT.md` — architecture, route/source map, ownership, integrations,
  cross-project contracts, VPS targets, and release runbooks.
- `DESIGN.md` — customer/admin UI, iOS-inspired hierarchy, accessibility,
  interaction, motion, and 3D asset contracts.
- `DESIGN.md` → "Mobile compact scale" is mandatory for every customer page
  or page fix (iOS density, no oversized or AI-slop UI); use the
  `djiwa-mobile-ui` skill.
- `LESSONS.md` — verified incidents, root causes, safe fixes, and prevention
  rules; append lessons instead of duplicating architecture facts.
- `README.md` — short onboarding, command matrix, and document index.

## Orient before changing

1. Confirm `pwd`, the Git repository, current branch, `git status --short`,
   target app, environment, database, service, VPS, and public origin.
2. Inspect the source route/module and its tests before editing. Source code,
   migrations, environment templates, and deploy scripts outrank inventories
   in documentation; record drift instead of silently inventing facts.
3. Preserve unrelated worktree changes. Keep a requested change narrow and
   report local, committed, pushed, deployed, service, and public boundaries
   separately.

## Boundaries that must not drift

- Djiwa Travel and Djiwa Tentram/Djiwa Pay are separate apps, repositories,
  databases, VPS targets, and release runbooks unless verified for this task.
  Travel production uses `/home/ubuntu/djiwatravel`; Tentram uses
  `/opt/djiwatentramapp`. The central auth/profile contract is served through
  `api.djiwatentram.web.id`; inspect the other repository before changing it.
- Better Auth's verified HttpOnly session is the ownership source. Derive
  `customer_auth_subject` and customer/profile ownership server-side; never
  accept a browser-supplied owner, wallet source, or order owner.
- Djiwa Pay owns wallet balance, ledger, settlement, and Mayar authority.
  Travel may initiate a bounded bridge/top-up flow but must not duplicate the
  wallet ledger or retain payment credentials.
- Server-only credentials, provider tokens, cookies, customer data, and
  database URLs stay out of client bundles, `VITE_` variables, docs, logs,
  screenshots, tests, and commits.

## Change and verify safely

- Follow the route → loader/action/server module → database/provider trace.
  Keep server-only imports in server modules and make webhooks/idempotent jobs
  safe to retry.
- Treat every feature or feature fix as an end-to-end product change. Before
  coding, identify the customer journey (how a customer uses it) and the admin
  journey (how the team enables, configures, monitors, moderates, fulfills, or
  troubleshoots it). Implement and verify both surfaces in the same change;
  do not stop after the customer UI or after an admin CRUD screen works.
- The end-to-end trace must cover customer UI/state, admin UI/state, shared
  server actions/loaders, authorization and ownership, database/migration or
  provider changes, retry/error behavior, focused tests, and release checks.
  A feature is incomplete when either customer use or admin operation cannot
  be completed safely. If one side is genuinely not applicable, record the
  reason, the checked routes/modules, and the verification evidence in the
  handoff and plan/review notes.
- For each feature, write a small surface matrix before implementation:
  customer entry/result, admin entry/control, source of truth, permissions,
  empty/loading/error states, and the test proving the contract. Keep the
  customer and admin behavior consistent when an admin setting changes.
- Use additive, reviewable numbered SQL migrations. Run the local focused
  checks first, then the relevant build/full suite; never treat a known
  baseline failure as a new regression without comparing output.
- For release work, inspect `scripts/deploy-vps.sh`, `scripts/autodeploy.sh`,
  and the target systemd/nginx configuration. Verify source revision, built
  artifact, active service/listener, localhost routes, public routes, and
  rollback boundary separately. Do not push, merge, or deploy unless asked.

When reporting, include the customer/admin surface matrix, changed files,
verification commands and results, known unrelated failures, and whether the
result is local, committed, pushed, deployed, internally healthy, or publicly
reachable.

<!-- BEGIN:firsty-agent-rules -->

## Firsty

This project builds on Firsty: travel and local eSIMs over one API. Before you write Firsty code or run the `firsty` CLI (`npx firsty@latest` if it isn't installed or is older than 0.8.0), load the `firsty` skill. Read the docs rather than recall them: `firsty recipe <name>` gives each part of the integration with the check its code has to pass, and `firsty docs read <path>` prints any page below.

- Every eSIM order names its `esimVariant`: there's no default. `sandbox` is free mock data that never installs on a phone. `travel_ota` is real and paid from the user's balance, on the test account too, so order one only when the user asks.
- A test account holds 25 eSIMs in all, ever. Reuse the ones it has (`firsty esim list`), and never order in a loop or a test suite.
- The product calls the API from its backend only, with the client ID and secret read from the environment. Neither ever goes in code, a browser, an app or the chat.
- Never read `~/.config/firsty` or the OS keychain: the CLI keeps its login there, and you never need it.
- Topping up, signing the agreement and going live are the user's to do, in the partner area.

### Docs index

Read a page with `firsty docs read <path>`, or at `https://developers.firsty.app<path>.md`.

- Overviews: /documentation, /api-reference, /errors
- /documentation: get-api-key, openapi-spec
- /documentation/getting-started: quickstart, environments, authentication, rate-limits, errors-and-retries, cli
- /documentation/concepts: profiles, esim-variants, esim-lifecycle, esim-installation, packages, subscriptions, usage, number-porting, webhooks, reconciliation, embedded-web-app
- /documentation/concepts/packages: lifecycle
- /documentation/concepts/number-porting: belgium, netherlands
- /documentation/resources: glossary, builders-faq
- /api-reference: authentication, errors, webhooks
- /api-reference/authentication: get-access-token
- /api-reference/catalog: list-package-plans, list-esim-variants, list-webhook-event-types
- /api-reference/profile: list-profiles, get-profile, update-profile
- /api-reference/esim: order-esim, list-profile-esims, get-profile-esim, swap-profile-esim, swap-profile-esim-msisdn, update-profile-esim-lifecycle, get-esim-services, change-esim-services, list-profile-esim-updates
- /api-reference/usage: list-profile-usage-history, list-profile-sessions, get-profile-esim-usage, list-profile-esim-usage-history, list-profile-esim-sessions
- /api-reference/packages: list-profile-esim-packages, order-profile-esim-package, list-profile-esim-package-history, get-profile-esim-package, update-profile-esim-package, delete-profile-esim-package, activate-profile-esim-package
- /api-reference/subscription-plans: list-subscription-plans, create-subscription-plan, get-subscription-plan, update-subscription-plan
- /api-reference/subscriptions: list-profile-subscriptions, create-profile-subscription, get-profile-subscription, perform-subscription-action, cancel-scheduled-subscription-action
- /api-reference/porting: list-port-outs, get-port-out, answer-port-out, list-port-ins, create-port-in, get-port-in, cancel-port-in, reschedule-port-in, abandon-port-in
- /api-reference/number-registration: get-number-registration, upsert-number-registration
- /api-reference/management: get-client, list-client-webhooks, create-client-webhook, update-client-webhook, delete-client-webhook, rotate-client-webhook-secret
- /api-reference/webhooks: esim, package, porting, number-registration, sms, subscription
- /errors/<code>: a page per error code, which an error's `type` links to
- Recipes, with `firsty recipe <name>`: token, order-esim, webhooks

`npx firsty@latest setup` writes this section between its markers, and brings it up to date when it runs again. Anything outside the markers is yours.

<!-- END:firsty-agent-rules -->
