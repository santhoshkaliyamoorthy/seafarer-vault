# Sea-time engine: rule audit (checked 4 Dec 2026)

All values live in `src/engine/rules.config.ts`. Each one below is marked as **verified** (it matches the cited source), **corrected** (the earlier draft was wrong, so the engine follows the source), or **unverified** (no primary source was found, so the rule is a switch in the config).

Primary Indian source: [MS (STCW for Seafarers) Rules 2014](https://thc.nic.in/Central%20Governmental%20Regulations/Merchant%20Shipping%20(Standards%20of%20Training,%20Certification%20and%20Watch-keeping%20for%20Seafarers)%20Rules,%202014..pdf). The [draft 2026 MS (STCW) Rules](https://shipmin.gov.in/sites/default/files/Draft%20Merchant%20Shipping%20(Standards%20of%20Training,%20Certification%20and%20Watch-keeping%20for%20Seafarers)%20Rules.pdf) still carry the same Master and Chief Mate numbers (as Rules 25 and 26). Recheck when they are notified.

| # | Rule from the earlier draft | Status | What the engine uses | Source |
|---|---|---|---|---|
| 1 | "Month" means a calendar month, with leftover days summed at 30 days to a month | Verified | Default method is CALENDAR. FLAT_30 is also offered. | STCW Reg. I/1; 2014 Rules, Rule 4(31) |
| 2 | 03 Jan to 02 Jul = 181 days = exactly 6 months; 15 Sep to 14 Feb = 153 days = 5 months; together 334 days = 11m 0d (calendar) or 11m 4d (flat) | Verified | Same figures, and the tests check them. In a leap year it is 182 days. | Arithmetic, checked in tests |
| 3 | Flat 30-day method is the "DGMA India / AMSA" practice | Unverified | Indian rules use the same STCW definition. Flat-30 is kept as a display option only. | None found |
| 4 | Master FG: 36 months of service after the 2nd Mate CoC | Verified | 36 months of OICNW service on ships of 500 GT or more | Rule 22(2)(b) |
| 5 | Master FG: at least 12 months after the Chief Mate CoC | Verified, with an addition | 12 months, **of which at least 6 must be on ships of 3000 GT or more** | Rule 22(2)(c) |
| 6 | 1.5x Chief Officer credit capped at 6 months, so 36 drops to 30 | Verified in effect | The rule reads: "reduced to thirty months if twelve months … served as Chief Mate on ships of 3000 GT or more, **or pro rata**". The engine models it that way: each C/O month on 3000 GT or more cuts 0.5 month, up to 6. This gives the same result as 1.5x capped. C/O time on ships under 3000 GT gives no reduction. | Rule 22(2)(b) |
| 7 | Service on 500 to 3000 GT ships counts "at a reduced factor" | Corrected | No reduced factor exists. That service counts in full, but **at least 18 of the 36 months must be on ships of 3000 GT or more**. | Rule 22(2)(b) |
| 8 | Chief Mate FG eligibility (not detailed in the draft) | Verified | Holds 2nd Mate CoC, 18 months on ships of 500 GT or more, of which 6 months as OICNW on ships of 3000 GT or more | Rule 21(2) |
| 9 | Advanced DCE: 3 months on that tanker type in the last 60 months | Verified | Same | Rules 52(4)(b)(i), 53, 54; STCW V/1-1, V/1-2 |
| 10 | Advanced DCE alternative: 6 months as trainee with 3 loading and 3 discharge operations | **Corrected** | **1 month** of supernumerary onboard training, with at least 3 loading and 3 unloading operations recorded in a training record book. No 60-month window applies to this route. | Rule 52(4)(b)(ii); STCW V/1-1 paras 4 and 6 |
| 11 | Advanced DCE needs basic DCE and the advanced course | Verified, with an addition | Also needs the **full-mission liquid cargo handling simulator course** for oil (deck officers) | Rule 52(4)(c) |
| 12 | Advanced Fire Fighting is a prerequisite | Unverified | Off by default (`requireAdvancedFireFighting`) | None found. STCW requires Basic Training (A-VI/1). |
| 13 | Course names TASCO, CHEMCO, GASCO | Unverified as official names | Stored as neutral codes (`ADV_OIL_TANKER` and so on), so the app can map any course label to them | None found |
| 14 | OIL_CHEM_TANKER service needs a company cargo certificate to count toward Oil or Chemical | Unverified | On by default as a cautious choice (`requireCargoCertificateForOilChem`). Contracts without one are skipped, with a warning. | None found |
| 15 | DCE revalidation: 3 months in the preceding 5 years, or a refresher course | Verified | Same | STCW Reg. I/11.3, Code A-I/11 para 3; 2014 Rules, Rule 14(3); [MPA SC 9/2020](https://www.mpa.gov.sg/docs/mpalibraries/circulars-and-notices/shipping-circulars/-sc_no_9_of_2020) shows the same wording |
| 16 | "DGS Circular 31 of 2025" requires sea service to be verified on e-Governance | **Corrected** | Circular 31/2025 (18 Jul 2025) is about verifying **foreign CoCs**. The sea-service rule is **[DGS Circular 43 of 2025](https://betadgs.dgshipping.gov.in/download/1765450031_693aa12f6656d_202510030435180612648cdcrpslcircular43of202501102025.pdf)** (1 Oct 2025): RPSL agencies and companies must upload verifiable sea service to e-Governance, and only the Master authenticates CDC entries. `is_dgs_verified` is kept. Unverified logs count, with a warning, unless `countOnlyDgsVerified` is on. | [Addendum to 31/2025](https://betadgs.dgshipping.gov.in/download/1765450081_693aa1618e1ed_202508051241316454104addendum1tocircularno31of202505082025.pdf), Circular 43/2025 |

## Interpretation choices (my calls, all easy to change)
- **Overlapping contracts** are merged, so a day never counts twice. Back-to-back contracts stay separate, because whole months are counted per contract.
- **Month ends:** a month from the 31st ends on the last day of the next month (31 Jan to 28/29 Feb is one month). A contract starting on the 1st counts whole calendar months.
- **The 60-month window** is the 60 months ending on the `asOf` date. A contract that straddles the window start counts only the part inside the window.
- **Master FG:** total service is counted from the 2nd Mate CoC date. Chief Officer time earns the reduction only after the Chief Mate CoC is held (`requireChiefMateCocHeld: true`, per MMD practice). Set it to false for the literal reading.
- Supernumerary/trainee contracts are excluded from the sea-service route and from revalidation.
