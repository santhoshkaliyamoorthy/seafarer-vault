# SeafarerVault

By CLAXEAIQ PRIVATE LIMITED. Status: in development (see `docs/PROJECT_STATUS.md`). Eligibility results are advisory only and must be confirmed by the issuing administration. The app is not approved by or affiliated with DG Shipping or IMO.

Offline-first Expo (SDK 58) app for Indian seafarers: a document vault, a sea-service log, and CoC / DCE eligibility based on the MS (STCW for Seafarers) Rules 2014 and DGS Circular 43 of 2025.

## Run it
```
npm install
npx expo start          # press i (iOS simulator) or a (Android), or scan with Expo Go
npm test                # 73 Jest tests
npm run typecheck
```
The app runs in Expo Go because it only uses modules bundled with Expo (expo-sqlite). OCR and PDF merging will need a development build later.

## Layout
```
app/                      Expo Router screens
  _layout.tsx             SQLiteProvider: runs migrations, then seeds demo data on first launch
  (tabs)/index.tsx        Dashboard: Master (FG) progress, expiry alerts, joining packs
  (tabs)/vault.tsx        Documents grouped by category, with expiry badges
  (tabs)/sea-time.tsx     Totals (calendar vs flat 30-day), eligibility cards, contract list
  (tabs)/settings.tsx     Month-counting method, rule set info, reset demo data
src/engine/               Pure TypeScript, with no React or SQLite imports
  rules.config.ts         Every rule value, with its source and audit status
  seaTimeEngine.ts        calculateStcwDuration plus the Chief Mate FG, Master FG and tanker DCE checks
src/db/
  schema.ts               4 tables, migrations tracked by PRAGMA user_version
  seed.ts                 Fictional demo seafarer, 9 contracts and 12 documents
  mappers.ts              Converts SQLite rows to engine types
  useAppData.ts           Hook that loads all tables and reloads when a screen gains focus
src/lib/expiry.ts         Expiry status thresholds (30 / 90 / 180 days)
src/ui/components.tsx     Card, ProgressBar, Badge, EligibilityCard, Segmented
docs/                     ARCHITECTURE, DEVELOPMENT_PLAN, PROJECT_STATUS, DATABASE_SCHEMA, SECURITY_ARCHITECTURE,
                          REGULATORY_RULES_REGISTER, DATA_PRIVACY_REGISTER, TEST_REPORT, KNOWN_LIMITATIONS,
                          DEPLOYMENT_ANDROID, DEPLOYMENT_IOS, RELEASE_CHECKLIST, CHANGELOG, COST_REGISTER, RULES_AUDIT
```

## Changing a rule
Edit `src/engine/rules.config.ts` only. When the draft MS (STCW) Rules 2026 are notified, update the values and the `version` field, then run `npm test`.

## Schema changes
Append a new SQL string to `MIGRATIONS` in `src/db/schema.ts`. Never edit a migration that has already shipped.
