# Release checklist

Taken from the brief's §28 acceptance criteria. Tick an item only with evidence (test report line, device run, or document link).

- [ ] Core functionality works offline (airplane-mode run on iOS and Android)
- [ ] Sea-time calculations are accurate and auditable (breakdown screen + unit tests)
- [ ] Every rule is in REGULATORY_RULES_REGISTER.md with a source; unverified rules show "Verification required"
- [ ] A person has checked the 10 Dec 2026 rule rows (Rules 20, 33, 35–37, 46, 48) against the printed 2014 Rules, and against the MS (STCW) Rules 2026 if they have been notified
- [ ] OCR requires user confirmation
- [ ] Documents are encrypted (`PRAGMA cipher_version` check + file encryption test on device)
- [ ] Renewal notifications tested on device
- [ ] Joining packs generated and readable at each size target
- [ ] Backup and restore tested across a reinstall
- [ ] Subscription purchase, cancel, restore and expiry tested in sandbox
- [ ] Android AAB and iOS build tested on supported devices
- [ ] Store declarations match the privacy register
- [ ] No open critical security or functional defects
- [ ] Legal documents reviewed
- [ ] Management approval for production submission
