# Shericeri Action Centre — 2026-12-13

## Scope

The Action Centre is a local-first, deterministic advisory surface built from the signed-in merchant's currently accessible records. It does not require an AI endpoint or a network request to calculate its recommendations.

It prioritizes:
- Expired product records that need review.
- Upcoming expiry records.
- Products at or below their reorder level.
- A material decline in recorded revenue over the latest 30-day period versus the preceding 30 days.
- An estimated net loss based on the existing operational figures.
- Negative net movement in manually recorded cash entries.

## Safety and accounting boundaries

- The Action Centre respects the existing `sheriAiAccessScope()` access flags before using sales, inventory, supplier or finance information.
- Every recommendation is evidence-linked to a count or amount available in the current local business context.
- Review buttons navigate to existing app views. They do not create sales, purchases, payments, stock movements, supplier orders or journal entries.
- No automated reorder, collection, payment, write-off, stock adjustment or journal-posting action is offered.
- Manual cash movements are explicitly described as incomplete cash-flow evidence; the Action Centre does not present them as a full cash-flow statement.
- The user remains responsible for reviewing the source records before taking action.

## Offline behavior

The rule engine uses `buildOSBusinessInsightContext()`, which reads the app's current local state and existing permission scope. It does not call `fetch`, Supabase RPCs, or external AI services. When offline, the UI explicitly identifies that recommendations are based on records stored on the device.

## Simulation requirements

`tests/shericeri-action-centre.test.mjs` verifies:
1. Expired stock is prioritized above other recommendations.
2. Low-stock, falling-sales, loss and cash-review actions are generated from synthetic evidence.
3. Inaccessible inventory, sales and finance data do not produce recommendations.
4. All routes are review-only navigation; the renderer contains no record-write calls.
5. The interface includes four-language labels and remains local-first.

The feature remains isolated on the integration branch and is not a production deployment or language-release approval.
