# Architecture

Status: Phase 1 draft, 10 Dec 2026. Decisions marked **(needs approval)** are waiting on management.

## 1. Principles
1. **Offline first.** Documents, sea time, certificate tracking, renewal planning and joining packs work with no network. No cloud backend is mandatory.
2. **The device holds the data.** Nothing leaves the phone unless the user starts a share or export, or the subscription check runs (see §7).
3. **Rules are data.** Every regulatory value lives in a versioned rule pack, with its source attached. If a rule is unverified, the result is "Verification required", never "Eligible".
4. **Pure domain core.** Calculation code has no React, SQLite or native imports, so it is fully unit-testable.
5. **Minimal, licensed dependencies.** Prefer first-party Expo modules. Every third-party package is recorded in `DATA_PRIVACY_REGISTER.md` and `COST_REGISTER.md`.

## 2. Platform
| Concern | Choice | Notes |
|---|---|---|
| Runtime | Expo SDK 58 (latest stable on 10 Dec 2026), React Native 0.88, React 19.3 | `npm view expo dist-tags` shows latest = 58.1.2 |
| Language | TypeScript, strict | `tsc --noEmit` must be clean |
| Navigation | Expo Router (file-based) | |
| Build | Development builds via EAS (`expo-dev-client`) | Expo Go cannot run SQLCipher, ML Kit or billing |
| Tests | Jest (`jest-expo`), with node:sqlite for real SQL in tests | E2E: Maestro (planned, Phase 10) |

## 3. Layers
```
app/                      Screens (Expo Router). Thin: read hooks, call services.
src/domain/               Pure TypeScript. No I/O.
  seatime/                Period normalisation, counting conventions, breakdowns
  rules/                  Rule-pack types, evaluator, Indian DGS + STCW packs
  renewal/                Backward planning from expiry dates
  readiness/              Joining readiness checks
  career/                 Pathways, simulation of future contracts
src/data/                 SQLite: migrations, repositories, row<->domain mappers
src/security/             Key management, attachment encryption, app lock, privacy screen
src/services/             Native adapters, each behind an interface so tests can fake it:
  notifications, ocr, scanner, pdf, files, share, billing, backup
src/ui/                   Design system (tokens, components)
```
The current prototype maps to this as follows: `src/engine` moves to `src/domain/seatime` and `src/domain/rules`, and `src/db` moves to `src/data`. The move happens in Phase 2/4, with tests kept green.

## 4. Storage and encryption
- **Database:** expo-sqlite with **SQLCipher** (`useSQLCipher: true` in the config plugin). The key is a 256-bit random value made at first launch and kept in **expo-secure-store** (iOS Keychain, Android Keystore-backed), with `requireAuthentication: false`, so the app can still schedule notifications when locked. The app lock is a separate gate (§5). At startup we run `PRAGMA cipher_version` and refuse to store documents if SQLCipher is missing. The docs warn that `PRAGMA key` silently does nothing without SQLCipher.
- **Attachments** (images and PDFs): each file is encrypted with **AES-256-GCM via expo-crypto** (`aesEncryptAsync`), using a per-file random nonce. A per-install file key sits in SecureStore. Files are stored under `documentDirectory/vault/<uuid>.bin`. Plaintext exists only in the cache directory during viewing or sharing, and is wiped on app background and at launch.
- No custom cryptography. Only platform and Expo primitives are used.
- **Backup:** an encrypted archive (AES-GCM) holding a DB export plus the attachments. The key is derived from a user backup passphrase. Expo has no first-party KDF, so the KDF choice is still open: PBKDF2 via `react-native-quick-crypto`, flagged for review. Losing the passphrase means losing the backup, and the UI says so.

## 5. App lock and privacy
- expo-local-authentication (Face ID, Touch ID, Android BiometricPrompt), with an optional app PIN. The PIN is hashed by SecureStore-held salt + platform hash, and the scheme is to be reviewed.
- The app auto-locks after a configurable time in the background (default 1 minute).
- expo-screen-capture: `enableAppSwitcherProtectionAsync` on iOS, and FLAG_SECURE on Android for vault screens.

## 6. Native capability adapters
| Capability | Package | Platforms | Licence |
|---|---|---|---|
| Document scan (crop, perspective, multi-page) | `react-native-document-scanner-plugin` (VisionKit on iOS, ML Kit Document Scanner on Android). To evaluate in Phase 5. | iOS, Android | MIT (to confirm) |
| OCR | `@react-native-ml-kit/text-recognition` 2.0.0, on-device | iOS, Android | MIT |
| Image edit/compress | expo-image-manipulator | both | MIT |
| PDF create | expo-print (HTML to PDF) | both | MIT |
| PDF merge/compose | pdf-lib 1.17.1 (pure JS) | both | MIT |
| Files / share / pick | expo-file-system, expo-sharing, expo-document-picker, expo-image-picker | both | MIT |
| Notifications | expo-notifications (local only, no push token) | both | MIT |
| Calendar export | `.ics` file generation (no permission needed) | both | in-house |
| Billing | `react-native-purchases` (RevenueCat), approved 10 Dec 2026 | both | MIT SDK + hosted service, see COST_REGISTER |

OCR text is treated as untrusted data. It is parsed only by deterministic field extractors (regex plus date validation), is never executed or used as instructions, and is never written to the database without user confirmation.

## 7. Network use (complete list)
1. RevenueCat: an anonymous app user ID plus store purchase receipts and entitlement status. No documents, names, or CDC/CoC data are sent. The app is not identified to RevenueCat by email.
2. Links the user opens (DGS website, store subscription management).
Nothing else. No analytics or crash SDK is planned for v1. If one is added, it needs approval and an update to the privacy register.

## 8. Rules engine
- A **rule pack** is a versioned TypeScript/JSON module with this metadata: `authority`, `jurisdiction`, `sourceUrl`, `reference`, `effectiveFrom`, `lastVerified`, `version`, `status` (VERIFIED | UNVERIFIED | SUPERSEDED).
- The **evaluator** returns `ELIGIBLE`, `NOT_YET`, or `VERIFICATION_REQUIRED`. It returns `VERIFICATION_REQUIRED` if any rule it relies on is UNVERIFIED, even when the arithmetic passes.
- The **counting convention** belongs to the administration: month definition (calendar+30 or flat 30) and inclusive dates. Calendar days are always shown separately.
- Each assessment is stored with the rule-pack version (`eligibility_assessments`), so results stay auditable after rules change.

## 9. Key decisions (ADR log)
| # | Decision | Status |
|---|---|---|
| ADR-1 | Keep Expo managed workflow with dev builds (CNG). No hand-edited ios/android folders. | Accepted |
| ADR-2 | SQLCipher for the DB, plus expo-crypto AES-GCM for files | Accepted (brief requires encryption, and these are supported first-party paths) |
| ADR-3 | Replace the prototype's 4-table schema with the normalised schema in DATABASE_SCHEMA.md, via migration v2. Prototype data is demo only, so no user data is migrated. | Accepted (brief §16) |
| ADR-4 | Billing via RevenueCat (managed receipt validation, anonymous app user IDs, offline grace period from cached entitlement) | Approved by product owner 10 Dec 2026 |
| ADR-5 | Docs live in `/docs`, README at the root | Accepted |
