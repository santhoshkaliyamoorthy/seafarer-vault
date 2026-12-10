# iOS deployment

Status: not started (Phase 11). Blocked on the Apple Developer Program (organisation account, CLAXEAIQ PRIVATE LIMITED).

| Item | Value / plan | Status |
|---|---|---|
| Bundle ID | `com.claxeaiq.seafarervault`. Register in the developer account. | To verify |
| Build | `eas build -p ios --profile production`, then `eas submit` to TestFlight | Not started |
| Privacy manifest | `PrivacyInfo.xcprivacy` via `expo.ios.privacyManifests`; declare required-reason APIs (UserDefaults, file timestamps, disk space, system boot time) used by RN/Expo and SDKs | Not started |
| Export compliance | The app uses encryption (SQLCipher, AES-GCM) for data protection. Answer the export-compliance questions accordingly (likely exempt as standard encryption, to confirm). Set `ITSAppUsesNonExemptEncryption` once confirmed. | To verify |
| App Privacy labels | From DATA_PRIVACY_REGISTER.md | Draft |
| Face ID | `NSFaceIDUsageDescription` via the expo-local-authentication plugin | Not started |
| Camera / photos | Usage descriptions via plugins | Not started |
| Subscriptions | Subscription group "SeafarerVault Pro": monthly and yearly | Not started |
| Review notes | No login required; steps to reach the paywall; disclaimer that it is not affiliated with DG Shipping | Not started |

Production submission needs explicit approval from management.
