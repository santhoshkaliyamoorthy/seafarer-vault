# Development plan

Each phase ends with a git commit, an implementation summary in CHANGELOG.md, and a test run recorded in TEST_REPORT.md. "Blocked" means the work needs a credential, an account, an approval or an official source that is not yet available.

| Phase | Scope | Depends on | Blockers known today |
|---|---|---|---|
| 1 | Audit, architecture, roadmap, required docs | none | none |
| 2 | Design tokens (navy, ocean, teal, amber, red; light and dark), 5-tab navigation (Home, Vault, Sea-Time, Career, Settings), onboarding (all fields skippable), normalised schema v2, repositories | 1 | none |
| 3 | Document vault: 27 categories, CRUD, front/back images, PDFs, search, filter, archive, renewal history, secure delete, AES-GCM attachment encryption | 2 | Device testing needs a dev build |
| 4 | Sea-time engine v2: vessels, multiple CDCs, ongoing contracts, duplicates, administration conventions, calculation breakdown, estimated eligibility date | 2 | none |
| 5 | Scanning and OCR: document scanner, ML Kit text recognition, field extractors with confidence, confirmation screen, duplicate detection | 3, 4 | Dev build; accuracy testing needs synthetic CDC images |
| 6 | Rule packs with full metadata; pathways for deck (Cadet to 2/M, 2/M to C/M, C/M to Master), engine (Cadet to MEO IV, IV to II, II to I), ETO and ratings; "Verification required" handling | 4 | **Engine, ETO and rating rules must each be verified against MS (STCW) Rules 2014 or DGS sources before they can return a definitive result** |
| 7 | Renewal planner (backward scheduling, critical path, buffers), joining readiness, calendar, local notifications, .ics export | 3, 6 | none |
| 8 | Joining-pack PDF: selection, ordering, image to PDF, compression targets, cover, index, watermark, redaction, share with confirmation | 3 | none |
| 9 | Security (SQLCipher, biometrics, PIN, auto-lock, privacy screen), encrypted backup and restore, export, full delete, subscriptions and paywall | 3 | RevenueCat account (free tier; signing up needs approval); store products need developer accounts |
| 10 | Test hardening: migrations, time zones, low storage, permissions, accessibility; Maestro E2E; performance | all | Real devices or simulators (Mac mini) |
| 11 | EAS config, Play internal testing, TestFlight | 10 | **Expo/EAS account, Apple Developer (CLAXEAIQ org), Google Play Console, signing keys** |
| 12 | Legal drafts (HTML), marketing kit, production readiness audit | 11 | **Legal review; verifying the claxeaiq.com domain and support email** |

## Order of work in this environment
The cloud workspace can run Jest, the type check and JS bundling, but has no iOS or Android simulator. Native features (SQLCipher, ML Kit, biometrics, billing, notifications) are built behind adapters with fakes for tests. They are marked **Implemented** until someone runs them on a device. Only then do they become **Tested**.
