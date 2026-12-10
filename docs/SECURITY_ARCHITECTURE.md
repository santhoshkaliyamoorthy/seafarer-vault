# Security architecture

Status: designed in Phase 1, to be implemented in Phases 3 and 9. Nothing here is a security certification. An independent review is recommended before release.

## Assets
Passports, CDCs, CoCs, medical certificates, visas, the user's identity data (name, INDoS, CDC numbers), sea-service history, and the backup passphrase.

## Threats and controls
| Threat | Control | Phase | Status |
|---|---|---|---|
| Lost or stolen phone, unlocked | App lock: biometrics or app PIN, auto-lock after time in background | 9 | Not started |
| Phone or backup files read offline | SQLCipher DB (AES-256); attachments encrypted with AES-256-GCM (expo-crypto); keys in Keychain/Keystore via expo-secure-store | 3, 9 | Not started |
| Shoulder-surfing in the app switcher | iOS: `enableAppSwitcherProtectionAsync`; Android: FLAG_SECURE on vault screens | 9 | Not started |
| Plaintext left in temp files | Decrypt to cache only when needed; wipe the cache on background and at launch | 3 | Not started |
| Accidental sharing | Explicit confirmation sheet listing every document before the OS share sheet opens | 8 | Not started |
| Malicious text in scanned images (prompt or script injection) | OCR output is parsed by fixed extractors only and never executed; no AI service; the user confirms every field | 5 | Not started |
| Data sent to third parties | Only RevenueCat (anonymous ID + receipts). No analytics, ads or cloud OCR in v1. | 9 | Not started |
| Sensitive data in logs | Logger strips document numbers and names; `audit_events` stores IDs only | 2 | Not started |
| Weak backup passphrase | Minimum length and strength meter; KDF (PBKDF2-SHA256, ≥600k iterations, or the platform equivalent), to be reviewed | 9 | Not started |
| Tampering with subscription state | RevenueCat server-validated entitlements; local cache only grants a 7-day offline grace period | 9 | Implemented, rules tested |
| Subscription lapse locking users out of their own data | View, share, backup, restore and delete are always free (brief §18) | 9 | Tested |

## Key management
| Key | Generated | Stored | Used for |
|---|---|---|---|
| `db_key` (256-bit) | First launch, `Crypto.getRandomBytes` | SecureStore, `WHEN_UNLOCKED_THIS_DEVICE_ONLY` | `PRAGMA key` |
| `file_key` (AES-256) | First launch, `AESEncryptionKey.generate()` | SecureStore | Attachment encryption |
| Backup key | Derived from the passphrase for each backup | Never stored | Backup archive |

The `ThisDeviceOnly` keychain classes mean device keys are not carried to a new phone through iCloud or Google backups. Moving to a new phone therefore needs an encrypted SeafarerVault backup, and the UI must explain this.

## Known gaps
- PIN hashing and the backup KDF need a reviewed implementation. Expo has no first-party PBKDF2/Argon2. Candidate: `react-native-quick-crypto` (MIT), pending licence and maintenance review.
- Rooted or jailbroken devices are out of scope for v1.
