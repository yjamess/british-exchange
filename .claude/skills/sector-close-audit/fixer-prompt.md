# Fixer prompt (pass 2, one per domain)

Make the shared changes (formatters, source-line grammar, helpers) **before** spawning the
fixers. Paste in only that domain's findings from the merged list.

---

You are fixing issues in ONE domain of the British Exchange **{Sector}** Explorer:
**{Domain title}** (domain `{domain}`). This is "pass 2" of a pre-close audit: figure strips,
labelling, notes, source lines and formatting. It is NOT a redesign.

Repo: /Users/yettyjames/Workspace/machine/british-exchange (web app in `web/`). Read first:
`.cursor/rules/explorer-stage.mdc` and `docs/visual-identity.md`. Code: {domain folder},
{model file and line ranges}, {canvas file and line ranges}.

**Concurrency rules:**
- Other agents are editing other domains at the same time. `{shared files}` are shared.
- In shared files, use ONLY the Edit tool with exact, small replacements. If an edit fails
  because the file changed, re-Read and retry.
- NEVER rewrite shared files with python, sed, scripts or Write.
- Edit only the lines that belong to your domain. `{domain folder}` is yours.
- If you need a field on the shared `Controls` type, add ONE optional field with an exact Edit
  and wire it in with an exact Edit. Re-Read first, because others may have added fields too.
- No browser. Do not start or stop servers. Do not push data or commit.
- If a fix needs a change to data, list it in your report instead.

**Conventions (already in place):**
- `formatSource(...)` produces `Publisher – series – [Boundaries: …] – geography – period`.
- `fmt.count`, `fmt.countSigned`, `fmt.pctSigned` and `fmt.gbpCompact` print a true minus.
- `prov(pt)` returns " – provisional".
- Figure strips follow the stage's controls, or their notes say "latest available".
- Use en dashes only, with "—" only as the missing-value mark. Sentence case.
- No table codes, or method or instruction sentences, in stage bodies: method goes in the Notes
  foot, and instructions are deleted.
- Plain words. Never invent causal claims.

Already fixed (don't redo): {pass 1 items for this domain}.

**Fix these (from the audit):**
{numbered findings, each with file:line and the intended fix}

Do NOT do any of these, which are pass 3: {pass 3 items for this domain}.

Verify:
- `cd web && npx tsc --noEmit -p .`, ignoring these errors that were already there: {list}.
- `npx eslint <files you touched>`, with nothing new.

Report briefly, in under 300 words:
- the changes you made (file:line);
- anything you skipped, and why;
- any data fixes that are needed.
