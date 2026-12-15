# health-inequalities-sii-rii-england

Slope index of inequality (SII), in years, for life expectancy and healthy life expectancy. England only. OHID Fingertips.

| Fingertips id | What it is | Where |
|---|---|---|
| 92901 | Life expectancy at birth, three-year, slope inside each area | England, regions, local authorities |
| 93190 | Life expectancy at 65, same method | England, regions, local authorities |
| 90825 | Healthy life expectancy at birth, three-year, national deciles | England only |
| 92031 | Healthy life expectancy at birth, one five-year period (2019–23), slope inside each area | Regions and upper-tier local authorities. No England row |

These four files are the slope index (absolute years). They do not contain the relative index of inequality, and this connector does not calculate one. There is no UK figure.

| | |
|---|---|
| Publisher | Office for Health Improvement and Disparities (OHID), OGL v3.0 |
| Profile | https://fingertips.phe.org.uk/profile/public-health-outcomes-framework |
| Retrieved | 2026-12-15 (timestamps and HTTP 200 in `manifest.yaml`) |
| Raw | `raw/2026-12-15/92901.csv`, `93190.csv`, `92031.csv`, `90825.csv`, `indicator_metadata.csv` |
| Connector | `src/people/connectors/health_inequalities_sii_rii_england.py` |
| Shared reader | `src/people/connectors/_fingertips.py` |
| Run | `cd src && uv run python -m people.connectors.health_inequalities_sii_rii_england` |
| Output | `curated/observations.csv` (16,058 rows), `manifest.yaml` |
| Status | Built and reconciled. **Not Ready.** Not loaded to the cloud. Validation has not run. |

## Read this first

- **Do not plot these on one chart with ONS `hle-by-deprivation-ew` unless both the source and the method are labelled.**
- `90825` matches the ONS England healthy-life-expectancy slope index exactly (including intervals). It is official statistics in development for that reason. `method=national_ons_republish`.
- `92901` and `93190` are OHID calculations inside each area (`method=within_area_lsoa`). The England number is not a benchmark for a local authority. Fingertips says so.
- `92031` is a different statistic (`method=within_area_msoa`): MSOA, IMD 2025, Census 2021 health, five years. Fingertips says not to compare it with `90825`.
- The age label on 92901, 90825 and 92031 is "All ages". The measure is expectancy at birth (`band=at birth`).
- Index vintage is on each row (`deprivation_index=`). It changes inside the series. 2021–23 rows that Fingertips marks as provisional population data are `provisional`.
- Chart-helper rows ("Limits for SII regression charts") are not stored (7,848 of them on 92901).

See `validation_notes.md`.
