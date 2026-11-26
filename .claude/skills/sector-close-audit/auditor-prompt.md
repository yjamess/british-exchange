# Auditor prompt (one per domain)

Fill in each `{…}` slot, then send it as the `prompt` of a background `general-purpose` agent.
Spawn all the domains in one message.

---

You are auditing ONE domain of the British Exchange **{Sector}** Explorer before the owner
closes the sector: **{Domain title}** (domain id `{domain}`; tabs/view ids: {id "Label", …}).
This is a technical and annotation audit, NOT a redesign. **Do not edit any files.** Report
findings only.

Repo: /Users/yettyjames/Workspace/machine/british-exchange. Web app in `web/` (Next.js). The dev
server runs at http://localhost:3000 (`/{sector-path}?domain={domain}&view=<view id>`; extra URL
params: {params, or "read the canvas file"}). API (FastAPI over Supabase) at
http://localhost:8000: `/indicators/{id}/observations`, `/indicators/{id}`, `/packs/{id}`,
`/glossary`. Do not start/stop servers.

**Do not use a browser.** The dev server cannot take ten auditors loading pages at once, so
check from code + API + tsc/eslint only, and say "browser console not checked" in your report.
Never kill processes by name. Put any scripts in
`{scratchpad}/audit-{domain}/`.

Read first: `.cursor/rules/explorer-stage.mdc` and `docs/visual-identity.md` (Explorer, Charts,
Rules). These are the rules to check against. Code: {model file — VIEWS, stage titles,
`figuresFor` case}, {canvas file — controls, Stage titles, foot wiring}, {loader}, and the
domain's components: {paths}. {Known risks for this domain, e.g. "applications vs dwellings on
one axis; FY vs calendar year; partial years".}

For EVERY tab check:
1. **Figure strip (3 figures):**
   - Spot-check each value against the API for the latest period.
   - The note's period must match the value's period.
   - No hard-coded dates or values that will go stale.
   - Units are right.
   - The strip matches what the stage shows, follows the stage's controls or says "latest
     available", and marks provisional periods.
2. **Titles and meta:** sentence case, en-dash "–" separators, correct geography, period and
   unit, no stale dates.
3. **Notes foot:**
   - Exactly one per stage.
   - Source line follows `Publisher – series – geography – period` (no middots, no "MHCLG Live
     Table 104").
   - Method claims are true for the code.
   - No method, caveat or instruction sentences inside the stage body.
   - No jargon or table codes on screen outside the source line.
   - Term markers: at most 3 per stage, never inside a plot.
4. **Number formatting:** thousands separators, true minus "−" (e.g. −£4.8m, not £-4.8m),
   consistent decimals, % vs pp, sensible compact forms, "—" or "Not published" for missing
   values (not 0).
5. **Data honesty:**
   - Missing periods are gaps, not zeros.
   - Partial periods are marked or left out.
   - Stock vs flow is never added or shared on one axis.
   - Derived figures are labelled.
   - Controls only offer options that exist.
   - Empty states use EmptyStage.
   - Geography views are real maps.
   - Shares are no more than 100%.
   - Links resolve (spot-check with curl).
6. **Technical:**
   - Run `cd web && npx tsc --noEmit -p .`, filtered to this domain's files.
   - Run `npx eslint <domain files>`.
   - Ignore the errors that were already there: {list}.
7. **Off-brand:**
   - `<circle>` marks in custom instruments (the owner considers circles off brand).
   - Opacity or fades.
   - Hard-coded hex colours or extra palettes.
   - Forks of shared components.

Output: a concise report grouped by tab. For each finding give:
- severity (bug / annotation / nit)
- file:line
- what's wrong
- evidence (actual vs expected, with API numbers)
- a one-line fix

Name the tabs that are clean. Keep it under ~600 words, with verified findings only.
