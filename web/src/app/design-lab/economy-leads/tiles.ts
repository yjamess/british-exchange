/**
 * World tile map — one square per country, ISO 3166-1 alpha-2 → [column, row], placed roughly
 * where each sits on the globe (schematic, not a projection). Lab only. Covers Britain's main
 * goods partners; partners without a tile are counted in the board's note, never dropped silently.
 */
export const TILE_AT: Record<string, [number, number]> = {
  // North America
  CA: [2, 1], US: [2, 2], MX: [1, 3],
  // Central America & Caribbean
  GT: [1, 4], CU: [3, 4], DO: [4, 4], PA: [2, 5], JM: [3, 5], TT: [4, 5],
  // South America
  CO: [2, 6], VE: [3, 6], EC: [1, 7], PE: [2, 7], BR: [3, 7], BO: [2, 8], PY: [3, 8], CL: [1, 9], AR: [2, 9], UY: [3, 9],
  // Northern Europe
  IS: [6, 0], NO: [8, 0], SE: [9, 0], FI: [10, 0],
  IE: [6, 1], GB: [7, 1], DK: [8, 1], EE: [10, 1], RU: [12, 1],
  NL: [7, 2], DE: [8, 2], PL: [9, 2], LV: [10, 2],
  BE: [7, 3], CZ: [8, 3], SK: [9, 3], LT: [10, 3], BY: [11, 3],
  LU: [6, 3], FR: [7, 4], CH: [8, 4], AT: [9, 4], HU: [10, 4], UA: [11, 4],
  PT: [5, 5], ES: [6, 5], IT: [8, 5], SI: [9, 5], HR: [10, 5], RO: [11, 5],
  MT: [8, 6], RS: [10, 6], BG: [11, 6], GR: [10, 7], CY: [12, 7], TR: [12, 6],
  // Caucasus & Central Asia
  GE: [13, 5], AZ: [14, 5], KZ: [15, 4],
  // Middle East
  IL: [11, 8], JO: [12, 8], IQ: [13, 8], IR: [14, 8],
  SA: [12, 9], KW: [13, 9], QA: [14, 9], AE: [15, 9], OM: [15, 10], BH: [14, 10],
  // Africa
  MA: [6, 8], DZ: [7, 8], TN: [8, 8], LY: [9, 8], EG: [10, 8],
  SN: [5, 9], GH: [6, 9], NG: [7, 9], CM: [8, 9], SD: [9, 9], ET: [10, 9],
  CI: [6, 10], CD: [8, 10], KE: [10, 10], TZ: [9, 10],
  AO: [8, 11], ZM: [9, 11], MZ: [10, 11], MU: [11, 11],
  NA: [8, 12], ZA: [9, 12],
  // South Asia
  PK: [15, 8], NP: [16, 7], IN: [16, 8], BD: [17, 8], LK: [16, 9],
  // East Asia
  MN: [18, 4], KP: [19, 4], CN: [18, 5], KR: [19, 5], JP: [20, 5],
  HK: [18, 6], TW: [19, 6],
  // South-East Asia
  MM: [17, 9], TH: [18, 9], VN: [19, 9], KH: [18, 10], PH: [20, 9],
  MY: [18, 11], SG: [19, 11], ID: [20, 11],
  // Oceania
  PG: [21, 11], AU: [20, 12], NZ: [22, 12],
};
