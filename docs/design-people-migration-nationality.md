# Design — People › Migration › Nationalities, grants by nationality, Earlier records

**Work plan:** PE-G3-02B · **Owner:** Orchestrator (UI) · **Date:** 2026-12-01 (rev. 3 — no map for nationality; Earlier records split by grouping)
**Data kickoff:** [agent-kickoff-people-02-nationality.md](agent-kickoff-people-02-nationality.md)
**Canvas:** `web/src/brand/people/MigrationCanvas.tsx` (extend it; no new canvas, no new CSS module)
**Rules:** [visual-identity.md](visual-identity.md) · `.cursor/rules/explorer-stage.mdc` · skill `exchange-domain-view`

This is the functional spec for the nationality slices; Claude holds the design for the rest of Migration (owner decision, 2026-12-01). It is still the Explorer shell: view tabs → figure strip → controls → stage → one Notes foot. No new instrument is needed: every panel is an existing one (`RankBars`, `ChangeRows`, `TimeChart`, `ReadoutCard`). **No map anywhere in this slice** (see the decision under §2a).

---

## 1. Tabs — six plus Data (owner-approved)

| Tab (public label) | View id | Change | Question |
| --- | --- | --- | --- |
| International | `ledger` | **Unchanged** | How many arrive and leave? Ledger, uncertainty band, reason and age as menu options |
| **Nationalities** | `nationalities` (new) | New | Who moves, by nationality? Top-ten board + three counts |
| Within Britain | `journeys` | Unchanged | Where do people move within England and Wales? |
| Residents | `residents` | Unchanged | Who lives here now? Census stocks |
| Visas and asylum | `routes` | **Adds** a By nationality breakdown | What does the Home Office record, and for whom? |
| **Earlier records** | `history` (new) | New | What did the old survey say, 1991–2019? One total line, or either published grouping |
| Data | `data` | Adds series (§5) | Exact values |

Existing ids do not change, so every share link keeps working. Data stays last.

**Label notes (owner call, recorded):**
- *Nationalities* is not "Map" as the explorer rule asks for place views, and it is not a place view at all: a nationality is the citizenship a person holds, not a place. The tab has no map, so the Geography rule does not apply to it.
- *Earlier records*, not "Before 2019": Table 2.02 includes 2019, so "before 2019" would be wrong. "Before 2020" is correct but invites arithmetic; "Earlier records" is plain and exact.

**International stays as it is**, including its existing By nationality breakdown (British / EU+ / Non-EU+ totals from Table 1) and its `nat` link. That breakdown filters the ledger itself; moving it would break links for no gain. The top-ten detail and every country name live only on Nationalities (the one place nationality and country names meet).

---

## 2. Nationalities (`view=nationalities`)

One tab, two pictures, chosen by an **outer** `Show` control: **Board | Three counts**. (Same pattern as Housing's Chart | Table choice: an outer control, never a toggle inside a figure.)

### 2a. Board (`nshow=board`, default)

**Decision (owner, rev. 3): ranked bars, not a map.** A nationality is the citizenship a person holds. It is not where they travelled from, and not their country of birth. A shaded India reads as "this many people came from India", which no table here says. A map's only job is to say *where*, so it is the wrong instrument. Ranked bars show *how many*, in published order, labelled with the publisher's **nationality** name ("Indian", not "India"). A country tile grid was considered and rejected for now: it needs a new instrument and still invites the same reading. Logged as a deferral.

**Controls (outer ControlRow; each offers only what exists):**

| Control | Options | Shown when |
| --- | --- | --- |
| Show | Board · Three counts | always |
| Flow | Immigration · Emigration | always (never Net) |
| Group | Non-EU+ · EU+ visa holders · EU settled status | always |
| Reason | All reasons · Work · Study · Other | Group publishes it (EU settled: hidden, total only) |
| Period | YE Jun 2022 … YE Jun 2026 | always |
| Reset | — | always |

No "All groups" option and no Net. Three groups, three scales, one at a time (§6).

**Stage body (`s.stack` of `s.panel`):**
1. **Ranked list (the stage)** — `RankBars` with `onSelect`, labelled with the nationality name, order **fixed to the YE Jun 2026 ranking of that table** whatever Period is chosen, so the board cannot re-rank. The ten are chosen **per table** (group + flow): immigration and emigration lists can differ (non-EU+: Nepalese only in immigration, Canadian only in emigration), so changing Flow changes the list. Click selects a nationality (shared with Three counts). Title: `Immigration – Non-EU+ – all reasons – by nationality, in YE Jun 2026 order – YE Jun 2026 provisional – United Kingdom – persons`.
2. **Since YE Jun 2022** — `ChangeRows` YE Jun 2022 → latest in the same fixed order; `toLabel` = `YE Jun 2026 provisional`.

**Meta:** `Top ten at YE Jun 2026 · Non-EU+ · United Kingdom`.
**FigureStrip (published values only):** `Largest` (nationality, value, period) · `Second largest` · `Nationalities listed` (`10`, note `Ranked at YE Jun 2026`).
**No "not drawable" case.** Every published nationality, including non-countries such as "Stateless" or "Refugee", is a row in the list. The ISO3 code is used only to join the Three counts view, never to draw.

### 2b. Three counts (`nshow=counts`)

Three different measures, three panels, **never on one axis, never added, subtracted or turned into a rate.**

**Controls:** Show · `Nationality` (crosswalk rows present in at least one source, listed by nationality name; the Census panel is matched by the crosswalk's country name, and the match is stated in its title. A source that lacks the match shows "Not published", the choice never disappears) · `Route` (grants panel) · Reset. The crosswalk is read from the cloud (`GET /reference/nationality-crosswalk`).

**FigureStrip = the three counts**, each with its own measure and unit so they cannot be read as one thing:

| Label | Value | Note |
| --- | --- | --- |
| Immigration estimate | e.g. `135k` | `YE Jun 2026 · people · ONS` |
| Visas granted | e.g. `210k` | `YE Sep 2026 · grants · Home Office` |
| Born there, living here | e.g. `920k` | `Census 2021 · England and Wales` |

**Body, one `s.panel` each, own `stageTitle` and unit, in this order:**
1. `Immigration and emigration – Indian nationals – YE Jun 2022 to YE Jun 2026 – persons` — `TimeChart` with `marks`, two lines, **no net line**, provisional point dotted.
2. `Visas granted – Indian nationals – year ending September – grants` — `TimeChart` columns.
3. `Born in India – usual residents – England and Wales – Census Day 2021` — inline `ReadoutCard placement="inline"` (a single date is not a time series): `Residents born there`, `Share of all residents`, `Coverage: England and Wales`. This is country of birth, so it is the only panel titled with the country name, and it says so.

In panel 1 the two lines are independent: a nationality in one flow's top ten but not the other's (e.g. Nepalese) draws one line and says so in the legend; it never plots a zero. A missing panel uses `EmptyStage label="Not published"` with one plain sentence ("Indian nationals are not in the ONS top ten for this group." / "Census 2021 does not name this country in its detailed table."). Never blank, never zero.

---

## 3. Visas and asylum › By nationality (`routes`, `hobreak=nationality`)

Adds a **Breakdown** menu to the existing view: `Totals` (today's chart, default) · `By nationality`.

By nationality (visas only for now): Route narrows to the visa routes that exist (All · Work · Study · Family · Other); Period keeps `Year ending September | Calendar year`. Body mirrors the Nationalities board, **with no map** (same decision as §2a: a visa grant to a nationality is not a place): `RankBars` labelled with the Home Office nationality name (top ten by the selected period, then an "All other nationalities" reference row), then `ChangeRows` first → latest. Titles say `grants`, never `people`. Selection is shared (`country`, an ISO3 code used only to join Three counts).

Asylum claims by nationality is a **separate later indicator**; when it lands it is one more option on this same menu. No design change.

FigureStrip and Notes keep the view's current wording (administrative events, not LTIM).

---

## 4. Earlier records (`view=history`)

Its own tab **because of the method break**: inside International the two lines would invite joining.

**Why one line is not enough (rev. 3).** ONS Table 2.02 is **two classifications**, not one long series: *earlier groups* (EU · Commonwealth · Other foreign, 1991–2015) and *current groups* (EU · Other Europe · Asia · Rest of the World, 2004–2019). They overlap in 2004–2015 and their group names do not match ("Commonwealth" has no counterpart in the current table). A single group line over 1991–2019 would join two different things. So **one chart shows one classification, never a spliced group line.**

The one exception is the **total**. "All countries" is the same number in both tables wherever both publish it (all 152 overlapping cells match: flows, bounds, revisions, UK and England and Wales), so the total can be one continuous line. It is the only continuous line on this tab.

**Controls (outer ControlRow, each offers only what exists):**

| Control | Options | Shown when |
| --- | --- | --- |
| Flow | Immigration · Emigration · Net | always |
| Grouping | **All countries, 1991–2019** (default) · Current groups, 2004–2019 · Earlier groups, 1991–2015 | always |
| Group | the groups of the chosen grouping, with their published names | Grouping is not All countries |
| Reset | — | always |

Default is All countries because it is the only view that covers the whole tab question ("1991–2019") without joining anything.

**Stage body (`s.stack` of `s.panel`):**
1. `Survey estimates – {All countries | group} – {grouping label} – United Kingdom – {first} to {last} – persons` — `TimeChart` annual line with `band` from the published ±95% half-width (value ± half-width, lavender dot screen, broken at missing years, never fabricated). The interval covers the survey component only. **One classification per chart.** Under All countries the line is drawn from the earlier table 1991–2015 and the current table 2016–2019; a **seam mark at 2016** (`marks`) is labelled `Earlier table ends · same values 2004–2015`. The line ends at 2019; nothing from the admin series is drawn here.
2. `Change by group – {grouping label} – {first} to {last}` — `ChangeRows` first → last year across the published groups **of that grouping only**. Not shown under All countries (one line has no rows to compare).

**Stated on the stage, not hidden:**
- Group names are the publisher's, never renamed to match across groupings.
- Group membership is as at the time of migration; the EU group in the earlier table does not list all its parts (published as incomplete), so its children are never summed to it.
- Net, 2001–2011: the 2011 Census revised UK net; the groups sum to the **original** net, which is what is drawn. The revised figure has no interval and appears in the figure note only.
- Emigration is a positive count; net is signed.

**FigureStrip:** `Last year published` (`2019` current table · `2015` earlier table; note `Survey discontinued`) · `Immigration {last year}` (interval in the note) · `Net {last year}`.
**Follow (`Stage follow`):** one link to International for the current series.
**No historical map in v1.** The table is country *groups* (EU15, EU8, Commonwealth groupings…); colouring member countries by a group value reads as a per-country figure, and the same rule as §2a applies. Logged as a deferral.

**How the data loads (cloud).** Two `GET /indicators/{id}/observations` calls, selected with `series=LTIM-2.02-new` or `LTIM-2.02-old`; the group is the `category` (`all`, `eu`, `asia`, `commonwealth`, …); flow, area, bound and revision are note fields. The UI never merges the two series except `category=all`.

---

## 5. Data tab additions

New `DATA_SERIES`, each a `tableGroup` + `stageTitle` + `table`: `LTIM by nationality – top ten` · `Home Office visas by nationality` · `Census country of birth (detailed)` · `LTIM earlier records – current groups (2004–2019)` · `LTIM earlier records – earlier groups (1991–2015)` (two series, never one table) · `Nationality name matches` (the crosswalk, read from `/reference/nationality-crosswalk`, so the match is inspectable).

---

## 6. Honesty rules the UI enforces

| Rule | Where it shows |
| --- | --- |
| The ten are fixed at YE Jun 2026 ranking | Fixed list order; meta `Top ten at YE Jun 2026`; Notes |
| Nationality is not a place | No map; ranked bars labelled with nationality names; the country name appears only on the country-of-birth panel |
| Three groups are published separately, never merged into a top 20 | No "all" option; one scale per list |
| Two Table 2.02 classifications are never joined | Earlier records: one grouping per chart; only the "All countries" total is continuous, with a seam mark |
| No net by nationality | Net never offered; immigration and emigration are separate |
| Grants, claims and people are different units | Titles say `grants` / `people`; visas never "people" |
| Nationality ≠ country of birth ≠ visa grant | Three-counts labels; Notes |
| Census row is England and Wales 2021 | Panel title and ReadoutCard coverage row |
| Survey series is discontinued and not joined to admin LTIM | Own tab; line ends 2019; figure note; Notes |

**No explanatory paragraphs in the page body** (explorer rule). These live in titles, meta, figure notes and the single Notes foot (`FigureRecord`), which the sector page republishes in the Reference band. Terms (`nationality`, `country of birth`, `EU+`, `EU settled status`, `ltim`) get `<Term>` markers in stage titles only, at most three per stage; new ones are rows in `data/glossary/terms.yaml`.

---

## 7. State, URL, states, layout

**URL keys** (added to `sync()` and Reset): `view=nationalities|history` · Nationalities: `nshow=board|counts` · `nflow=imm|emi` · `ngroup=non_eu_plus|eu_plus_visa|eu_settled` · `nreason=all|work|study|other` · `nperiod` · `country=<ISO3>` (shared with the Visas breakdown) · Visas: `hobreak=totals|nationality` (existing `route`, `period`) · Earlier records: `hflow=imm|emi|net` · `hgrouping=all|current|earlier` · `hgroup=<category>` (only with a grouping that has groups). Unknown values fall back to defaults with the canvas's `asX()` pattern. Defaults: Board · Immigration · Non-EU+ · All reasons · YE Jun 2026 · no country selected · Earlier records: Immigration · All countries.

**States:** `EmptyStage` for loading/empty ("Not available" until cloud; "In preparation" on Data); each missing source says which one. Selection = solid ink; focus = Signal ring; hover = same solid block; no fades.

**Layout:** panels `width:100%; min-width:0`. Narrow screens: ControlRow wraps, panels stack, ranked rows are real buttons with keyboard focus. Check mobile and desktop against the Within Britain tab before sign-off.

---

## 8. What the UI needs from the data (see kickoff)

Observations carry `key=value` dims in `notes` like the other People indicators: `nationality`, `nationality_group`, `iso3`, `flow`, `reason`, `rank_ye_jun_2026`, `period_type`. The crosswalk is a small reference table, not an indicator. It is in Supabase (`nationality_crosswalk`, migration 012, RLS on) and served at `GET /reference/nationality-crosswalk[?source=ltim|home_office]` (244 rows: 25 ONS, 219 Home Office; six have a null `iso3`). The view must read it from the API, never from `data/people/reference/`. Nothing is Ready for UI until it loads from Supabase with no local file.

## 9. Build gates

| Slice | UI | Waits for |
| --- | --- | --- |
| 1 | Nationalities › Board | PE-G2-02O Ready + Validation |
| 2 | Visas and asylum › By nationality | PE-G2-02P Ready + Validation |
| 3 | Nationalities › Three counts | PE-G2-02Q (TS012 + crosswalk) Ready + Validation, plus slices 1–2. **Crosswalk in the cloud: done** |
| 4 | Earlier records | PE-G2-02R Ready + Validation |

Each slice: `npx tsc --noEmit -p .` and `npx eslint` in `web/`, plus a screenshot beside the Within Britain tab.
