# Claude instructions for Djiwa Travel

Follow `AGENTS.md` as the canonical repository policy. Do not duplicate or
override its rules.

Before work, read the relevant sections of:

- `PROJECT.md` for architecture, ownership, integrations, routes, and VPS
  boundaries;
- `DESIGN.md` for product/UI and 3D asset decisions;
- `LESSONS.md` for verified operational guardrails; and
- `README.md` for onboarding and commands.

Preserve unrelated changes, keep secrets server-side, deliver every feature or
feature fix end-to-end across the customer journey and the corresponding Admin
operation/control, verify source and target environment boundaries, and report
local/commit/push/deploy/health status separately as required by `AGENTS.md`.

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
