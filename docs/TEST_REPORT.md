# Test report

Only results that were actually executed are recorded here.

## Run 2026-12-10 (Phase 10, branch develop)
| Suite | Total | Passed | Failed | Skipped |
|---|---|---|---|---|
| Unit and integration (domain, data, services, security) | 239 | 239 | 0 | 0 |
| Performance budgets (`src/__perf__`) | 5 | 5 | 0 | 0 |
| Static accessibility (`src/__a11y__`, 27 files × 3 checks) | 81 | 81 | 0 | 0 |
| **Total** | **325** | **325** | **0** | **0** |

**Time zones:** the full suite (239 tests at the time) passed with TZ=UTC, Pacific/Kiritimati, America/Los_Angeles and Asia/Kolkata. The final 325-test run used the default zone (UTC).

**Lint:** `npx eslint .` reports 0 problems.

**Bundles:** Android and iOS JS bundles built (Android Hermes bytecode 6.7 MB).

**Performance** (Node 22 on the build server; expect a mid-range phone running Hermes to be several times slower):
| Operation | Measured | Budget |
|---|---|---|
| analyseService, 300 contracts | 15 ms | 500 ms |
| Master eligibility-date estimate, 300 contracts | 26 ms | 3000 ms |
| planRenewals, 1000 documents | 75 ms | 500 ms |
| reminderSchedule, 1000 documents | 16 ms | 500 ms |
| Vault text search, 2000 rows (SQLite) | 1 ms | 200 ms |
| Joining pack, 40 documents | 102 ms | 3000 ms |

**Coverage** (all of `src/**/*.ts`): statements 85.7% of the files exercised by tests. Pure domain code is 92–100%. Native adapters (`src/security/*Store`, `dbEncryption`, `services/*native*`, `subscription`) are 0–35% because they can only run on a device.

**Not run:** Maestro E2E flows (`.maestro/`), screen-reader passes (VoiceOver, TalkBack), low-storage and permission-denied behaviour on a device, cold-start time. These need the Mac mini or a phone with a development build.

## Run 2026-12-10 (Phase 9, branch develop)
| Suite | Total | Passed | Failed | Skipped |
|---|---|---|---|---|
| src/domain (… plus **entitlement rules**) | 157 | 157 | 0 | 0 |
| src/data | 25 | 25 | 0 | 0 |
| src/services (… plus **backup/restore**: round trip across devices, wrong passphrase, tampering, crafted manifest, malformed files) | 44 | 44 | 0 | 0 |
| src/security (**PIN rules, back-off, auto-lock timing, database key pragma**) | 13 | 13 | 0 | 0 |
| **Total** | **239** | **239** | **0** | **0** |

`tsc --noEmit` clean; Android JS bundle built; `expo config` shows Face ID and biometric permissions. Not run on a device: SQLCipher, biometrics, privacy screen, RevenueCat purchases.

## Run 2026-12-10 (Phase 8, branch develop)
| Suite | Total | Passed | Failed | Skipped |
|---|---|---|---|---|
| src/domain (… plus **joining-pack PDF builder**: page layout and numbering, hidden numbers absent from the file's decompressed content, broken PDF handling, multi-page index, non-Latin text) | 153 | 153 | 0 | 0 |
| src/data | 25 | 25 | 0 | 0 |
| src/services (… plus **pack assembly from encrypted attachments**) | 38 | 38 | 0 | 0 |
| **Total** | **216** | **216** | **0** | **0** |

`tsc --noEmit` clean; Android JS bundle built. Not run: image resizing (expo-image-manipulator) and sharing on a device.

## Run 2026-12-10 (Phase 7, branch develop)
| Suite | Total | Passed | Failed | Skipped |
|---|---|---|---|---|
| src/domain (engine, analysis, OCR, rules, **renewal planner, joining readiness, reminder schedule, .ics**) | 148 | 148 | 0 | 0 |
| src/data | 25 | 25 | 0 | 0 |
| src/services | 37 | 37 | 0 | 0 |
| **Total** | **210** | **210** | **0** | **0** |

`tsc --noEmit` clean; Android JS bundle built. Not run: notification delivery and calendar import on a device.

## Run 2026-12-10 (Phase 6, branch develop)
| Suite | Total | Passed | Failed | Skipped |
|---|---|---|---|---|
| src/domain (engine, analysis, OCR extractor, **rule packs, pathway evaluation, next-pathway selection**) | 132 | 132 | 0 | 0 |
| src/data (migrations, repositories, **rule-pack storage and assessments**) | 25 | 25 | 0 | 0 |
| src/services (vault, encryption, scan flow) | 37 | 37 | 0 | 0 |
| **Total** | **194** | **194** | **0** | **0** |

`tsc --noEmit` clean; Android JS bundle built. Not run: device or UI tests.

## Run 2026-12-10 (Phase 5, branch develop)
| Suite | Total | Passed | Failed | Skipped |
|---|---|---|---|---|
| src/domain (engine, analysis, conventions, expiry, dashboard, **OCR field extractor**) | 102 | 102 | 0 | 0 |
| src/data (migrations, constraints, repositories) | 22 | 22 | 0 | 0 |
| src/services (vault, encryption, base64, **scan flow, draft mapping, save with evidence and rollback**) | 37 | 37 | 0 | 0 |
| **Total** | **161** | **161** | **0** | **0** |

`tsc --noEmit` clean; Android JS bundle built; `expo config` resolves the scanner plugin. OCR and scanner were tested with fakes and synthetic text only. Not run: the native scanner and ML Kit on a real device (needs a development build), UI tests.

## Run 2026-12-10 (Phase 4, branch develop)
| Suite | Total | Passed | Failed | Skipped |
|---|---|---|---|---|
| src/domain (engine, analysis, conventions, eligibility-date estimate, time-zone check, expiry, dashboard) | 80 | 80 | 0 | 0 |
| src/data (migrations, constraints, repositories incl. contract edit and validation) | 22 | 22 | 0 | 0 |
| src/services (vault, encryption, base64) | 26 | 26 | 0 | 0 |
| **Total** | **128** | **128** | **0** | **0** |

`tsc --noEmit` clean; Android JS bundle built. Not run: device or UI tests.

## Run 2026-12-10 (Phase 3, branch develop)
| Suite | Total | Passed | Failed | Skipped |
|---|---|---|---|---|
| src/domain | 66 | 66 | 0 | 0 |
| src/data | 21 | 21 | 0 | 0 |
| src/services (vault: validation, search, renewals, audit, encryption, tamper, wrong key, duplicates, delete; base64) | 26 | 26 | 0 | 0 |
| **Total** | **113** | **113** | **0** | **0** |

`tsc --noEmit` clean; Android JS bundle built. Encryption tests use Node's AES-256-GCM in the same byte layout as expo-crypto. The on-device expo-crypto and SecureStore path has **not** been executed.

## Run 2026-12-10 (Phase 2, branch develop)
| Suite | Total | Passed | Failed | Skipped |
|---|---|---|---|---|
| src/domain/seatime | 52 | 52 | 0 | 0 |
| src/domain (expiry, dashboard) | 14 | 14 | 0 | 0 |
| src/data (migrations v1 to v2, constraints, repositories, sample data, mappers) | 20 | 20 | 0 | 0 |
| **Total** | **86** | **86** | **0** | **0** |

Other checks: `tsc --noEmit` clean; Android JS bundle built. Not run: lint (network), any device or simulator run, UI tests, accessibility audit.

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
