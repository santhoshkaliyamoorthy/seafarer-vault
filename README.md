# SeafarerVault

By CLAXEAIQ PRIVATE LIMITED. Status: v1 feature-complete in code, not yet released (see `docs/PROJECT_STATUS.md` and `docs/RELEASE_READINESS_AUDIT.md`). Eligibility results are advisory only and must be confirmed by the issuing administration. The app is not approved by or affiliated with DG Shipping or IMO.

Offline-first Expo (SDK 58) app for seafarers: an encrypted document vault, a sea-service log with STCW month counting, career eligibility checks from a versioned rule register, CDC scanning with on-device OCR, renewal planning, joining packs, and encrypted backup.

## Run it
```
npm install
npx expo start             # Expo Go runs most screens; scanning, SQLCipher, biometrics and RevenueCat need a dev build
eas build --profile development --platform android   # or ios; needs an Expo account
npm test                   # Jest: unit, integration (real SQLite, AES-GCM, scrypt), performance budgets, static a11y
npm run typecheck
npm run lint
```
Optional: copy `.env.example` to `.env` and add RevenueCat public keys to switch subscriptions on. Without keys nothing is gated and no paywall appears.

## Layout
```
app/                         Expo Router screens (tabs: Home, Vault, Sea-Time, Career, Settings; plus document/, service/,
                             planner, pack, security, paywall, onboarding)
src/domain/                  Pure TypeScript, no React or native imports
  seatime/                   STCW duration engine, analysis, conventions, Chief Mate / Master / tanker DCE checks
  rules/                     Rule packs with metadata (packs/inDgs2014.ts), evaluator, next-pathway selection
  ocr/                       CDC field extractor (never guesses) and draft mapping
  planning/                  Renewal planner, joining readiness, reminder schedule, .ics export
  pack/                      Joining-pack PDF builder (pdf-lib)
  subscription/              Entitlement rules (documents always free)
src/data/                    SQLite schema + migrations, repositories, mappers, useAppData
src/security/                Ports, AES-GCM file cipher, SQLCipher key handling, app lock
src/services/                Attachments, OCR/scan flow, backup/restore, notifications, pack assembly, RevenueCat
src/ui/                      Design system and shared forms
legal/                       DRAFT privacy policy and terms (HTML), for legal review
marketing/                   DRAFT store listing kit
.maestro/                    End-to-end flows (need a device build)
docs/                        Architecture, plan, status, schema, security, rules and privacy registers, test report,
                             limitations, deployment guides, release checklist and audit, changelog, cost register
```

## Changing a rule
Add or update the rule in `src/domain/rules/packs/` and in `docs/REGULATORY_RULES_REGISTER.md` with its source and verification date, and bump the pack `version` so past assessments stay reproducible. A rule that can't be verified must be `UNVERIFIED`; the app then shows "Verification required".

## Schema changes
Append a new SQL string to `MIGRATIONS` in `src/data/schema.ts`. Never edit a migration that has already shipped.

## Release status
See [docs/PROJECT_STATUS.md](docs/PROJECT_STATUS.md) and [docs/RELEASE_READINESS_AUDIT.md](docs/RELEASE_READINESS_AUDIT.md). Legal drafts are in `legal/` and the store kit in `marketing/`. All are drafts until reviewed.
