# Life-table re-pin — 2023–25 edition (2026-12-15)

**Role:** Orchestrator (People agents stalled on usage / resume; completed from their `/tmp` downloads)  
**Edition:** ONS National life tables – life expectancy in the UK: 2023 to 2025 (released 10 December 2026)

## Pins

| Indicator | Raw | SHA-256 | Curated rows |
| --- | --- | --- | --- |
| `life-expectancy-at-birth` | `raw/2026-12-15/nltuk198020233.xlsx` | `c4c4446248f4f38c3f9c8b2d0e46e6dc394e1c26f7748d270fc38acc4b068787` | **88** (was 86) |
| `life-expectancy-nations-ages` | `raw/2026-12-15/timeseries3yearex19802023.xlsx` | `caca321ece1b26e164d74cb502721a885514197cd7ec17ba1d1a72e5021102f2` | **44,352** (was 43,344; 88 UK age-0 dropped) |

## Bulletin spot-check (UK age 0, 2023–25)

| Sex | Workbook ex | Bulletin (1 d.p.) |
| --- | ---: | ---: |
| Female | 83.25 | 83.3 |
| Male | 79.35 | 79.4 |

Connector reconciliation: 18/18 checks passed (bulletin 1 d.p. + workbook 2 d.p.).

## OSR register row 743

National Life Tables remain on the accredited official statistics list (accredited 20 Apr 2011). Not found on the cancelled/suspended list dated 3 Dec 2026 (`Cancelled_suspended_list_031226.xlsx`).

## Notes

- Both series moved together (same edition).
- UK age-0 ownership unchanged: nations-ages drops K02000001 age 0.
- New workbook also has GB and England & Wales sheets; not stored.
- UI citations updated (`healthLifeAtBirth`, `healthLifeNations`).
- Cloud load: pending orchestrator `load_ready` after this note.
