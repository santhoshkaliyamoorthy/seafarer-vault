# Android deployment

Status: build configuration ready (Phase 11). **Blocked** on a Google Play Console account (CLAXEAIQ PRIVATE LIMITED) and an Expo account for EAS. Nothing is submitted without explicit approval.

| Item | Value / plan | Status |
|---|---|---|
| Package | `com.claxeaiq.seafarervault`. Check it is free in Play Console before the first upload; it can never change. | To verify |
| Target SDK | React Native 0.88 targets API 36. Play requires API 36 for new apps and updates from 31 Aug 2026 ([policy](https://developer.android.com/google/play/requirements/target-sdk), checked 10 Dec 2026). | Meets requirement |
| Build profiles | `eas.json`: `development` (dev client, internal), `preview` (APK, internal), `production` (AAB, auto-incremented versionCode, remote version source) | Ready |
| Signing | Let EAS generate and hold the upload key; enable Play App Signing. Never commit keystores. | Blocked (account) |
| Permissions | Camera, notifications, biometrics, boot (reminders). Audio and location are explicitly blocked in `app.json`. | Ready |
| Data safety | From DATA_PRIVACY_REGISTER.md: ML Kit diagnostics (app info and performance), RevenueCat purchase history and app user ID. No data shared with third parties for advertising. | Draft, owner to confirm |
| Content rating | IARC questionnaire (utility; no user-generated content shared with others) | Not started |
| App access | No login. Explain that the paywall appears only in builds with RevenueCat keys. | Draft |
| Subscriptions | Product IDs to create once the Free/Pro split and prices are approved | Blocked (decision) |
| Tracks | Internal testing first. New personal developer accounts must run a closed test with testers before production; an organisation account should be used for CLAXEAIQ (confirm current rules in Play Console). | Not started |
| Store assets | Icon 512, feature graphic 1024×500, phone and tablet screenshots (synthetic data only) | Phase 12 |

## Steps once accounts exist
1. `npm i -g eas-cli` (28.x checked 10 Dec 2026), `eas login`, `eas init` (adds `owner` and `projectId` to app.json).
2. Put RevenueCat public keys in EAS environment variables (`EXPO_PUBLIC_REVENUECAT_ANDROID_KEY`) if subscriptions are on. Never in git.
3. `eas build -p android --profile development` and install on a test phone; run the device checks in RELEASE_CHECKLIST.md and the Maestro flows.
4. `eas build -p android --profile production`.
5. With approval: `eas submit -p android --profile production` (uploads to the **internal** track as a draft; see `eas.json`).

Production release needs explicit approval from management.
