/**
 * Compact People chart feet — publisher – series only (Economy / Housing pattern).
 * Geography, dates and method sit in figure labels and Notes.
 */

export function peopleSource(publisherSeries: string): string {
  return publisherSeries.trim();
}

export const PEOPLE_SOURCE = {
  ukPopulation: "ONS – UK mid-year population estimates",
  nations: "ONS – Mid-year population estimates by UK nation",
  ageStructure: "ONS – Mid-year population estimates by age and sex (MYEB1)",
  subnational: "ONS – Mid-year population estimates by local authority (MYE / MYEB)",
} as const;
