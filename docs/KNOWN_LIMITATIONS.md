# Known limitations

- **No device testing yet.** The cloud workspace has no iOS or Android simulator. Native features are built behind adapters and tested with fakes only.
- **Rules coverage:** only deck (Chief Mate, Master) and tanker DCE rules are verified. Every other pathway returns "Verification required".
- **"Month" conventions** beyond STCW calendar and flat 30 are not yet configured for any non-Indian administration.
- **Prototype data:** the v1 schema and its demo data are replaced in Phase 2. Prototype databases on test phones are reset.
- **Lint:** `expo lint` could not install its config here (network restriction). Run it on the Mac mini.
- **Notifications** are best-effort. iOS and Android may delay or drop scheduled local notifications, and the app must not promise delivery.
- **OCR** accuracy depends on image quality. Handwritten CDC stamps may not be readable, and unreadable fields are left blank, never guessed.
