# Production readiness audit

Audit date: 10 Dec 2026, branch `develop` at the end of Phase 12. Each acceptance item from RELEASE_CHECKLIST.md is listed with the evidence that exists today. **Verdict: not ready for production.** The app code is complete for v1. What remains is device testing, accounts, owner decisions and legal review.

| # | Criterion | Evidence today | Status |
|---|---|---|---|
| 1 | Works offline | Nothing in the app needs a network except RevenueCat, and that is optional (ARCHITECTURE §7). No airplane-mode device run yet. | Needs device run |
| 2 | Sea time accurate and auditable | 53 engine tests plus analysis tests; per-contract breakdown on screen; suite passes in 4 time zones | Tested (automated) |
| 3 | Rules registered; unverified rules give no verdict | REGULATORY_RULES_REGISTER.md; tests for UNVERIFIED rules and routes | Tested |
| 4 | Human check of the 10 Dec 2026 rule rows | Not done. The official PDF can't be downloaded from the build workspace. | **Open (owner)** |
| 5 | OCR needs user confirmation | Review screen; nothing is saved until "I have checked these details"; extractor tests | Tested (logic); device run pending |
| 6 | Documents encrypted | AES-256-GCM files (tested); SQLCipher wired with a `cipher_version` check shown in Security. Not run on a device. | Needs device run |
| 7 | Reminders on device | Schedule logic tested; delivery not tested | Needs device run |
| 8 | Joining packs readable at each size | Builder tested in Node; resizing needs a device | Needs device run |
| 9 | Backup and restore across reinstall | Round trip between two simulated devices with different keys tested; file pick and share need a device | Needs device run |
| 10 | Subscriptions in sandbox | Rules tested; no RevenueCat account or store products | **Blocked (account, decision)** |
| 11 | Builds on supported devices | `eas.json` ready; JS bundles build for Android and iOS | **Blocked (Expo, Apple, Google accounts)** |
| 12 | Store declarations match the privacy register | Drafts in DATA_PRIVACY_REGISTER.md, DEPLOYMENT_*.md; export-compliance answer outstanding | **Open (owner)** |
| 13 | No open critical defects | None known. `npm audit --omit=dev`: 3 moderate issues in build tooling only (minimatch through @expo/fingerprint), not in the shipped app; fix waits for an Expo update. | OK, monitor |
| 14 | Legal documents reviewed | `legal/privacy-policy.html` and `legal/terms-of-use.html` are drafts | **Open (counsel)** |
| 15 | Management approval for submission | Not requested yet | Open |

## Security review notes
- No secrets in the repository (checked with a pattern search; `.env` is git-ignored; RevenueCat keys come from EAS environment variables).
- All keys are random and kept in the Keychain or Keystore with `WHEN_UNLOCKED_THIS_DEVICE_ONLY`. "Delete all data" destroys the file key, the PIN and scheduled reminders.
- Untrusted input: OCR text (pattern-matched only), backup files (whole-file check before any change, known tables and columns only, bound parameters), the SQLCipher key pragma (64-char hex only).
- Plaintext copies (shares, packs, scans) live only in the cache, are deleted after use, and the cache is wiped at launch and when the app goes to the background.
- Notification text never includes certificate numbers.

## Before the first TestFlight or internal-track build
1. Create the Expo, Apple Developer (organisation) and Play Console accounts (cost approval: Apple USD 99 per year; Google USD 25 once, per COST_REGISTER.md).
2. Build the development profile and run RELEASE_CHECKLIST items 1, 5–9 and the Maestro flows on the Mac mini simulators and one Android phone.
3. Set Pro prices (the feature split was approved on 10 Dec 2026); then create the RevenueCat project and store products.
4. Answer Apple export compliance; confirm Data safety and privacy labels.
5. Have counsel review the legal drafts; verify claxeaiq.com and admin@claxeaiq.com; appoint a grievance officer.
