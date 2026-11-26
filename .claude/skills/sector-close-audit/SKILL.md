---
name: sector-close-audit
description: >-
  End-of-sector audit for a British Exchange sector explorer (Housing, Energy, Economy,
  People…) before the owner closes it. Runs one read-only auditor per domain that checks
  every tab's figures against the live API, plus dates, units, notes, source lines,
  number formatting, data honesty, off-brand marks and type/lint. Then it merges the
  reports into one ranked list and fixes it in three passes. Use when the owner says
  "check all the tabs before I close <sector>", "audit the figures and annotations",
  "the usual close-down check", or invokes /sector-close-audit. Not a redesign.
license: MIT
version: 1.0.0
---

# Sector close audit

A technical and annotation check of every tab in one sector, done **before the owner closes it**.
It does not redesign anything. The audit itself is read-only; fixes come afterwards in passes the
owner approves.

This is **not** `.cursor/skills/structural-consistency-audit` (shell, controls and layout against
served data). That skill asks whether the page is built right; this one asks whether **what the
page says is true**: the figures, periods, units, notes and sources. When the owner wants both,
run the structural audit after pass 2.

## 0. Before starting

1. Re-read `.cursor/rules/explorer-stage.mdc` and `docs/visual-identity.md` (Explorer, Charts,
   Rules). They change. The auditors check against them.
2. List the sector's domains and tab ids from the sector's `VIEWS` (Housing:
   `web/src/brand/housing/canvas/model.tsx`). One auditor per domain.
3. Check both servers answer: web `curl -s -o /dev/null -w "%{http_code} %{time_total}\n" http://localhost:3000/<sector>`
   and API `curl http://localhost:8000/health`. If they're down, tell the owner. Never
   start or stop them yourself.
4. Run `cd web && npx tsc --noEmit -p .` once and note the errors that were already there
   (e.g. `PopulationCanvas.tsx`). Auditors are told to ignore those.

## 1. Audit: one read-only auditor per domain, in parallel

Spawn one `general-purpose` agent per domain in **one message**, in the background, using
[auditor-prompt.md](auditor-prompt.md). Fill in the sector, domain, tab ids, URL params, the
code paths for that domain, and any risks you already know about.

Lessons from the Housing close (2026-11-26):

- **No browsers in the auditors.** Ten Playwright runs against `next dev` took the server
  down: 35 headless browsers, 90 s+ per page, every auditor timed out. Auditors work from code,
  the API at :8000, tsc and eslint only. **You** run one sequential browser pass at the end
  (§4).
- Tell auditors never to kill processes by name (`pkill -f shot.py`). They share the
  scratchpad, and one auditor killed another's run that way.
- Each auditor writes scripts only to `<scratchpad>/audit-<domain>/`.
- Ask for **verified findings only**, each with severity (bug / annotation / nit), file:line,
  evidence (actual vs expected, API numbers) and a one-line fix, under ~600 words. Ask them to
  name the tabs that are clean.

When a report arrives, keep it; don't relay each one. Give the owner a one-line count
("6 of 10 in") only when they ask or a notice arrives.

## 2. Merge into one ranked list

Once every report is in, write **one** summary for the owner. Don't paste the ten reports.

1. **Wrong or misleading numbers.** Values that disagree with the API, periods or units that
   are wrong, partial periods shown as full, provisional data drawn solid or unmarked, shares
   above 100%, figures that ignore the stage's controls, dates typed into code that will go
   stale, links that 404. A table works well here (domain | problem).
2. **Patterns that repeat across domains.** The same fault in several domains is one fix
   pattern: figure strips that ignore menus, provisional marks, source-line grammar, table
   codes on screen, instruction or method sentences in stage bodies, middots and em dashes,
   title-case titles, hyphen-minus signs.
3. **Off-brand or structural.** Circles, raw-SVG maps, fades, extra colours, forked shared
   components. These are rebuilds, so the owner decides each one.
4. **Nits.** Give a count and the kinds only: dead code, `?? 0` that should be "—", partial
   tables.

Also say what was **not** checked (e.g. the browser console) and propose the three passes
below. Ask before fixing.

## 3. Fix in three passes (owner approves each)

**Pass 1: numbers (do it yourself, in order).** Most fixes touch the sector's shared
`model.tsx` and canvas file, so do them sequentially rather than in parallel. Fix in code,
never by faking data. Data problems (e.g. implausible hectares from councils) get withheld
with a code comment and are reported to the data owner. Don't invent a correction.

**Pass 2: shared patterns (parallel fixers).**

1. First, make every shared change yourself, so all domains fix things the same way:
   - formatters (true minus in `fmt.count`, `fmt.countCompact`, `fmt.countSigned`, `fmt.pctSigned`, `fmt.gbpCompact`);
   - `SourceLine` and `formatSource` grammar;
   - a `prov(pt)` helper for " – provisional";
   - the strip rule: follow the stage's controls, or say "latest available".
2. Then spawn one fixer per domain with [fixer-prompt.md](fixer-prompt.md), each given only its
   own domain's findings.
3. **Concurrency rule:** fixers may edit their own domain folder freely. In shared files
   (`model.tsx`, the canvas, `terms.ts`, `load.ts`, atlas helpers) they may only make exact-string
   Edit-tool replacements, re-Reading and retrying on conflict. Never python, sed or Write, which
   would overwrite another fixer's edits. Anyone adding a field to the shared `Controls` type must
   re-Read and merge.
4. No browser, no data pushes and no commits from fixers.

**Pass 3: off-brand and structural.** One decision per item from the owner (e.g. rebuild a
raw-SVG map on InkMap, replace circle marks with squares, swap a forked verdict panel for the
shared `PromiseVerdict`). Follow `exchange-domain-view` for any rebuild.

### Data fixes

Packs live in Supabase Storage (`bx-data-archive`), served by `/packs/{id}`. The API reads
local `data/` first, then Storage. To fix a pack file:

1. If the file isn't local, `uv run python -m britain_exchange.archive_data pull <path>`.
2. Edit it and validate the JSON.
3. Push with `uv run python -m britain_exchange.archive_data push <path>`. This verifies the
   checksum and **deletes the local copy**.
4. Confirm the change in `curl http://localhost:8000/packs/<id>`.

Tell the owner which pack you pushed. Observation series go through the sector connector and
`britain_exchange.load_ready`, never hand edits.

## 4. Verify

- `npx tsc --noEmit -p .` should show only the errors noted in §0.
- `npx eslint` on every touched file should show no new warnings.
- One **sequential** Playwright pass over the changed tabs, run in the background:
  - Use `uv run --with playwright python check.py` (chromium is cached; the owner uses Arc,
    so never use the Chrome tools).
  - Load with `wait_until="load"` and a 300 s timeout, wait about 9 s, then read
    `page.inner_text("main")` and collect console errors.
  - Template: [check.py](check.py).
- Read the extracted text for the fixed figures and titles, not only the error count.
- Report to the owner what changed, what was verified, what was skipped and why, which data
  fixes are still needed, and the pass 3 decisions waiting.

## 5. Do not

- Redesign while auditing, or put a pass 3 item into pass 1 or 2.
- Let auditors or fixers run browsers in parallel.
- Change shared components that other sectors use (`SourceLine`, `FigureRecord`,
  `ReadoutCard`, `fmt`) without checking every caller's output still reads correctly. Prefer
  fixing at the sector call site.
- Push data, commit, or open a PR unless the owner asks.
