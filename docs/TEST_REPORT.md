# Test report

Only results that were actually executed are recorded here.

## Run 2026-12-10 (Phase 1, branch develop)
Environment: Linux cloud workspace, Node 22, Jest 29 via jest-expo 58.

| Suite | Total | Passed | Failed | Skipped |
|---|---|---|---|---|
| src/engine (sea time, eligibility) | 52 | 52 | 0 | 0 |
| src/db (migrations on real SQLite via node:sqlite, seed, mappers) | 11 | 11 | 0 | 0 |
| src/lib (expiry) | 10 | 10 | 0 | 0 |
| **Total** | **73** | **73** | **0** | **0** |

Other checks: `tsc --noEmit` clean. Android JS bundle built (`expo export --platform android`).

Not executed: lint (blocked by network), device tests, E2E, accessibility, performance.
