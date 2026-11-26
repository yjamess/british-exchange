# Housing Gate 4 structural audit – 2026-11-26

**Mode:** Sector finishing (Mode B / S blend) across all ten Housing domains.  
**Status:** Findings filed; **no fixes applied yet**.  
**Method:** Figures checked against live data; code read; TypeScript + lint. Browser console **not** checked (ten parallel page loads overwhelmed the dev server; server recovered after). Known type debt: two errors in People `PopulationCanvas.tsx` (out of scope).

**Verdict:** No domain is fully clean. Most issues are labelling and Notes. A minority are wrong or misleading numbers — those close first.

---

## 1. Wrong or misleading numbers (fix before closing)

| Domain | Problem | Fix owner |
|---|---|---|
| **Land** | Development sites "Recorded area 499k ha" implausible (e.g. Hackney 2,104 ha > borough; Cheshire West 30,680 ha). Likely m² submitted as ha. | **Hide/flag in UI now**; Housing data ingest to suppress or flag at source |
| **Land** | Appeals charts plot 2021 and 2026 as full years; both partial (2026 = YTD) | Orchestrator (UI) |
| **Land** | Measure = Appeals still shows planning-applications figure strip | Orchestrator (UI) |
| **Prices** | Annual change / After-inflation lose provisional flags on last 12 months (Sep 2025–Aug 2026 shown solid) | Orchestrator (UI) |
| **Prices** | "Volume on a year earlier −27.9%" uses provisional June still filling with late registrations | Orchestrator (UI) |
| **Prices** | Real-terms figure in Sep 2026 £ but labelled "Aug 2026" | Orchestrator (UI) |
| **Prices** | Map title ignores measure (Sales volume still says "average house price") | Orchestrator (UI) |
| **Prices** | Figure strip can show 4 figures (Property types; History with 3+ places) — cap is 3 | Orchestrator (UI) |
| **Displacement** | Harborough 122% placed out of area (55 placements / 45 households) | Orchestrator (UI) — flag/cap/explain |
| **Renting** | Regional change never includes England → "England that month" readout rows never appear | Orchestrator (UI) |
| **Renting** | Regional change notes claim an ordering the code does not follow | Orchestrator (UI) |
| **Quality** | Survey years labelled as quarters ("Q1 2024", "Q2 2023") in titles, menus, Data | Orchestrator (UI) |
| **Quality** | Archetype on Inside the home changes title but house still shows all-dwellings values | Orchestrator (UI) |
| **Quality** | Energy shows England figures under a region title | Orchestrator (UI) |
| **Quality** | Condition caveats never appear | Orchestrator (UI) |
| **Quality** | Data tab default: empty strip + generic title | Orchestrator (UI) |
| **Policy** | Pledge panels omit unscored reason and Exchange year assumption; "Delivered" omits year | Orchestrator (UI) |
| **Policy** | Source links dropped — shared source-line ignores links | Orchestrator (`SourceLine` / `formatSource`) |
| **Policy** | 1919 Act link → 404 | Orchestrator (UI) |
| **Policy** | Archive tab labels "Parliamentary / London Archives" when links are TNA catalogue | Orchestrator (UI) |
| **Ownership** | Two Data rows both "2014" (different survey windows, start-year only) | Orchestrator (UI) |
| **Ownership** | Wealth survey dates hardcoded — stale at next round | Orchestrator (UI) → prefer data/manifest |
| **Affordability** | "2024–25" / "2014–15" on Ages hardcoded | Orchestrator (UI) |
| **Affordability** | "Who can buy" given EHS term; data is ONS | Orchestrator (UI) |

---

## 2. Shared patterns (most domains)

1. **Figure strips ignore period/place menus** — Stock (Tenure, Map), Supply, Land, Insecurity, Quality, Affordability. Either follow menus or Notes must say "latest available". One fix pattern × ~8 call sites.
2. **Provisional months unmarked in figure notes** — Prices, Renting, Supply, Regional change.
3. **Source lines break `Publisher – series – geography – period`** — middots; mashed publishers; file ids / ISO dates; missing period; `formatSource` also puts series before publisher. Affects Prices/Rent maps, Supply Pipeline, Stock, Quality, Land, Insecurity, Ownership Data.
4. **Table codes on screen** — Live Table 109, AFF1, H-CLIC A1, MLAR, P120, SAP, E&W, median/median.
5. **Explanatory sentences in stage bodies** — "Exact values are under…", "Select a local authority…", Land use caption/gap, Price Paid caveat, Quality Map basis notes.
6. **Middots / em dashes in titles** — Stock Map/Data, Renting Data, Ages, Who builds, Quality.
7. **Title-case stage titles** — "Changing Housing Fabric", "The Planning Decision Machine", "The State of Repair", "The Energy Anatomy".
8. **Minus signs** — hyphens instead of "−" (Renting Regional change, Prices map, Supply demolitions).

---

## 3. Off-brand (separate decisions)

- Green Belt **city marks as circles**
- Land use / Green Belt **raw SVG maps** (should use shared map kit)
- Prices Map/Data **fade** transitions
- Quality 3D cutaway **multi-colour** (mustard / lavender / green / union) vs one ink

Defer rebuilds; do not bundle into clean-up.

---

## 4. Nits (~40)

Dead code (`derived` text, unused regional ranking, `ownership.module.css`); "0" where "—" belongs; tables showing only part of the series.

---

## Fix order (locked)

1. **Pass 1 — Numbers** (section 1). All code except Development sites hectares → hide now + Housing ingest flag.
2. **Pass 2 — Shared patterns** (section 2). Strip/menu rule; provisional marks; fix `formatSource` then per-domain sources; codes; body sentences; separators; sentence-case titles; minus signs.
3. **Pass 3 — Off-brand + nits.** Land SVG maps and Quality cutaway colours = owner decisions, not silent clean-up.

**Residual:** browser-console sweep once Pass 1–2 land (single-agent, not ten parallel).
