/**
 * Small Node checks for the pure Households helpers (no bundler).
 *
 * households-model.ts has two runtime imports (`toT`, `fmt`). Health's model stays
 * type-only so it loads as-is; here we swap those two for tiny stubs, then transpile
 * with TypeScript the same way scripts/health-model.test.mjs does.
 * https://nodejs.org/api/test.html
 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import ts from "typescript";

const sourceUrl = new URL("../src/brand/people/households-model.ts", import.meta.url);
let source = await readFile(sourceUrl, "utf8");
// Drop type-only imports (tsc would erase them anyway) and stub the two runtime helpers.
source = source
  .replace(/import type \{ Observation \} from "@\/lib\/api";\n/, "")
  .replace(/import \{ toT, type Pt \} from "\.\.\/data";\n/, "")
  .replace(/import \{ fmt \} from "\.\.\/data";\n/, "")
  .replace(/import type \{ ChartSeries \} from "\.\.\/instrument\/TimeChart";\n/, "");
source = `
const toT = (iso) => {
  const [y, m] = iso.split("-").map(Number);
  return (y ?? 0) + ((m ?? 1) - 1) / 12;
};
const fmt = {
  count(v) {
    const r = Math.round(v);
    return r < 0 ? \`−\${Math.abs(r).toLocaleString("en-GB")}\` : r.toLocaleString("en-GB");
  },
};
${source}
`;

const { outputText } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
});
const m = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString("base64")}`);

/** Minimal observation for ratio/share helpers. */
function obs(year, value, notes = "") {
  return {
    period_start: `${year}-01-01`,
    period_end: `${year}-12-31`,
    geography_code: "K02000001",
    geography_label: "United Kingdom",
    value,
    unit: "people",
    observation_status: "final",
    source_version: "",
    notes,
  };
}

test("fmtPeopleCompact keeps one decimal under 10,000 (N-01 / civil partnerships)", () => {
  // 7,547 used to print as "8k"; one decimal keeps the figure honest.
  assert.equal(m.fmtPeopleCompact(7547), "7.5k");
  assert.equal(m.fmtPeopleCompact(6179), "6.2k");
  assert.equal(m.fmtPeopleCompact(2000), "2k");
  assert.equal(m.fmtPeopleCompact(12_000), "12k");
  assert.equal(m.fmtPeopleCompact(2_050_000), "2.05m");
  assert.equal(m.fmtPeopleCompact(812), "812");
});

test("fmtShare is a percentage of part / total, or an em dash when total is zero", () => {
  assert.equal(m.fmtShare(30, 100), "30.0%");
  assert.equal(m.fmtShare(1, 3), "33.3%");
  assert.equal(m.fmtShare(5, 0), "—");
});

test("ratioPoints divides matching years and skips a year with no denominator", () => {
  const num = [obs(2020, 30), obs(2021, 40), obs(2022, 50)];
  const den = [obs(2020, 100), obs(2022, 200)];
  assert.deepEqual(
    m.ratioPoints(num, den).map((p) => [Math.floor(p.t + 1e-6), Number(p.v.toFixed(1))]),
    [
      [2020, 30],
      [2022, 25],
    ],
  );
});

test("ratioPoints with scale 1 is a plain ratio, not a percent", () => {
  const points = m.ratioPoints([obs(2025, 3280)], [obs(2025, 2000)], 1);
  assert.equal(points.length, 1);
  assert.ok(Math.abs(points[0].v - 1.64) < 1e-9);
});
