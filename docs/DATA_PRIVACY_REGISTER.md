# Data privacy register

Draft for review under India's DPDP Act 2023 and Rules 2025, the GDPR (for EU users), Apple App Privacy and the Google Play Data safety form. **No compliance is claimed** until legal review is done.

## Personal data processed
| Data | Purpose | Stored where | Leaves device? | Retention |
|---|---|---|---|---|
| Name, nationality, rank, department, administration | Profile, eligibility | Encrypted DB | No | Until the user deletes it |
| CoC, CDC, INDoS numbers | Vault, readiness | Encrypted DB | Only in exports or shares the user starts | Until deleted |
| Document images and PDFs (passport, medical, etc.) | Vault, joining packs | Encrypted files | Only in shares or exports the user starts and confirms | Until deleted |
| Medical certificate dates | Reminders | Encrypted DB | No | Until deleted |
| Sea-service records | Calculations | Encrypted DB | No | Until deleted |
| OCR text | Field extraction | In memory only; not stored | No (on-device ML Kit) | Discarded after confirmation |
| Anonymous app user ID, purchase receipts | Subscription | RevenueCat, Apple, Google | **Yes, to RevenueCat** (processor) | Per RevenueCat policy |
| Notification schedule | Reminders | OS scheduler | No | Until cancelled |

## Third-party SDKs
| SDK | Data it may collect | Licence | Notes |
|---|---|---|---|
| Expo modules (sqlite, secure-store, crypto, notifications, file-system, print, sharing, local-authentication, screen-capture, image-manipulator, document-picker, image-picker) | None sent off the device | MIT | |
| `@react-native-ml-kit/text-recognition` 2.0.0 (Google ML Kit, on-device) | Images and recognised text stay on the device. Per Google's [ML Kit data disclosure](https://developers.google.com/ml-kit/android-data-disclosure) (checked 10 Dec 2026), ML Kit sends Google diagnostics over HTTPS: device model, OS, package name and app version, a per-installation ID, latency, image format/size, error codes. Not shared with third parties. | MIT wrapper; ML Kit terms | Approved by the product owner on 10 Dec 2026. Declare as app info and performance / diagnostics in the Play Data safety form and the App Store privacy label. |
| `react-native-document-scanner-plugin` 2.0.4 (VisionKit on iOS, ML Kit Document Scanner on Android) | Images stay on the device; Android scanner runs in Google Play services with the same ML Kit diagnostics | MIT (checked on npm) | Scanned images are deleted from the app cache after review |
| expo-notifications (local only) | None. No push token is requested; reminders are scheduled on the device. Text contains document names and dates, never numbers. | MIT | Android adds POST_NOTIFICATIONS and RECEIVE_BOOT_COMPLETED |
| `react-native-purchases` (RevenueCat) | App user ID, purchases, device/OS info | MIT | Processor; a DPA is needed |
| pdf-lib 1.17 | None (runs on the device) | MIT | Joining-pack PDF |
| expo-image-manipulator | None | MIT | Resizes images for the joining pack |

## Data subject rights (in-app)
Export of all data, complete local deletion (DB, files, keys, notifications), and correction through editing. There is no server copy, apart from RevenueCat purchase records.
