# Known limitations

- **No device testing yet.** The cloud workspace has no iOS or Android simulator. Native features are built behind adapters and tested with fakes only.
- **Rules coverage:** only deck (Chief Mate, Master) and tanker DCE rules are verified. Every other pathway returns "Verification required".
- **"Month" conventions** beyond STCW calendar and flat 30 are not yet configured for any non-Indian administration.
- **Prototype data:** the v1 schema and its demo data are replaced in Phase 2. Prototype databases on test phones are reset.
- **Lint:** `expo lint` could not install its config here (network restriction). Run it on the Mac mini.
- **Notifications** are best-effort. iOS and Android may delay or drop scheduled local notifications, and the app must not promise delivery.
- **OCR** accuracy depends on image quality. Handwritten CDC stamps may not be readable, and unreadable fields are left blank, never guessed.
- **Dates are typed** (YYYY-MM-DD) in v1 forms; a native date picker is planned.
- **Per-document deletion** removes the encrypted file. Flash storage cannot guarantee physical erasure, but the content is unreadable without the key. "Delete all data" also destroys the key (crypto-shredding).
- **Device keys don't move to a new phone** (`ThisDeviceOnly`). Moving phones needs an encrypted backup (Phase 9).
