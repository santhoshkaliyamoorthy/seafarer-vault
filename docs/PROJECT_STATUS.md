# Project status

Updated: 10 Dec 2026 (end of Phase 12). Readiness verdict: see RELEASE_READINESS_AUDIT.md. Status scale: Not started · In progress · Implemented · Tested · Verified · Blocked · Ready for release. "Tested" means automated tests ran and passed here. Device testing is tracked separately.

## Audit of the existing prototype (v0.1.0, commit 74aa472)
| Area | What exists | Reuse? |
|---|---|---|
| Sea-time engine (`src/engine/seaTimeEngine.ts`) | Calendar + flat-30 counting, overlap merge, leap years, month ends; Chief Mate FG, Master FG (pro-rata C/O reduction), tanker DCE and revalidation; 52 tests | **Yes**: becomes the core of Phase 4/6. Needs ongoing contracts, duplicates, administration conventions and rule metadata. |
| Rules config (`rules.config.ts`) | Values with source comments | **Yes**: converted to rule packs with full metadata (Phase 6) |
| DB (`src/db`) | 4 tables, user_version migrations, seed, mappers, node:sqlite test harness | Migration runner and test harness: **yes**. Tables are replaced by schema v2 (ADR-3). |
| Expiry (`src/lib/expiry.ts`) | Status thresholds | **Yes**. Extended with validity kinds (lifetime, no expiry). |
| UI | Expo tabs template, 4 tabs, simple components | Replaced by the design system and 5 tabs (Phase 2) |
| Dependencies | Expo SDK 58.1 (latest stable), RN 0.88, expo-sqlite, jest-expo | Up to date. No unused third-party packages. |
| Git | `main` (prototype), `backup/phase0-prototype`, `develop` (active) | |

## Feature status
| # | Feature | Phase | Status |
|---|---|---|---|
| 1 | Project docs (15) | 1 | Implemented |
| 2 | Design system, light/dark, 5-tab nav | 2 | Implemented (no device run yet) |
| 3 | Onboarding (skippable) | 2 | Implemented (no device run yet); profile save tested |
| 4 | Normalised DB schema v2 (23 tables, FK, checks, indexes) | 2 | Tested (real SQLite in Jest, incl. v1 to v2 upgrade) |
| 5 | Dashboard (totals, verified/unverified, expiring, overdue, medical, active contract) | 2/7 | Implemented; summary logic tested. Quick actions show only working features. |
| 6 | Vault: 27 categories, add/edit, front/back images, PDFs, search, filters, archive/restore, renewal history, permanent delete, share with confirmation | 3 | Implemented; repository and service logic tested; screens not yet run on a device |
| 7 | Attachment encryption (AES-256-GCM, key in Keychain/Keystore) | 3 | Implemented; encryption, tamper and wrong-key behaviour tested with Node AES-GCM in the same format. The expo-crypto path still needs a device test. |
| 8 | Sea-time v1 (calendar/flat-30, overlaps, leap years) | 0 | Tested |
| 9 | Sea-time v2: add/edit/delete contracts with all brief §6 fields, vessels by IMO, CDC link, ongoing contracts, duplicate/overlap/future/inverted-date detection, administration counting conventions, per-contract breakdown, by rank and vessel type, verified/unverified, estimated eligibility date, next-contract simulator | 4 | Implemented; analysis and repository logic tested. Evidence attachments per contract not yet in the UI. |
| 10 | Document scanning + OCR with confirmation | 5 | Tested (automated, fakes); device test pending |
| 11 | Rule packs with metadata (authority, jurisdiction, reference, source, effective, last verified, version, status), stored per version with assessments; Verification-required outcome | 6 | Tested |
| 12 | Deck: Chief Mate FG, Master FG | 0/6 | Tested (rules verified) |
| 13 | Tanker DCE + revalidation | 0/6 | Tested (rules verified) |
| 14 | Deck Cadet to 2/M (Rule 20); MEO IV, II, I (Rules 35–37); ETO (Rule 48); NWR and ERWR ratings (Rules 33, 46) | 6 | Tested. Rules read from the official 2014 text on 10 Dec 2026; owner review recommended. MEO IV and ETO always return Verification required (workshop time can't be counted). AB Deck/Engine (Rules 34, 47) stay UNVERIFIED. |
| 15 | Renewal planner (backward scheduling from due dates, editable lead times and buffer, visa→passport dependency, critical path, late flags, tasks during the contract) | 7 | Tested (logic); screen not yet run on a device |
| 16 | Joining readiness (valid through contract end; ready / expires on board / expired / missing; editable list) | 7 | Tested (logic); screen not yet run on a device |
| 17 | Local expiry reminders (expo-notifications, opt-in, no numbers on lock screen, capped at 60) and .ics export (RFC 5545) | 7 | Schedule and .ics tested; notification delivery needs a device test |
| 18 | Joining-pack PDF: choose and order documents (pre-selected from the joining list), cover, index with page numbers, footer, optional watermark, hide numbers on cover/index, size presets with a large-file warning, share after confirmation, temp file deleted | 8 | PDF builder and assembly tested (pdf-lib in Node); image resizing and sharing need a device test |
| 19 | SQLCipher (random raw key in Keychain/Keystore, cipher_version check, one-time conversion of older plaintext DBs), app lock with biometrics + PIN (scrypt hash, back-off), auto-lock, privacy screen | 9 | Implemented; lock rules and key handling tested. SQLCipher, biometrics and the privacy screen need a device test |
| 20 | Encrypted backup (.svbackup: scrypt + AES-256-GCM per section), restore (all-or-nothing, untrusted input), full delete (also clears PIN and reminders) | 9 | Tested (real SQLite, AES-GCM, scrypt); file picking and sharing need a device test |
| 21 | Subscriptions (RevenueCat): entitlement rules, offline grace, paywall with real store prices, restore, manage; inert without keys | 9 | Rules tested. **Blocked** for live use: RevenueCat account and store products (Free/Pro split approved 10 Dec 2026; prices still to set) |
| 22 | E2E, accessibility, performance | 10 | Lint clean (ESLint, eslint-config-expo). Full suite passes in 4 time zones. Performance budgets and static accessibility checks tested. Maestro flows written, **not run** (need a device build). |
| 23 | Play internal test / TestFlight | 11 | Build config ready (`eas.json`, dev client, privacy manifest, blocked permissions; target API 36 and Xcode 26 requirements checked). **Blocked**: Expo, Apple Developer and Play Console accounts; export-compliance answer |
| 24 | Legal drafts (`legal/` privacy policy and terms, HTML), marketing kit (`marketing/STORE_LISTING.md`), production readiness audit | 12 | Implemented as drafts. **Open**: legal review, domain/email verification, grievance officer |

## Blockers
1. ~~GitHub~~ connected; develop is pushed.
2. Apple Developer (organisation) and Google Play Console accounts.
3. Expo account for EAS.
6. Export-compliance answer for Apple (encryption of user data on device).
7. Prices for Pro (feature split approved 10 Dec 2026).
4. Word-for-word confirmation of Rules 34 and 47 (AB Deck/Engine) and the Rule 37 30-month reduction. thc.nic.in is blocked from this workspace.
5. Device or simulator access for native testing (Mac mini).
