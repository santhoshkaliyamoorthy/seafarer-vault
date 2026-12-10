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
| `@react-native-ml-kit/text-recognition` (Google ML Kit, on-device) | ML Kit may send diagnostic/usage data to Google; **check before declaring** | MIT wrapper; ML Kit terms | Phase 5: confirm and record in the Data safety form |
| Document scanner plugin (VisionKit / ML Kit Document Scanner) | Same as above for Android | MIT (to confirm) | Android scanner uses Google Play services |
| `react-native-purchases` (RevenueCat) | App user ID, purchases, device/OS info | MIT | Processor; a DPA is needed |
| pdf-lib | None | MIT | |

## Data subject rights (in-app)
Export of all data, complete local deletion (DB, files, keys, notifications), and correction through editing. There is no server copy, apart from RevenueCat purchase records.
