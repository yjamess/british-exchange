# British Exchange — visual identity (v1 – One ink, drawn by instruments)

**Product:** [British Exchange (Notion)](https://app.notion.com/p/406654717685802987ffce671c6844e8)
**Tokens:** [`web/src/brand/brand.css`](../web/src/brand/brand.css) (class `.bo`, applied by `BrandRoot`)
**Fonts:** [`web/src/brand/fonts.ts`](../web/src/brand/fonts.ts) – **Plates:** [`web/src/brand/Plate.tsx`](../web/src/brand/Plate.tsx) + `web/public/brand/plates/`
**Reference page:** British Exchange Identity artifact — https://claude.ai/artifact/GtitrCz1unhu2dE3GDgaTM (private to the owner until shared)
**Plate generator:** `.claude/skills/observatory-imprint/scripts/halftone-plates.py`

Replaces v0.2 "Instrument + Imprint" (Admiralty/Portland, sector pigments, heavy condensed display). Legacy `--bo-*` names still resolve, mapped onto the v1 values, so existing pages render until they are rebuilt.

## Idea

Britain as a living system. Every public number, connected. The site is printed in **one electric ink on paper**. Its imagery is engineered drawings of the country's real machinery — towers, turbines, pylons, homes — rendered in 3D and screened through a coarse halftone, like plates in a technical journal. Some plates are **generated from the data itself**. Type stays quiet so the drawings can be intricate.

## Colour (locked)

| Token | Name | Hex | Role | Contrast on paper |
|-------|------|-----|------|-------------------|
| `--bo-electric` / `--bo-ink` | Electric | `#0618F5` | The one ink: headings, rules, marks, chart lines, every plate | 8.4:1 |
| `--bo-paper` | Paper | `#FDFDFF` | The sheet | — |
| `--bo-union` / `--bo-text` | Union | `#012169` | Running text, night plates, index and deep sections | 14.5:1 |
| `--bo-signal` | Signal | `#FF3347` | Live status only: the Live indicator and focus rings. **Not in charts** (the latest point is a labelled ink ring). Never text, never behind text | 3.6:1 (marks only) |
| `--bo-lavender` | Lavender | `#9C9EFF` | Film highlights; muted index type on Union (6.1:1) | — |

### Muted grounds and chart tones

| Token | Name | Hex | Role | Contrast |
|-------|------|-----|------|----------|
| `--bo-sage` | Sage | `#E9F0D9` | Electric spectrum companion ground (`.bo-on-sage`) | Union/electric reading inks |
| `--bo-straw` | Straw | `#E9DCB0` | Mustard ground: flat section or panel backgrounds (`.bo-on-straw`) | Union 10.8:1 – Electric 6.2:1 |
| `--bo-green` | Fern | `#4E9168` | Legacy chart series and dot fills (`.bo-tint-green`), aliases chart 11 | Marks only |
| `--bo-mustard` | Gold | `#A78508` | Legacy chart series and dot fills (`.bo-tint-mustard`), aliases chart 9 | Marks only |

- Grounds are backgrounds, not inks: type on sage/straw is Union (or Electric for headings), rules and marks stay Electric.
- **Electric spectrum**, adopted 15 November 2026: categorical comparisons use twelve distinct chart-only colours (`--bo-chart-1…12`). These colours apply to traces, marks and matching legend/readout swatches only; page chrome and text retain the brand inks. Green and mustard remain available for existing statistical fills. Line charts have no decorative fill. Supplied statistical range bands are identified separately (see Charts).
- Decorative motion may use mustard (e.g. the Housing explorer's corner cloud), behind content on solid paper, never inside a plot.

- **One ink per surface:** electric on paper, paper on flat electric, paper/lavender on Union, or Union/electric on a sage or straw ground.
- **Tints are dots, never opacity.** Area shading in charts and UI uses the halftone screen (`.bo-tint-30`, `.bo-tint-60`, SVG dot patterns at 45°). Solid ink mixes (`--bo-ink-20` etc.) are for hairlines and chrome only. Type is never faded.
- **Exception — maps and two-way grids (v1.1, 2026-11-17):** fills are **stepped solid tones** (`--bo-tone-0…6`, solid mixes of the one ink toward paper), because a dot screen under place names and boundaries does not read. Still one ink, still never opacity. See Charts › Geography › Maps.
- Sector pigments are retired. `--bo-sector` now resolves to ink.

## Type (Caslon + Geist)

| Role | Face | Setting | Token / utility |
|------|------|---------|-----------------|
| Headlines | Libre Caslon Display | 400, sentence case, −0.01em | `--bo-f-head`, `.bo-hero` `.bo-d1–3` |
| The loud line + wordmark | Libre Caslon Display | 400, capitals; **one per page** | `.bo-statement` |
| Reading + UI | Geist | 400, 16–20px | `--bo-f-body` |
| Labels, data, notation | Geist Mono | 500, 11px caps, tracked | `--bo-f-data`, `.bo-label` |
| Figures | Archivo, condensed (wdth 62) | 300, tabular | `--bo-f-fig`, `.bo-fig` |
| Index | Archivo, condensed | 400 caps, two-tone (lavender run, paper keyword in `<b>`) | `.bo-caps` |

Headlines read as captions to the engravings, not slogans. Heavy capitals are reserved for the wordmark and one statement per page.

## Plates

One mask PNG per plate (ink as alpha), printed in token colours by `<Plate>`:

| Treatment | Look | Use |
|-----------|------|-----|
| `print` | Electric on paper | Default for every plate |
| `night` | Union on electric | Imagery only (low contrast) — dark sections |
| `negative` | Paper on electric, tones reversed | Section breaks only, sparingly |
| film *(motion only)* | Lavender highlights on electric, live grain | Moving loops — see Motion |

Treatments are imagery treatments, **not reading themes**. Copy over a plate always sits on a solid panel (`.bo-panel`, or flat electric/union) at full contrast.

Catalogue (`PLATES` in `Plate.tsx`): globe (the Exchange), cooling towers, offshore wind, terrace, land plots (cadastral), tower block, pylons, regional house prices (data-generated). Wide (`l-`, 2400×1350) and portrait (`p-`, 1060×1768) cuts. Dwelling-type specimens (`DWELLING_PLATES`: detached, semi-detached, terraced, purpose-built flat, other) are one matched set — same camera, light, ground and scale — so buildings compare at true relative size; drawn by `dwelling-types.py`. Tenure specimens (`TENURE_PLATES`: owner = sealed deed, private = door key, social = letterbox bank) are tenure instruments, not building form; drawn by `tenure-types.py`. Manufacturing branch specimens (`MANUFACTURING_PLATES`, SIC CA–CM, `manufacturing-types.py`) and work-section specimens (`WORK_PLATES`, SIC sections A–T, `work-sections.py`) share one camera, floor and light so they can sit on the same specimen wall; they are illustrative forms of the kit each kind of work is done with, and plate size is never output, jobs or share.

Uses: hero, full-bleed section background (monumental), card header, card fill with a solid label tag.

### Data-generated plates

Where possible the art is drawn by the numbers it describes. Each data plate **carries a source line like any chart**: publisher, series, period, release, link, Exchange indicator id. First example: `regionalHousePrices` — twelve engraved ridges, one per region/nation, height = UK HPI average price monthly, Jan 1995 – Aug 2026 (HM Land Registry / ONS, Aug 2026 release).

Regenerate from the API:

```bash
# fetch observations (API on :8000), then draw
curl "localhost:8000/indicators/house-prices-by-region/observations?limit=10000" -o data/house-prices-by-region.json
uv run .claude/skills/observatory-imprint/scripts/halftone-plates.py web/public/brand/plates \
  --bare --mask --only regions --size 2400x1350 --prefix l- --data data
```

## Motion

Plates can move, and large fields can breathe. Components live in `web/src/brand/motion/`; how to use and extend them is in the **exchange-motion** skill (`.claude/skills/exchange-motion/SKILL.md`); live check at `/design-lab/motion`.

- `<HalftoneMotion>` — a tone-frame atlas (e.g. one 120° rotor cycle, `turbine-atlas-4x6-768x432.jpg`) screened live on the GPU as **halftone** or **film**.
- `<SpecimenDetailRise>` — isolate-wall detail choreography (Economy jobs, Energy Field Guide): after a specimen is chosen, the detail stack slides up. Layout only — compose with `HalftoneMotion` on the selected tile; do not fork the GSAP tween in a canvas.
- `<DitherField>` — large ASCII-style fields: **dots** (ordered Bayer dither on a strict grid) or **numerals** (digits by ink coverage; data fields type real values). Fields: cloud, globe, ridges(real series).

Rules: reduced motion shows a still frame; pause off-screen; ≤24 fps; tone from density only; copy sits on solid panels above motion; one monumental motion per page; never inside a chart plot. GSAP is installed for orchestration; UI scramble/menus at `/design-lab/ui-motion` (see the skill).

## Instrument language

Recurring marks, **each plotted from something real** and labelled with what it measures:

fine rule (1px on the 8px baseline) – coordinate mark (a real place, e.g. Ratcliffe-on-Soar 52.86°N 1.26°W) – registration cross (a plate's corners) – measurement ticks (one per period that exists in the data) – contour lines (iso-lines through a real surface) – plotted points (dots only at observations).

Line language, in marks and charts: **solid** = observed – **dotted** = provisional – **dashed** = not observed, gap or reference. Gaps stay visible, never smoothed.

## Composition

Twelve columns (`.bo-grid`, max 1320px, 8px rhythm, square corners). Each section picks one mode:

- **Quiet** — wide margins, one text column, one small figure. Most of the site.
- **Monumental** — full-bleed plate or one huge figure, at a threshold. At most one per page.
- **Index** — dense condensed two-tone capitals on Union with dotted dividers, for sector menus.
- **Site shell** — every route gets the same mast and footer from the root layout (`web/src/brand/shell/`, `web/src/brand/footer/`). The mast is paper with one rule: wordmark – Index – Data – About – Contribution; hover and the current page are the solid ink block. *Index* opens the site index, a panel from the left edge in Index mode (sectors `01…08` with Ready / In preparation, then pages); the current sector is printed in reverse. Sector pages keep a crumb (`Sectors / {label}`) under the mast; the hero plate and loud name stay in `SectorPage`. Pages that are neither a sector nor the catalogue use `PlainPage` (label – one Caslon title – one text column). The mast never carries a plate, a mark or motion.
- **Explorer** — the sector data canvas, canonical in `web/src/brand/template/` (`SectorPage` + `Explorer`, imported from `@/brand`; lab: `/design-lab/housing-canvas`):
  - *Index rail* on paper: one photo-reference plate per research domain (`REF_ICON_PLATES`), numbered `01…`, grouped Ready / In preparation, fixed 4.5rem rows. Current = negative plate + 3px ink bar on the rail edge. Condenses to plates only (GSAP width tween; reduced motion instant).
  - *Instrument frame* for every domain, in this order: crumb – question (Caslon, sentence case) – view tabs → figures strip → labelled controls (Place / Measure / Period, one row) → stage (figure bar “Fig. n” + title + span/geography – plot – **one** Notes foot). No separate Coverage facts strip under the stage (Housing does not use it).
  - *One Notes foot:* `FigureRecord` or `SourceLine` on `<Stage foot={…}>`. Definition, method, derived totals and caveats live there. Never a second Notes under the stage, and never patent detail callouts inside the plot. Housing is the reference. **On sector pages (2026-11-23) the foot does not render under the stage:** `FigureRecord` publishes its What this shows / How it is counted / Terms to the page's Reference band (`StageRecord`), where they lead What to know and Definitions. Keep writing the foot exactly as before; only where it appears has changed.
  - *Source line grammar (every sector):* `Publisher – series – [Boundaries: …] – geography – [period / as at / release]`. Separate publisher from series with an en dash (`MHCLG – Live Table 104`, never `MHCLG Live Table 104`). Drop empty parts (`formatSource` in `web/src/brand/template/Explorer.tsx`). Multi-publisher Data tabs list each publisher once, then the series. Full academic citations are for Data provenance desks only — not chart feet.
  - *Terms:* an acronym or term of art carries a `<Term>` marker — a small mono "i" after the word that opens a paper popover with the registry definition (short form, full name, one sentence, "More" to `/glossary`). Stage titles, section titles, meta and the Notes foot only; never inside a plot; first occurrence per stage; at most three on a stage, otherwise rewrite the copy in words. The Notes foot lists the stage's terms under **Terms**. Registry: `data/glossary/terms.yaml` → Postgres → `/glossary`; the catalogue search returns matching terms above datasets.
  - *Under the frame:* Notes foot first, then Next reading (`<Stage follow={…}>`) below a hairline. Both start level with the stage border. The hairline draws once from the left edge the first time it scrolls into view; type never moves; reduced motion shows it drawn. Lab: `/design-lab/under-stage` (B).
  - *Reference band (foot of the page):* `ReferenceBand` from `@/brand` (`web/src/brand/reference/`), full width under the explorer, on Union with paper type and lavender labels, directly above the site footer. Sections, in order, each left out when empty: **What to know** (plain sentences, no method essays) – **Definitions** (glossary slugs only, resolved from the registry; never a definition in JSX) – **Sources** (publisher – title – release, linked; one sentence on anything the Exchange derived; link to the Data view for coverage and method) – **Cite and reuse** (citation with Copy, licence, CSV when one exists, Data page). No publisher/coverage fact panel and no processing steps here — those live on the Data view. Type uses the brand size tokens only. One per page, rendered by `SectorPage` (`reference` prop) for the open domain. Sources and the citation are built on the server from the catalogue and the domain's declared series (`buildReferences`, `web/src/brand/reference/build.ts`); What to know, terms and the derived-measure note are written per domain in `web/src/brand/reference/copy.ts`. Lab: `/design-lab/beneath`.
  - *Say it once (labels):* a word the reader can already see is not printed again. The controls, the stage bar and the view tab already say the place, sex, age, period and measure the reader chose, so nothing below repeats them.
    - **Chart titles:** the measure, then the unit, at most about eight words (`Life expectancy – years`, `Years in good and poor health`). Add a scope word only when it differs from the controls, and a period only when the chart is one snapshot whose period no control shows (`– 2022–24`). No method words in a title (derived, registrations, ESP 2013, official statistics in development, no interval). Those go in Notes.
    - **Legends and line labels:** only the part that tells lines apart. If every line is the United Kingdom, the legend says `Females`, `Males`; if there is one sex, it names the places. Latest values stay.
    - **Readout card (hover):** the head is the period; rows use the same short names as the legend. Intervals and flags stay as their own labelled row.
    - **Figure strip:** a label of up to three words and one short note, usually just the period. No `United Kingdom – Females, at birth – 2022–24` when the controls say so.
    - **What to know (Reference band):** at most four bullets for the open view, each one or two sentences, and only what changes how a number is read: what it is, a break in the series, a caution. Never a source citation (Sources holds those), never notes about other views, never a build promise (“never added up”, “never spliced”), and never the same point twice. Domain-wide `know` in `reference/copy.ts` holds only what is true of every view and is not already in a stage's notes.
  - *Multi-chart stages:* separate plots with `<section>` + `explorerClasses.stageTitle` (sentence case, weight 400), as in Housing supply Pipeline. Prefer `<h3 className={stageTitle}>` (or `<p>`); do not use a bare heading level without the class — browser bold on `h4`/`h5` is not a brand face. Do not title charts with `.bo-label` “FIG. 1 – …” caps.
  - *View tabs* are joined square rectangles: selected and hover are the same solid ink block, with paper type. No underline tabs, no rounded cards.
  - *View tab labels (locked, 2026-11-25):* sentence case; **Data** always last; place views labelled **Map** (never "Geography" / "Places" / "Explorer"); cost domains put Map second. Plain public words — no jargon tab labels ("Ratio", "Supply machine", "Land explorer"). Housing reference: `web/src/brand/housing/canvas/model.tsx` › `VIEWS`. Keep view **ids** stable when renaming labels.
  - Every state fills the stage at the same size (chart, table, map, in preparation). Derived measures say so in the Notes foot. State lives in the URL. Short ToneGrid / split figures may use stage `size="compact"` so the frame hugs content instead of a 26rem empty well.

  - **Selection is one mark.** A chosen tab, chip, or starting place is solid ink with paper type. Hover is that same solid ink block. Focus is a Signal ring. A chosen row in a long list is an ink rule, not a tinted wash. Nothing selected is faded.
  - *Data tab:* observation / series tables (`explorerClasses.tableGroup` + `stageTitle` + `table`). Reference: Housing Land Data, Energy Generation History/Data. Never a “Ready catalogue records” link list as the body; no `data/...json` paths on screen. Empty Ready → In preparation stage.
  - *Chart vs table (locked, 2026-11-26):* never a Chart | Table toggle on the plot. The instrument draws the chart only (`TimeChart` `showTable` defaults **off**). Exact values live on the explorer **Data** view (observation tables), or — when one figure needs both surfaces — a Chart | Table choice in the outer `ControlRow` / view tabs (Housing Pathways, Ages). No second layout switch inside the figure. Policy **exact registers** stay closed disclosures (`ExactRegister` under a Decision Ledger).
  - *Policy / event domains (locked, Housing is the reference):* every sector uses the same brand module (`web/src/brand/policy/`). Do not fork slabs or invent a parallel dossier.
    - **Timeline** — `DecisionLedger` + `CatalogueDossier` only (electric closed slab → paper open → catalogue card: story left, label/value register right). No Exact Register toggle under the ledger — Housing puts the table on a **Data** tab. Stage title like “{Sector} policy timeline”. Figures: Records / Earliest / Latest. Open card = story + short register + one or two primary sources. **Exchange outlinks and “related charts” live in Notes / Follow**, not a Measured-context list on the card. Linked series are context, never effects. The dossier caveat only appears when a chart is actually under the card.
    - **Promise & delivery** — same ledger slabs; open panel is brand `PromiseVerdict`: pull-quote, then **Promised | Delivered** (Delivered only when a published series matches place, period and unit). Keep the open panel to a reading measure (`max-width` on `.verdict`) — do not stretch a short pledge across the full slab. No Verdict stamp, no editorial score. Optional delivery `TimeChart` under the plate. **Sources, measure notes and related records stay out of the open card** — Notes / Reference band only. Figures: Pledges / With a chart / Open. Stage title: “Promises and what was published against them”.
    - Tab labels: **Timeline** – **Promise & delivery** (– Archive – Data when those exist). Lab: `/design-lab/policy-ledger` Interior 3.

### A new sector (locked)

Housing & Land is the reference page, not a second design. The next sector copies the shell and brings its own questions and series.

**Copy, do not restyle**

| Piece | Where | What it is |
|-------|--------|------------|
| Page | `SectorPage` | Mast, hero plate, sector name on a solid ink strip under the plate. The sector name is the one loud line. Full hero (sector landing) prints the plate in `print`; once a domain is open the hero shrinks to a band in `night` (set in the template, all sectors). |
| Canvas | `Explorer` | Left rail of domains, then crumb, Caslon question, view tabs, figures, controls, stage, source line (`formatSource` grammar above). |
| Charts | `TimeChart`, `RankBars`, `ChangeRows` | Pass data and a form. Ranked bars are solid ink, the same ink as the first line on a time chart. |
| Geography | `InkMap` → `AreaMap`, `RegionMap`, `StationPointMap`, `FieldPointMap`; `WorldChoropleth` | Place-based series use the map stage. Ranked lists may sit beside the map; they do not replace it. See Charts › Geography › Maps. |
| Data | `tableGroup` / Land Data / Generation Data | Observation tables. Catalogue links live in Notes, not as the Data body. |
| Policy | `DecisionLedger`, `CatalogueDossier`, `ExactRegister`, `PromiseVerdict` | Timeline + Promise & delivery. Housing is the reference; one shared module for every sector. |
| State | The URL | `domain`, `view`, and the controls. A shared link opens the same picture. |

Import them from `@/brand`. Wrap the route in `BrandRoot`. Lab: `/design-lab/housing-canvas`.

**Start from configuration.** Every sector except Housing is one entry in `web/src/brand/sector-pages.ts` (name, couplet, hero plate, domains with their catalogue series), served by `SectorTemplate` through the single route `app/[sector]`. A domain shows "In preparation" with its series listed until its stage is drawn. A domain without a drawn rail plate shows a numbered proof tile (dot screen), never another sector's plate.

**Add inside the stage only**

A sector may draw one instrument the template does not have (a map, a cutaway, a process). It still uses this type, these tokens, and the selection mark above. It does not invent a palette, a tab shape, or a chart style. Housing's land map, supply machine, and home cutaway are examples of that, not parts of the shell.

## Interaction and motion

Lab: `/design-lab/housing-canvas`, toggle 5 → **Carriage**. One ink. Hover of a choice is the solid ink block. No fades.

- **Dual scramble** (`web/src/brand/motion/DualScramble.tsx`). Text decodes in two phases: characters arrive left to right as instrument ASCII, then resolve left to right to the real text, in one colour throughout. It is the hover state for tabs, rail labels, place toggles and menu options, and figures run it when their value changes. Triggers: scroll (default), hover, click, load and manual. `ScrambleGroup` staggers a set from one trigger. The stacked-span DOM gives zero layout shift, screen readers get the real text, and with reduced motion it resolves instantly.
- **Ink carriage.** The selection is one solid block that travels between view tabs (GSAP, `power3.inOut`, about 550ms). The rail's 3px bar travels between rows the same way.
- **Loupe.** Hovering a rail row magnifies its plate's halftone around the cursor (the mask scales to 240%; the box stays put).
- **Menus** (`web/src/brand/PrintSelect.tsx`, Base UI). The trigger is a value on a rule with a drawn caret, and goes solid ink when open. The panel is square and ink-ruled. The highlighted option and the selected option are the same solid ink block, with paper type. Base UI handles keyboard, focus and positioning.

## Charts (template for every sector)

One component draws every time series: `TimeChart` in `web/src/brand/instrument/TimeChart.tsx`. Snapshots use `RankBars`. **Geographical data uses the map stage** — never a ranked list alone. Sector pages pass data and a form; they do not restyle charts.

**Pick the form from the data**

| Data | Form | Component / props |
|------|------|-------------------|
| Any level or rate over time — one place or several (price, rent, ratio, annual change) | Clean line; extra places/variants add lines with end labels | `TimeChart` default (`zero` when zero is meaningful, e.g. change) |
| Counts per period (completions, decisions, sales) | Columns | `TimeChart` `kind="bars"` |
| Shares of a whole over time | Stacked share | `TimeChart` `kind="stack"` |
| Sparse annual series (≤60 points) | Line with rings at observations | `TimeChart` `marks` |
| One period across **categories** (industry, tenure, reason, fuel…) | Ranked bars, solid ink | `RankBars` |
| One period across **places** (nations, regions, local authorities, sites) | **Map** — choropleth or points; a ranked list may sit beside it as a secondary reading | `AreaMap` – `RegionMap` – `StationPointMap` – `FieldPointMap` (all on `InkMap`, `web/src/brand/map/`) – `WorldChoropleth` (SVG, world) |
| One headline series and how far places spread around it | Line within a lavender screened range band (e.g. 10th–90th percentile of local authorities); band edges named in the margin, derivation in the source line | `TimeChart` `band={{ lo, hi, loLabel, hiLabel }}` |
| How far each place moved between two periods | Start → latest rows: open ring = first period, ink dot = latest, reference row (e.g. England) on top | `ChangeRows` |
| A two-way table (e.g. income percentile × price percentile) | Grid in five stepped solid tones with a key; dark steps carry paper type; one highlighted reference cell | — (see `WhoCanAfford`) |

**Geography (locked)**

- If the series is about **where** — nations, regions, local authorities, stations, licence blocks, countries of origin — the stage instrument is a **map**.
- Do not substitute `RankBars` (or a plain table) for a Map view. A clickable rank list next to the map is fine; the map is the primary reading. The explorer tab for that view is labelled **Map**.
- Reuse the shared map kit (`InkMap` and the instruments built on it, plus `WorldChoropleth`); do not invent a parallel choropleth or pin style per sector.
- Boundaries and coverage honesty stay in the source line / Notes foot (`Boundaries: …`), never as a separate map chrome system.

**Maps (v1.1, owner-approved 2026-11-17)**

One map surface for place data: `InkMap` (`web/src/brand/map/InkMap.tsx`) — MapLibre over PMTiles. Every UK map draws real geography: coast, rivers, roads and towns, with full-resolution ONS boundaries that stay crisp when zoomed.

- **Tiles.** Three sets, all served by the API at `/tiles/{name}.pmtiles` with byte ranges. Values are joined in the browser by code — tiles never carry statistics.
  - `boundaries` (ONS December 2025: local authorities BFC, English regions BFC, UK countries BGC; layers `lad` – `rgn` – `ctry`, each feature `code` + `name`). Built by `regions.connectors.map_tiles`. Default for Housing and other sectors that need today's councils.
  - `boundaries-2021` (ONS Local Authority Districts, December 2021, BGC generalised 20 m; layer `lad`, each feature `code` + `name`). Built by `regions.connectors.census_2021_tiles`. Used by People › Households for Census 2021 maps, so every published council has a shape. Packs: `regions.census-2021-boundaries-display` and `regions.census-2021-places`.
  - `gb-basemap` (OpenStreetMap via Protomaps, GB + North Sea, zoom ≤ 10, only earth – water – roads – boundaries – places).
- **Ground.** Land is paper. Sea is engraved horizontal hairlines (print, not a tint). Coast ink 70 %. Nation borders dashed ink. Rivers and roads only as you zoom.
- **Areas (choropleth).** Seven stepped solid tones `--bo-tone-0…6`, paper → ink, one band per break, with the legend swatches in the same tones. Borders between areas are knocked out in paper. Roads print in paper through the tones. No data = paper with a hairline slash, never a pale tone.
- **Places (points).** deck.gl over the same map (`web/src/brand/map/sites.ts`). Square marks, area ∝ the published value on one fixed scale. Groups are told apart by print — dots, hatch, cross-hatch, open — never by colour. Marks too small to hold a print print solid.
- **Names.** Geist Mono on a paper tab with an ink hairline (`placeNames`, `areaNames`), never floating on a fill. Town names thin out by zoom.
- **Selection and inspection.** Hover = ink outline. Selected = ink outline over a paper halo (reads on the darkest tone). Compare = Union dash. Readouts use `ReadoutCard`. Tools are the shared + / − / ⌂ / Find set.
- **Gestures.** The page keeps scroll: two fingers (touch) or Ctrl/⌘ + scroll move the map. No rotation, no pitch.
- **Credit.** "© OpenStreetMap contributors" in mono on a paper strip, bottom-right, linked to openstreetmap.org/copyright — the only chrome inside the map. ONS boundaries go in the source line (`Boundaries: ONS December 2025`).
- **World.** `WorldChoropleth` stays SVG (the basemap is UK-only) but follows the same rules: tones, paper borders, no-data countries plain paper.

**Marks**

- **Cohesion:** a chart keeps its form when the reader adds a place, measure or period. Adding a series adds a line; it never switches the fill, the form or the grid.
- **Clean line (direction A):** no decorative contours or baseline fill. Every trace represents observations. Statistical range bands may remain only when supplied with named bounds; they are not decoration. Solid = observed, dotted = provisional, missing periods remain gaps.
- **Readout cards:** use `ReadoutCard` from `@/brand` for chart inspection, following the Tax Machine card: paper ground, ink rule, mono period heading, then labelled value rows. A single series keeps its label. Extra rows describe available data only; missing and provisional values stay explicit. Chart series may carry matching swatches. Keep interaction and placement in the owning chart. Use `placement="inline"` for selected-place records and scenario summaries in normal page flow; preserve map controls, legends and source notes outside the card.
- **Inspection:** shared period guide by pointer, touch or keyboard; unavailable values are explicit. Exact values for a plotted series live on the explorer **Data** view (or an outer Chart | Table control) — never a Chart | Table toggle on the instrument. Series selection belongs to the explorer controls above the chart. The chart displays all selected series together with labels; it does not add a second selector or layout toggle.
- **Comparisons:** never plot applications and dwellings on the same axis. Label units and reporting periods; use separate panels for incompatible measures. Headline figures outside a filtered period must say latest available.

- **Series order — Electric spectrum:** Electric `#0618F5`, Tangerine `#D66B16`, Teal `#00968B`, Rose `#D94E98`, Leaf `#748F12`, Violet `#9061DB`, Cyan `#258DB5`, Coral `#C94E3F`, Gold `#A78508`, Cornflower `#607DAD`, Fern `#4E9168`, Orchid `#AF5488`. The same sequence serves lines, stacks, legends and readout swatches. Assign colours by series identity and retain assignments while the reader adds/removes places. Twelve categories fit before reuse; use a readable legend for dense charts, with full names wrapping. Keep equal 2px lines; end labels remain opt-in for up to five series. All twelve inks have at least 3.4:1 contrast on paper for graphical marks. Use Union/electric for text, never categorical colours. Labels and inspection remain necessary where lines overlap or colours are hard to distinguish.
- **References:** Slate (#5A6072), dashed, only for series explicitly marked as references. An ordinary third series uses Union; national totals are not automatically classified as references.
- **Range bands:** Lavender (#9C9EFF) dot screen only between supplied, matched lower/upper observations. Break bands at missing periods; never fabricate a confidence interval. Lavender is not a line or reading-text colour on paper. Reference and provisional conventions are labelled.

- **Columns:** solid ink; provisional periods in 45° pen hatching. Stack layers follow Electric spectrum, separated by paper hairlines; names and values sit in the open legend and shared readout.
- **Rings:** small open rings at observations only for sparse series (≤60 points); dense series stay a clean line.
- **Latest point:** an open ink ring on the first series' last observation. Latest value and series names live in `SeriesLegend` under the plot so the plot fills the stage. End-of-line leaders (right gutter) are opt-in only — `leaders={true}` — never the default; a reserved empty gutter is what makes charts look shorter than the frame. Labels never sit on the line or the engraving. No Signal red in charts: every mark explains itself.
- **Series key:** line and stack charts use `SeriesLegend` under the plot for names and latest values. Never a bordered card; never in-plot stack tags. Do not patch empty right strips view-by-view — fix `leaders` / `chartMargins` at the instrument.
- **Grid:** solid hairlines in `--bo-ink-10`; zero line and axis in ink. Line language still holds: solid observed, dotted provisional, dashed not observed.
- **Grids:** stepped solid ink mixes (5 steps with a key), not dot density; values are printed in the cells.
  - *Signed grids (owner exception, 2026-12-01, People › Migration lab study 09):* when a grid holds gains and losses, gains step in ink and losses step in Tangerine (`--bo-chart-2`) mixed toward paper at the same tone steps; zero stays paper; the sign is printed in every cell and both ramps sit in the key. Only for signed two-way grids — never a second colour for anything else.
- Never put a plate, dither field or texture inside a plot.

**Motion** (built into `TimeChart` and `RankBars`, on by default; `motion={false}` opts out; helpers in `web/src/brand/instrument/motion.ts`; lab `/design-lab/chart-motion`)

- **Draw on:** the first time a chart is half on screen, lines and stacks are printed left to right by a hairline carriage that reads out the period it passes; the latest ring and end labels appear when it arrives. Columns and ranked bars are set one after another, rising from the baseline, each easing to rest with no overshoot. Once per page view; ranked bars set again when their values change.
- **Retime:** when the period, place or measure changes, the axes travel to the new domain (about 650ms) and the marks stretch with them. The form never changes.
- **Inspect:** no motion. The period guide, its marks and the readout snap to the observation under the pointer or key; never glide the guide or tick a value under it.
- Server render, no JavaScript, printing and reduced motion all show the finished chart. Motion moves marks only: no fades, no texture.

## Rules

1. One ink per surface.
2. Tints are dots, never opacity; maps and two-way grids use stepped solid tones; type is never faded.
3. Text on solid ground; plate treatments are imagery, not themes.
4. Quiet type, one loud line.
5. Marks are measurements; gaps stay visible.
6. Data can draw the art — and then it carries a source line.
7. Geographical data uses the map; ranked bars are for categories, not a substitute for place.
8. Wrap pages in `BrandRoot`; no parallel palettes. Change the identity only by updating this doc and `brand.css` together.

## Migration from v0.2

- Legacy tokens (`--bo-ink`, `--bo-paper`, `--bo-signal`, `--bo-f-display`, `--bo-f-editorial`, `--bo-f-text`, `--sector-*`) are aliased to v1 values; pages render but are not yet redesigned.
- Remove hard-coded hexes left in older components (`#0d1258`, `#f0ede5`, `#b07c2c`, greys) as each page is rebuilt.
- Retire `Penwork`/ASCII imprint pieces from v0.2 in favour of plates; large ASCII motion is under exploration on the identity page, not yet part of v1.

## Source layout (shared template)

`Stage` groups a bordered figure/table with provenance outside the border. `SourceLine` defaults to one quiet row: an expandable “Sources & notes” summary with publisher names and dataset count, plus one “View data” action on the right. Full titles, releases, individual dataset links, coverage and methodology appear inside the disclosure, with aligned labels and natural wrapping. No repeated SOURCE headings or long citation paragraphs in the default view. On narrow screens publisher text wraps below the summary and notes stack. Domains supply metadata to the shared component, not custom layouts. Expanded stages retain the external block.
