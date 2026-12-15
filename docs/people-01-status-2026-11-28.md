# Domain 01 Population & Demography — status matrix · 2026-11-28

**Notion:** [01 · Population & Demography](https://app.notion.com/p/41c65471768581439137e77702283fdf)  
**Route:** `/people?domain=population`  
**Reconciles:** Nov 18 handover notes vs current repo

## Ready series (cloud)

| Indicator | Local package | Postgres release (Nov 18) | Notes |
| --- | --- | --- | --- |
| `uk-population-estimate` | `data/people/uk-population-estimate/` | **117** | UKPOP mid-2025 69,483,900 |
| `population-by-uk-nation` | `data/people/population-by-uk-nation/` | **307** | EN/WA/SC/NI + UK |
| `subnational-population-estimate` | `data/people/subnational-population-estimate/` | **116** | LA totals; LAD23/24; pack `people.population` |
| `population-age-structure` | `data/people/population-age-structure/` | **308** | bands 0–15 / 16–64 / 65+ × sex |
| `population-components-of-change` | `data/people/population-components-of-change/` | **345** | MYEB5 UK + nations; Equation |
| `population-dependency-ratio` | `data/people/population-dependency-ratio/` | **349** | Derived young/old/total; Generations |
| `total-fertility-rate-england-wales` | `data/people/total-fertility-rate-england-wales/` | **350** | Period TFR; Generations |
| `national-population-projections` | `data/people/national-population-projections/` | **351** | NPP 2024-based; Futures |
| `population-density` | `data/people/population-density/` | **352** | MYE5 people/sq km; Growing |
| `population-projections-by-uk-nation` | `data/people/population-projections-by-uk-nation/` | **353** | NPP Z3–Z6; Futures Place |
| `population-estimate-long-run` | `data/people/population-estimate-long-run/` | **354** | Historical MYE totals; Changing Span Long run + Data |

## Experience status

| Experience | UI | Data | Gate |
| --- | --- | --- | --- |
| The Changing Population | **Live** | Ready national + LA + long-run **354** | Owner walk-through done |
| The Shape of Britain | **Live** | Ready age bands (308) | Owner visual review |
| The Population Equation | **Live** (functional) | Ready components (345) | Owner click-through; Claude redesign HOLD |
| Generations of Britain | **Live** | TFR 350 + dependency 349 + MYEB5 births/deaths | Owner click-through |
| Britain's Possible Futures | **Live** | NPP UK 351 + nations **353** | Owner click-through |
| Where Britain Is Growing | **Live** | Ready LA totals + density **352** | LAD25 map gaps honest |
| Data | **Live** | Ready tables incl. components + TFR + NPP | — |

## Blocked / held

| Item | Status | Evidence |
| --- | --- | --- |
| PE-G2-01B LAD25 re-pin | **Blocked** | Mid-2025 MYE still April 2023 LA codes; Barnsley/Sheffield `E08000016`/`19` not `38`/`39` |
| Claude Code visual redesign | **In progress (Claude)** | Owner redesign pass; Cursor functional shell + long-run Span shipped |

## Domain close

**Complete** for live Explorer (2026-12-01): all six experiences + Data + long-run Span. LAD25 remains an honest external gap until ONS publishes. Site Index may still say In preparation — leave.
