# Domain 01 — Ready series live verify – 2026-11-18

**Notion:** [01 – Population & Demography](https://app.notion.com/p/41c65471768581439137e77702283fdf)  
**Implements sequence item:** *Verify existing Ready indicator IDs, release manifests and live API outputs before adding connectors.*

## Postgres (current releases)

| Indicator | release_id | obs | mid-2025 spot |
| --- | --- | --- | --- |
| `uk-population-estimate` | 117 | 55 | UK 69,483,900 provisional |
| `population-by-uk-nation` | 307 | 275 | Eng/Wal/Sco/NI + UK match bulletin |
| `subnational-population-estimate` | 116 | 5,458 | LA series present; `E08000016`/`19` only (no LAD25 `38`/`39`) |

Owner: `people` – sector: `people-society` on all three.

## Storage

- Pack id `people.population` → `people/subnational-population-estimate/curated/population.json` (re-pushed 2026-11-18)

## Experience coverage vs Notion brief

| Experience | Covered by Ready data? | Gap |
| --- | --- | --- |
| The Changing Population | **Partial** — national + LA totals / change | — |
| The Shape of Britain | **No** — needs age/sex bands | `population-age-structure` |
| The Population Equation | **No** — needs official components | `population-components-of-change` |
| Generations of Britain | **No** — needs fertility + age denominators | vital stats + age structure |
| Where Britain Is Growing | **Partial** — LA totals; density not pinned | density optional; LAD25 map gaps |
| Britain's Possible Futures | **No** | `national-population-projections` |

## Next

Open **PE-G2-01C** — ingest broad age bands from existing MYEB pin (Shape of Britain prerequisite). No G3 until owner visual review.
