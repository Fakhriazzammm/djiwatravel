# T2 — Implement GET /v1/invoices with cursor pagination

Status: done

## Changed
- `src/routes/invoices.ts` — added `GET /v1/invoices` (limit + cursor params).
- `src/services/invoices.ts` — `listPage(cursor, limit)` using keyset pagination.
- `tests/invoices.test.ts` — 6 cases (default page, cursor round-trip, last page, bad cursor, auth).

## Commands
- `npm test -- invoices` → 6 passed, 0 failed
- `npm run lint` → clean

## Evidence
```
PASS tests/invoices.test.ts
  ✓ default page returns 20 newest
  ✓ cursor continues without overlap
  ✓ last page stops cleanly
  ✓ invalid cursor → 400
  ✓ unauthenticated → 401
  ✓ limit>100 clamps to 100
```

## Blockers
None.

## Next
Consider an index on `(created_at, id)` if the table grows — not done here.
