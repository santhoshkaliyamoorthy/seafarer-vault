# Changelog

## [Unreleased], develop branch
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
