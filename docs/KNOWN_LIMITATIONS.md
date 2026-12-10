# Known limitations

- **No device testing yet.** The cloud workspace has no iOS or Android simulator. Native features are built behind adapters and tested with fakes only.
- **Rules coverage:** India (DGS) only. Deck, engine, ETO and watch-rating rules are in the register; Able Seafarer Deck/Engine are unverified. MEO Class IV and ETO always show "Verification required" because workshop training time can't be counted. The Rule 37 30-month reduction is not applied. Offshore and other departments have no rules yet. Exams, courses, age and medical fitness are listed for the user to confirm, not checked.
- **Engine power:** engine pathways ignore contracts without a main-engine power (kW) on the vessel. The app warns which ones.
- **"Month" conventions** beyond STCW calendar and flat 30 are not yet configured for any non-Indian administration.
- **Prototype data:** the v1 schema and its demo data are replaced in Phase 2. Prototype databases on test phones are reset.
- **Lint:** `expo lint` could not install its config here (network restriction). Run it on the Mac mini.
- **Notifications** are best-effort. iOS and Android may delay or drop scheduled local notifications, and the app must not promise delivery.
- **OCR** accuracy depends on image quality. Handwritten CDC stamps may not be readable, and unreadable fields are left blank, never guessed. ML Kit does not expose per-word confidence through the wrapper, so confidence is based on how a value was found (labelled line, check digit) rather than the OCR engine's score.
- **Scanning needs a development build.** The scanner and ML Kit are native modules and are not in Expo Go; there the scan screen says so and offers manual entry. Neither has been run on a device yet.
- **OCR is Latin script only** (English CDCs). Dates are read day-first (Indian format); US month-first dates are not supported.
- **Rollback of a failed scan save** removes the contract, evidence document and files, but a newly created vessel record may remain (harmless; reused next time).
- **Renewal lead times** are planning assumptions (e.g. passport 45 days, medical 14), not official processing times. They can be changed in settings storage but there is no editor screen yet. Reminders beyond the first 60 are scheduled on a later launch.
- **Joining-pack redaction** hides numbers on the cover and index only. It does not black out numbers inside document images; true image redaction is not implemented. Generated text uses standard PDF fonts, so non-Latin names show as "?".
- **Dates are typed** (YYYY-MM-DD) in v1 forms; a native date picker is planned.
- **Per-document deletion** removes the encrypted file. Flash storage cannot guarantee physical erasure, but the content is unreadable without the key. "Delete all data" also destroys the key (crypto-shredding).
- **Device keys don't move to a new phone** (`ThisDeviceOnly`). Moving phones needs an encrypted backup (Phase 9).
