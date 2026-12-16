/** Publisher names, shortened the same way on every stage foot, reference band and catalogue filter. */

const PUBLISHER_SHORT: Record<string, string> = {
  "Office for National Statistics": "ONS",
  "Ministry of Housing, Communities and Local Government": "MHCLG",
  "Ministry of Housing, Communities & Local Government": "MHCLG",
  "Department for Work and Pensions": "DWP",
  "National Records of Scotland": "NRS",
  "Northern Ireland Statistics and Research Agency": "NISRA",
  "Office for Health Improvement and Disparities": "OHID",
  "HM Revenue & Customs": "HMRC",
  "HM Revenue and Customs": "HMRC",
  "UK Debt Management Office": "DMO",
};

/**
 * A publisher named the same way everywhere, however its manifest spells it:
 * "Office for National Statistics (ONS), published through Nomis" → "ONS".
 * Drops the channel ("via Nomis") and asides in brackets, except a "derived" note.
 * Each part of a joint publisher ("HM Land Registry / ONS") is shortened on its own.
 */
export function shortPublisher(publisher: string): string {
  return publisher
    .split(/\s*([/;])\s*/)
    .map((part, i) =>
      i % 2 === 1
        ? part === "/" ? " / " : "; "
        : (() => {
            const bare = part
              .replace(/,?\s*(published through|via) Nomis\b/i, "")
              .replace(/\s*\((?![^)]*derived)[^)]*(\)|$)/g, "")
              .trim();
            return PUBLISHER_SHORT[bare] ?? bare;
          })(),
    )
    .join("");
}
