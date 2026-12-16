/**
 * Small Node checks for Education Wave A helpers (no bundler).
 * Same transpile pattern as scripts/health-model.test.mjs.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import ts from "typescript";

async function load(path) {
  const input = await readFile(new URL(path, import.meta.url), "utf8");
  const { outputText } = ts.transpileModule(input, {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  });
  return import(`data:text/javascript;base64,${Buffer.from(outputText).toString("base64")}`);
}

const m = await load("../src/brand/people/education-model.ts");
const terms = await load("../src/brand/people/terms.ts");

function row(over) {
  return {
    period_start: "2024-09-01",
    period_end: "2025-08-31",
    geography_code: "E92000001",
    geography_label: "England",
    value: 10,
    unit: "pupils",
    observation_status: "final",
    source_version: "",
    notes: "",
    ...over,
  };
}

test("noteField reads one key and returns empty when absent", () => {
  assert.equal(m.noteField("series=a; phase=Total; edition=final", "phase"), "Total");
  assert.equal(m.noteField("series=a; phase=Total", "destination"), "");
  assert.equal(m.noteField(null, "phase"), "");
});

test("academicStart and academicLabel use September year", () => {
  assert.equal(m.academicStart(row({})), 2024);
  assert.equal(m.academicLabel(2024), "2024/25");
  assert.equal(m.academicLabel(2025), "2025/26");
});

test("academicPoints drop nulls and mark provisional", () => {
  const pts = m.academicPoints([
    row({ period_start: "2023-09-01", period_end: "2024-08-31", value: 1 }),
    row({ period_start: "2024-09-01", period_end: "2025-08-31", value: null, observation_status: "missing" }),
    row({
      period_start: "2025-09-01",
      period_end: "2026-08-31",
      value: 2,
      observation_status: "provisional",
    }),
  ]);
  assert.deepEqual(
    pts.map((p) => [p.t, p.v, Boolean(p.provisional)]),
    [
      [2023, 1, false],
      [2025, 2, true],
    ],
  );
});

test("phaseSeries keeps only the asked phases", () => {
  const rows = [
    row({ value: 100, notes: "series=pupil_headcount; phase=Total" }),
    row({ value: 40, notes: "series=pupil_headcount; phase=State-funded primary" }),
    row({ value: 5, notes: "series=pupil_headcount; phase=Independent school" }),
  ];
  const series = m.phaseSeries(rows, m.HEADCOUNT_CHART_PHASES);
  assert.ok(series.some((s) => s.id === "Total" && s.points[0]?.v === 100));
  assert.ok(series.some((s) => s.id === "State-funded primary"));
  assert.ok(series.some((s) => s.id === "Independent school"));
  assert.equal(
    series.find((s) => s.id === "State-funded nursery"),
    undefined,
  );
});

test("FSM chart phases never include Independent school", () => {
  assert.ok(!m.FSM_CHART_PHASES.some((p) => p.id === "Independent school"));
  assert.ok(!m.FSM_PHASES.some((p) => p.id === "Independent school"));
});

test("destinationSeries overall is one line; routes are four", () => {
  const rows = m.DESTINATION_SERIES.flatMap((s) => [
    row({
      value: s.id.includes("overall") || s.id.includes("education_employment") ? 90 : 10,
      notes: `series=${s.id}; destination=x`,
    }),
  ]);
  assert.equal(m.destinationSeries(rows, "overall").length, 1);
  assert.equal(m.destinationSeries(rows, "routes").length, 4);
});

test("peopleTerms education views resolve and stay within four slugs", () => {
  const views = [
    "pupils",
    "fsm",
    "attendance",
    "persistent",
    "attainment-ks2",
    "attainment-gcse",
    "attainment-a8",
    "destinations",
    "data-pupils",
    "data-fsm",
    "data-absence",
    "data-persistent",
    "data-ks2",
    "data-gcse",
    "data-a8",
    "data-destinations",
  ];
  for (const view of views) {
    const slugs = terms.peopleTerms("education", view);
    assert.ok(slugs.length > 0, view);
    assert.ok(slugs.length <= 4, view);
  }
});

test("EDUCATION_DATASETS cover all eight Ready indicators", () => {
  const ids = new Set(m.EDUCATION_DATASETS.map((d) => d.indicator));
  for (const id of m.EDUCATION_INDICATORS) assert.ok(ids.has(id), id);
  assert.equal(m.EDUCATION_INDICATORS.length, 8);
});
