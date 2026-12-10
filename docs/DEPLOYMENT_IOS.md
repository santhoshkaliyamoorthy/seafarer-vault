# iOS deployment

Status: build configuration ready (Phase 11). **Blocked** on the Apple Developer Program (organisation account for CLAXEAIQ PRIVATE LIMITED, which needs a D-U-N-S number) and an Expo account. Nothing is submitted without explicit approval.

| Item | Value / plan | Status |
|---|---|---|
| Bundle ID | `com.claxeaiq.seafarervault`. Register in the developer account. | To verify |
| SDK | Uploads must be built with Xcode 26 and the iOS 26 SDK from 28 Apr 2026 ([Apple](https://developer.apple.com/news/upcoming-requirements/?id=04282026a), checked 10 Dec 2026). EAS build images for SDK 58 use Xcode 26. | Meets requirement (confirm image at build time) |
| Build profiles | Same `eas.json` profiles as Android; `production` auto-increments the build number | Ready |
| Privacy manifest | `expo.ios.privacyManifests` declares required-reason APIs: UserDefaults (CA92.1), file timestamps (C617.1, 0A2A.1, 3B52.1), system boot time (35F9.1), disk space (E174.1, 85F4.1). Tracking: none. Re-check against the generated `PrivacyInfo.xcprivacy` after the first build. | Draft |
| Export compliance | The app encrypts the user's own data on the device (SQLCipher, AES-GCM) and uses HTTPS. This usually qualifies for an exemption, but it is a legal declaration: **owner or adviser to confirm** before setting `ITSAppUsesNonExemptEncryption`. Until then App Store Connect asks at each upload. | Owner decision |
| App Privacy labels | From DATA_PRIVACY_REGISTER.md (RevenueCat: purchases and user ID; ML Kit: diagnostics) | Draft |
| Usage descriptions | Camera, photo library, Face ID: set through plugins in `app.json` | Ready |
| Subscriptions | Subscription group "SeafarerVault Pro" once prices are approved | Blocked (decision) |
| Review notes | No login; the app is not affiliated with DG Shipping or IMO; how to reach the paywall | Phase 12 |

## Steps once accounts exist
1. `eas login`, `eas init`.
2. `eas build -p ios --profile development` for the Mac mini simulator or a registered iPhone; run the device checks and Maestro flows.
3. `eas build -p ios --profile production`.
4. With approval: `eas submit -p ios --profile production` (goes to TestFlight; App Store release is a separate approval).

Production release needs explicit approval from management.
