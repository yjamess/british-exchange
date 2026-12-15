# Validation notes: deaths-by-cause-ew

Author: People agent, 2026-12-02. Builder's own checks, not the independent Validation QA. Nothing is marked Ready and nothing is loaded to the cloud.

## Output

| | |
|---|---|
| `curated/observations.csv` | **18,252 rows** (10,998 deaths, 7,254 ASMR), header `indicator_id,period_start,period_end,geography_code,geography_label,value,unit,observation_status,source_version,notes` |
| SHA-256 | `9fa921174b81866231ac93797d21352cde887db85b404458305394b159d4eecc` |
| Status | `final` 17,693; `missing` 559 (empty value); `suppressed` 0 |
| Duplicate keys | 0 (geography × year × unit × cause_code × sex) |
| Repeat run | same CSV hash (idempotent); raw files not re-downloaded; retrieval times kept from `raw/2026-12-02/retrieval_log.csv` |

## Source gate

- Source: Nomis `NM_161_1` (ONS mortality statistics). Publisher's own metadata: status "Current", last updated 2025-10-09, mnemonic `mortsa`, registrations in the calendar year, deaths that occurred in England and Wales including non-residents.
- Raw: 13 per-year CSVs (SHA-256 in `manifest.yaml` and `retrieval_log.csv`); two repeat requests per year returned identical bytes. The ONS leading-causes page (ICD-10 ranges, "last updated 12 October 2017", Nomis uses this revised list) is saved as `ons_leading_causes_revised2016.html` (SHA-256 `0c8a2e8c…bdad11`, recorded in the manifest). It is not enforced by the connector as a hash pin because ONS pages return different bytes on each request.
- Nomis `OBS_STATUS` has only two values in this extract: `A` normal (28,621 cells) and `Q` "These figures are missing" (8,039 cells). `OBS_CONF` is `F` (free for publication) everywhere. No cell is marked provisional.
- Rounding: Nomis rounds small counts only below region level. England, Wales and E&W are not rounded.

## Checks (all run by the connector, all passed)

1. **Chapter sum vs all causes** (rule 3): for every year 2013–2025, all five Nomis geographies and all three sexes (195 combinations), the 20 chapters add **exactly** to "all causes aged 28 days and over" (difference 0 every time), and "under 28 days" + "28 days and over" = "all causes". No rounding difference to explain. Example 2025 E&W all people: chapters 569,205; under 28 days 1,783; all causes 570,988.
2. **Geography identities** (rule 6): for every cause, year and sex, Total mortality = England + Wales + Resident outside E&W; and Nomis "England and Wales" (residents) = England + Wales. (Both exact. 2025 all causes: 570,988 = 534,020 + 35,767 + 1,201; 569,787 = 534,020 + 35,767.)
3. **Against ONS Series DR 2025** (the pinned `deaths-registered-ew` workbook, read only):
   - ASMR, all causes, England and Wales, 3 sexes, 2016–2025: **60 rows**. Series DR rounds to 0.1, Nomis gives 0.01; every pair agrees to within 0.05. This confirms the Nomis ASMR is ESP2013 on the same population base (rule 2: no ASMR was computed here).
   - All-cause deaths, E&W (incl. non-residents), England, Wales, 3 sexes, 2016–2025: **90 rows**; 86 identical. Four differ by 1 and offset (2023 England −1 / Wales +1, all people and female): the Series DR edition has one death reassigned between England and Wales since Nomis last revised 2023. E&W totals are identical.
   - Dementia and Alzheimer disease (`LC18`) vs Series DR Table_4, E&W combined, all ages, 3 sexes, 2016–2025: **30 rows, 30 identical**. 2025 all people = 72,272, the figure in the ONS bulletin.
4. **Two rows against the Nomis service in a different format** (not the rendered Nomis web table): the Nomis web query page for dataset 161 was opened in the browser and shows 2025 as the latest year ("2025 (latest data)"), but its selection screens could not be completed in the few steps allowed, so the check used the Nomis API JSON for the same cells (separate request, `.data.json`):
   - England, `LC18` dementia and Alzheimer disease, 2025, all people: deaths 68,087, ASMR 114.27 = curated.
   - Wales, `LC41`, 2025, all people: deaths 401, ASMR 12.86 = curated. (England `LC41`: 5,743 and 9.96 also equal.)
   **Not done:** a read of the rendered Nomis table on the website. Validation should do two.
5. **Suicide rule** (rule 4): `LC41` is stored only at the publisher's level (X60–X84, Y10–Y34, all ages). The smallest `LC41` death count in any stored cell (Wales, one sex, any year) is 48, so the "no rate under 20 deaths" rule (coded for `LC41`) suppressed **0** cells. Nomis publishes no pooled three-year averages or intervals for this dataset, so none are stored.

## Rule-by-rule

- **Registration basis (1):** every row's notes say `basis=registration, underlying cause`; period is the calendar year 1 Jan to 31 Dec.
- **ASMR unit (2):** `per 100,000 population (ESP2013 age-standardised)`, the label used by `deaths-registered-ew`.
- **ICD-10 range per cause (3):** chapters from the Nomis label; leading causes from the ONS table by code. `LC47` COVID-19 is not on the ONS page (written 2017). Its range is the one Nomis publishes in its cause-of-death code list: **U07.1, U07.2, U10.9, U12.9** (Validation DBC-7). ONS Series DR 2025 Table_4 uses U07.1, U07.2, U10.9, so **U12.9 (COVID-19 vaccine adverse effects) is the one difference** and LC47 here can differ from Series DR on that code (2021: 67,369 against 67,348; 2022: 22,484 against 22,445; the rest is deaths under 1 year that Table_4 leaves out). The connector writes this range into every LC47 note.
- **Suicide (4), method-of-death exclusion:** Nomis offers every single ICD-10 code. The 3-character codes X60–X84 (including X70 hanging, X72–X74 firearms, X80 jumping …) and Y10–Y34, and the blocks "Intentional self-harm" (2550) and "Event of undetermined intent" (2570), were **not queried or stored**. Only the leading-cause group `LC41` is stored. Chapter XX (external causes) contains these deaths as one total, not broken down. The accident sub-groups `LC01a-f` (drowning, falls, poisoning, threats to breathing, land transport, non-intentional firearm) are accidents, not self-harm.
- **Suppression (5):** no value is written as zero for a missing cell. 559 ASMR cells that Nomis marks `Q` are stored with an empty value, `observation_status=missing` and `gap=publisher_status=Q (These figures are missing)`. 378 of them are cells with zero deaths; 181 have 1–9 deaths. Nomis is not consistent here: **412 cells with 1–9 deaths do have a published ASMR**, so it applies no single threshold. The 499 stored zeros are published counts of 0 for deaths (national, unrounded). Nomis publishes no ASMR for "Total mortality" (K04000001): those rows do not exist (not a suppressed cell). **Cause 98 (under 28 days) is different:** Nomis does publish `MEASURE=2` for it (`OBS_STATUS=A`, 117 cells in the raw files, 78 for England and Wales; Validation DBC-2, DBC-10), but it is the neonatal mortality rate per 1,000 live births (it matches Series DR Table_1 column 11), not an ESP2013 age-standardised rate. It is **excluded on purpose** so two units never share the ESP2013 unit label.
- **Small-number flag:** 642 ASMR rows rest on fewer than 20 deaths and carry `flag_u=u` (ONS `[u]` convention, same as `deaths-registered-ew`).
- **Nations (6):** only K04000001 (incl. non-residents), E92000001 and W92000004 are stored. Nomis "England and Wales" (residents only, same code K04000001, e.g. 569,787 in 2025) and "Resident outside England and Wales" (J99000001) are read for the checks above and not stored. No Scotland or Northern Ireland.
- **Notes keys (7):** cause_code, icd10, sex, band, basis, geo_level, plus quality flags, in the `key=value; key=value` style.
- **Provisional (8):** nothing marked provisional by Nomis; all valued rows `final`. Nomis's own time metadata has no release stamp for 2025 (2024: 2025-10-09), but 2025 totals equal ONS Series DR 2025. Open question for Validation.

## Found along the way

1. The Nomis `England and Wales` geography reuses the code K04000001 for a **different population** than ONS Series DR (residents vs all registrations). Using it unfiltered would silently change the meaning of K04000001 between two Health indicators.
2. Nomis "Total mortality" has code `19` in the API metadata, not a GSS code; it is mapped to K04000001 because its values equal Series DR's K04000001 in every year checked (e.g. 570,988 in 2025, 568,613 in 2024).
3. Nomis labels `LC03` "Acute respiratory diseases…" (ONS: "infections") and `LC38` "…intestinal pulmonary diseases" (ONS: "interstitial"). Titles are stored as Nomis publishes them; the ICD-10 range is matched by code.
4. The Nomis API returns identical bytes for repeat requests, so per-year CSVs can be hash-pinned.
5. Cause 98 neonatal rate (see Suppression above): published, per 1,000 live births, deliberately not stored.
6. Depth: Nomis offers about 10,000 ICD-10 codes and 20 age bands. Only chapters and the 71 leading-cause groups, all ages, are stored (18k rows). See open questions in `manifest.yaml`.

## Not verified

- Rendered Nomis web table for two cells (see check 4). Validation (DBC-4) has since matched five rendered cells.
- Whether the ONS suicide definition should be added from a separate ONS source (separate indicator).

## Metadata fixes after independent QA (2026-12-02)

Validation (`data/qa/people-04-health-causes.md`) passed the numbers and required three metadata fixes. All were made in the connector and the connector was re-run:

1. DBC-7: `LC47` ICD-10 range is U07.1, U07.2, U10.9, U12.9, with the Series DR difference (U12.9) stated in the caveats. The open question about the range was retired (resolved).
2. DBC-10: cause 98 `MEASURE=2` is published (neonatal rate per 1,000 live births) and excluded on purpose, not "never published". Corrected in the manifest, the connector comment and these notes.
3. DBC-10: `notion_registry_url` is set in the connector (`https://app.notion.com/p/42a65471768581919276fcc81725524d`) so a re-run does not blank it.

The open question about whether 2025 is final was also retired: Validation (DBC-8) confirmed `final` from the Nomis cause-of-death code list and Series DR 2025. The only curated-CSV change is the `icd10=` text inside the `notes` of the LC47 rows (see the diff summary in the hand-off).
