# Changelog

## [Unreleased], develop branch
### Phase 12 (10 Dec 2026)
- Legal drafts in HTML, clearly marked DRAFT: privacy policy (on-device data, ML Kit and RevenueCat disclosures, user rights, DPDP Act 2023 / Rules 2025 notes for counsel) and terms of use (not affiliated with DG Shipping or IMO, advisory results, subscriptions, data responsibility).
- Store listing kit with length-checked Play and App Store copy, screenshot plan and a launch note. No regulator names in keywords.
- Production readiness audit: not ready for production. Code is complete for v1; device testing, accounts, owner decisions and legal review remain.

### Phase 11 preparation (10 Dec 2026)
- `eas.json` with development, preview and production profiles; production submits to the Play internal track as a draft. Remote version source with auto-increment.
- expo-dev-client added for device testing.
- iOS privacy manifest (required-reason APIs, no tracking). Android audio and location permissions blocked.
- Deployment guides rewritten with current store requirements (Play target API 36; Xcode 26 / iOS 26 SDK) and step-by-step commands. No builds or submissions made: accounts are not set up.

### Phase 10 (10 Dec 2026)
- ESLint (eslint-config-expo) set up and clean; `npm run lint`. Fixed: state set inside an effect on the joining-pack screen, unescaped apostrophes, an unused import, and a namespace import the linter could not resolve.
- Performance tests with budgets on synthetic data larger than a real career (300 contracts, 1000–2000 documents, 40-document pack).
- Static accessibility tests: every pressable has a role, every text field a label, every image a label.
- The whole suite was run under UTC, Pacific/Kiritimati (UTC+14), America/Los_Angeles and Asia/Kolkata.
- Maestro end-to-end flows (onboarding, add document, add contract, backup passphrase) in `.maestro/`; text fields now carry a testID equal to their label.

### Phase 9 (10 Dec 2026)
- Database encryption with SQLCipher (expo-sqlite `useSQLCipher`). The 256-bit key is random and kept in the Keychain/Keystore; `PRAGMA cipher_version` is checked and shown in Security. A database from an earlier unencrypted build is converted with `sqlcipher_export` on first launch.
- App lock: PIN (4–8 digits, weak PINs refused, scrypt hash in secure storage, back-off after 5 wrong tries) plus Face ID / fingerprint; locks at launch and after 0, 1 or 5 minutes in the background.
- Privacy screen (on by default): blocks screenshots on Android and blurs the app switcher on iOS.
- Encrypted backup and restore: one `.svbackup` file, passphrase of 10+ characters, scrypt (N=2^15) and AES-256-GCM. Restore checks the whole file before changing anything, accepts only known tables and columns, and re-encrypts files under the phone's key.
- Subscriptions with RevenueCat: Pro gates scanning, the joining pack and the renewal planner (approved by the product owner, 10 Dec 2026). Documents, sea time, reminders, backup, sharing and career checks stay free. Builds without RevenueCat keys gate nothing and show no paywall.
- "Delete all data" also removes the PIN and scheduled reminders.

### Phase 8 (10 Dec 2026)
- Joining pack (from Home and the planner): pick and reorder documents, starting from your joining list. Builds one PDF on the phone with a cover, an index (document, number or "Hidden", valid until, first page), each document's front, back, pages and PDFs, a page footer, and an optional diagonal watermark.
- Images are resized and compressed (Email: 1600 px, or High quality: 2400 px); HEIC is converted to JPEG. Large files get a warning.
- Protected or broken PDFs are skipped with a warning. Non-Latin text is replaced in the generated pages (standard PDF fonts).
- Sharing asks for confirmation, and the plaintext PDF and image copies are deleted afterwards (and the cache is wiped when the app goes to the background).

### Phase 7 (10 Dec 2026)
- Renewals and joining screen (from Home and Settings): joining date and contract length, readiness checklist valid to the end of the contract, and a renewal plan with start-by dates, critical path and "start now" flags.
- Lead times and the buffer are planning assumptions, shown as such and stored as settings. Lifetime and no-expiry documents never get a renewal task.
- Calendar export: an .ics file with a "start renewal" and a "due" all-day event per task, shared through the system sheet and deleted afterwards.
- Expiry reminders: off by default; turning them on asks for permission. Scheduled locally at 9 am on each reminder day (180, 120, 90, 60, 30, 15, 7, 1, 0 days). Text never includes certificate numbers. Re-synced whenever Home is shown; cleared by "Delete all data".

### Phase 6 (10 Dec 2026)
- Rule packs: each rule carries authority, jurisdiction, reference, source URL, effective date, last-verified date, version and status. Packs are stored by version in `rule_versions` / `qualification_rules`, and assessments record the rule version used (no personal details).
- Pathways for every department: Deck Cadet to Second Mate, Chief Mate, Master, MEO Class IV, II and I, ETO, and deck and engine watch ratings. Able Seafarer Deck/Engine are unverified and give no verdict.
- Outcomes: "Sea service met" (with the conditions to confirm with the MMD), "Not yet", or "Verification required". Any unverified rule or route, and any route the app cannot measure (workshop training), gives no verdict.
- Engine rules count only ships with a known main-engine power of at least 750 kW, and only service after the required CoC.
- Vault documents now have a Type (CoC grade, rating certificate, tanker endorsement, course), which the career checks read.
- Career tab shows the next certificate for your department, with an official-source link.

### Phase 5 (10 Dec 2026)
- Scan CDC pages (up to 4 per contract) with the platform document scanner, read on the phone with Google ML Kit text recognition. Nothing is uploaded.
- Field extractor for vessel name, IMO (check digit enforced), rank, sign-on, sign-off, GT and kW. Every value carries a confidence and the line it came from. Ambiguous, impossible or two-digit-year values are left blank, never guessed. Horsepower is never converted to kW. Scanned text is treated as data only.
- Review screen: each field shows what the scan read; the user saves only after checking ("I have checked these details. Save"). Records are stored with source OCR.
- Scanned pages are kept as encrypted evidence, on the linked CDC or on a new "Sea-service scan" document (no expiry invented), and linked to the contract. Duplicate contracts are refused before any file is written; pages scanned before are flagged; failures roll back the contract, document and files.
- Sea-time tab: "Add by hand" and "Scan CDC" buttons.

### Phase 4 (10 Dec 2026)
- Contract form with every field from brief §6 (vessel, IMO, flag, type, GT, DWT, kW, propulsion, trading area, rank, department, dates, company, watchkeeping, TRB, DGS verified, CDC link, tanker cargo and operations). Blank sign-off means on board.
- Counting conventions per administration (India DGS and STCW verified; anything else is flagged unverified). Inclusive and exclusive end dates are supported.
- Analysis: Y/M/D total, calendar days, verified/unverified, by rank, by vessel type, and a per-contract breakdown (whole months + leftover days).
- Issues: duplicates, overlaps, future sign-on, sign-off before sign-on, ongoing contracts, and expected sign-off passed.
- Estimated eligibility date (binary search over the projected service), plus a next-contract simulator on the Career tab.

### Phase 3 (10 Dec 2026)
- Vault: add, edit, search (name/number/authority/notes), filters (expiring, expired, no expiry, archived), archive and restore, permanent delete.
- Validity kinds: expires, no expiry, lifetime. Separate revalidation and refresher due dates. Expiry dates are never filled in automatically.
- Renewal history (`certificate_renewals`).
- Attachments: front/back photos (camera or photos), PDFs; encrypted with AES-256-GCM (expo-crypto) under a key in expo-secure-store (`WHEN_UNLOCKED_THIS_DEVICE_ONLY`); SHA-256 duplicate detection; 25 MB limit; no orphan files on failure.
- Previews are decrypted in memory (data URI), so no plaintext image files. Shares write a temp file that is deleted afterwards and wiped at launch and on background.
- "Delete all data" also deletes the encrypted files and destroys the key.
- Audit events store event names and IDs only.

### Phase 2 (10 Dec 2026)
- Schema v2: 23 normalised tables with foreign keys, CHECK constraints and indexes; 27 system document categories; v1 to v2 upgrade path.
- Repositories for profile, settings, documents and sea service (vessel de-duplication by IMO number, duplicate-contract guard, transactional writes).
- Ongoing contracts (no sign-off) are counted up to today.
- Design tokens (navy, ocean, teal, amber, red) for light and dark modes; 48 pt touch targets; font scaling capped at 2x; screen-reader labels.
- 5 tabs (Home, Vault, Sea-Time, Career, Settings) and skippable 4-step onboarding with no account.
- Career tab shows "Verification required" for pathways whose rules are not verified.
- Settings: month-counting method, edit profile, delete all data (with confirmation); synthetic sample data in development builds only.
- App identifiers set to com.claxeaiq.seafarervault (availability still to be checked in the stores).
- Code moved: src/engine to src/domain/seatime, src/db to src/data.

### Phase 1 (10 Dec 2026)
- Audited the prototype (see PROJECT_STATUS.md).
- Added the architecture, plan, schema, security, privacy, rules, cost, test, deployment and release documents.
- ADR-4: RevenueCat approved for billing.
- Created branch `backup/phase0-prototype` (untouched prototype) and `develop`.

## 0.1.0, prototype (4 Dec 2026)
- Sea-time engine: calendar + flat-30 counting, Chief Mate FG, Master FG, tanker DCE and revalidation.
- 4-table SQLite schema with demo seed; 4 tabs.
- 73 Jest tests.
