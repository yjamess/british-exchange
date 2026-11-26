/**
 * Hand-written ReferenceBand copy, per sector route and domain id.
 *
 * - `know`: plain sentences a reader needs before trusting the domain's figures. Public
 *   copy: no jargon, no method essays, no causes. Each sentence must be true of the
 *   published series (check the manifest and the publisher's notes).
 * - `terms`: glossary slugs (data/glossary/terms.yaml). Never definitions.
 * - `sourcesNote`: one sentence on anything the Exchange derived from the sources.
 *
 * Sources and the citation are filled from the catalogue automatically (build.ts).
 * Sector agents add their domains here; the band shows only what exists.
 */

export type ReferenceCopy = { know?: string[]; terms?: string[]; sourcesNote?: string };

export const REFERENCE_COPY: Record<string, Record<string, ReferenceCopy>> = {
  economy: {},
  energy: {},
  housing: {},
  people: {},
};
