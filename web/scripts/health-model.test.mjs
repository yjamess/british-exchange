import test from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import ts from "typescript";

async function load(path) {
  const input = await readFile(new URL(path, import.meta.url), "utf8");
  const { outputText } = ts.transpileModule(input, {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  });
  return import(`data:text/javascript;base64,${Buffer.from(outputText).toString("base64")}`);
}

const m = await load("../src/brand/people/health-model.ts");
const terms = await load("../src/brand/people/terms.ts");

/** One published row, as the API serves it. `notes` is the `key=value; …` column. */
function row(over) {
  return {
    period_start: "2020-01-01",
    period_end: "2022-12-31",
    geography_code: "E92000001",
    geography_label: "England",
    value: 60,
    unit: "years",
    observation_status: "final",
    source_version: "",
    notes: "",
    ...over,
  };
}

const dep = (end, index, group, value, series = "healthy life expectancy by deprivation") =>
  row({
    period_start: `${end - 2}-01-01`,
    period_end: `${end}-12-31`,
    value,
    notes: `series=${series}; sex=female; band=<1; deprivation_index=${index}; imd_decile=${group}`,
  });

const Q = { place: "england", measure: "healthy", sex: "female", age: "0" };

test("noteField reads one key and returns empty when absent", () => {
  assert.equal(m.noteField("a=1; sex=female; band=<1", "sex"), "female");
  assert.equal(m.noteField("a=1; sex=female", "band"), "");
  assert.equal(m.noteField(null, "sex"), "");
});

test("parseSexes: comma list, ignore unknown, empty defaults to both", () => {
  assert.deepEqual(m.parseSexes(null), ["female", "male"]);
  assert.deepEqual(m.parseSexes(""), ["female", "male"]);
  assert.deepEqual(m.parseSexes("all"), ["female", "male"]);
  assert.deepEqual(m.parseSexes("female"), ["female"]);
  assert.deepEqual(m.parseSexes("male,female"), ["female", "male"]);
  assert.deepEqual(m.parseSexes("female,male,female"), ["female", "male"]);
  assert.deepEqual(m.formatSexesParam(["male", "female"]), "female,male");
  assert.deepEqual(m.normalizeSexes([]), ["female", "male"]);
  assert.equal(m.formatSexesLabel(["female"]), "females");
  assert.equal(m.formatSexesLabel(["female", "male"]), "females and males");
  assert.equal(m.sexesSummary(["Females", "Males"]), "Females and males");
});

test("withSexLabel tags place series as place:sex for dual-sex charts", () => {
  const tagged = m.withSexLabel(
    [{ id: "K02000001", label: "United Kingdom", points: [{ t: 2022, v: 82 }] }],
    "female",
  );
  assert.equal(tagged[0].id, "K02000001:female");
  assert.equal(tagged[0].label, "United Kingdom – Females");
  const male = m.withSexLabel(
    [{ id: "E92000001", label: "England", points: [{ t: 2022, v: 81 }] }],
    "male",
  );
  assert.equal(male[0].id, "E92000001:male");
  assert.equal(male[0].label, "England – Males");
});

test("sexSeriesTones: females and males never share a colour", () => {
  const series = [
    ...m.withSexLabel([{ id: "K02000001", label: "United Kingdom", points: [] }], "female"),
    ...m.withSexLabel([{ id: "K02000001", label: "United Kingdom", points: [] }], "male"),
    ...m.withSexLabel([{ id: "E92000001", label: "England", points: [] }], "female"),
    ...m.withSexLabel([{ id: "E92000001", label: "England", points: [] }], "male"),
  ];
  const tones = m.sexSeriesTones(series);
  assert.equal(tones.length, 4);
  assert.notEqual(tones[0], tones[1]); // UK female ≠ UK male
  assert.notEqual(tones[2], tones[3]); // England female ≠ England male
  assert.equal(tones[0], m.GAP_SEX_TONES.female[0]); // first female = ink family start
  assert.equal(tones[1], m.GAP_SEX_TONES.male[0]); // first male = tangerine family start
});

test("a deprivation line is split by index and never joined across the break", () => {
  const rows = [
    dep(2018, "IMD 2015", 1, 51),
    dep(2019, "IMD 2015", 1, 52),
    dep(2020, "IMD 2019", 1, 50),
    dep(2021, "IMD 2019", 1, 51),
  ];
  const segs = m.groupSegments(rows, Q, 1);
  assert.deepEqual(
    segs.map((s) => [s.index, s.points.map((p) => p.t)]),
    [
      ["IMD 2015", [2018, 2019]],
      ["IMD 2019", [2020, 2021]],
    ],
  );
  const rules = m.breakRules(segs);
  assert.equal(rules.length, 1);
  assert.equal(rules[0].label, "Index change: IMD 2015 to IMD 2019");
  assert.equal(rules[0].active, true);
  assert.equal(rules[0].t, 2019.5);
});

test("one index gives one stretch and no break rule", () => {
  const segs = m.groupSegments([dep(2021, "IMD 2019", 1, 51), dep(2022, "IMD 2019", 1, 52)], Q, 1);
  assert.equal(segs.length, 1);
  assert.deepEqual(m.breakRules(segs), []);
});

test("a missing value is a gap, not a zero", () => {
  const rows = [dep(2021, "IMD 2019", 1, 51), { ...dep(2022, "IMD 2019", 1, 0), value: null }];
  const segs = m.groupSegments(rows, Q, 1);
  assert.deepEqual(segs[0].points.map((p) => p.t), [2021]);
});

test("Cornwall and Isles of Scilly: one value, painted on both shapes, named once", () => {
  const combined = m.CORNWALL_COMBINED;
  const rates = m.areaRates(
    [
      row({
        geography_code: combined,
        geography_label: "Cornwall, Isles of Scilly",
        value: 900,
        notes: "series=age-standardised mortality rate; geo_level=local_authority; sex=all",
      }),
      row({
        geography_code: "E06000001",
        geography_label: "Hartlepool",
        value: 1200,
        notes: "series=age-standardised mortality rate; geo_level=local_authority; sex=all",
      }),
    ],
    "all",
    2022,
  );
  assert.equal(rates.length, 2);
  assert.equal(rates.find((r) => r.code === combined).name, m.CORNWALL_COMBINED_NAME);
  const areas = m.mapAreas(rates);
  assert.deepEqual(
    areas.filter((a) => a.name === m.CORNWALL_COMBINED_NAME).map((a) => a.code).sort(),
    ["E06000052", "E06000053"],
  );
  assert.ok(areas.filter((a) => a.name === m.CORNWALL_COMBINED_NAME).every((a) => a.values[0] === 900));
  assert.equal(m.publishedCode("E06000052"), combined);
  assert.equal(m.publishedCode("E06000053"), combined);
  assert.equal(m.publishedCode("E06000001"), "E06000001");
  const shapes = m.mapShapes([
    { code: "E06000052", name: "Cornwall", path: "", bounds: [0, 0, 1, 1] },
    { code: "E06000053", name: "Isles of Scilly", path: "", bounds: [0, 0, 1, 1] },
    { code: "S12000033", name: "Aberdeen City", path: "", bounds: [0, 0, 1, 1] },
  ]);
  assert.deepEqual(shapes.map((s) => s.name), [m.CORNWALL_COMBINED_NAME, m.CORNWALL_COMBINED_NAME]);
});

test("years in poor health is life minus healthy life, matched by place and window, rounded to 0.1", () => {
  const life = [{ id: "K02000001", label: "United Kingdom", points: [{ t: 2022, v: 82.04 }, { t: 2023, v: 82.5 }] }];
  const healthy = [{ id: "K02000001", label: "United Kingdom", points: [{ t: 2022, v: 61.9 }] }];
  const poor = m.poorHealthSeries(life, healthy);
  assert.equal(poor.length, 1);
  assert.deepEqual(poor[0].points, [{ t: 2022, v: 20.1 }]);
});

test("UK life expectancy at birth comes from the at-birth indicator, not the nations table", () => {
  const atBirth = [
    row({ geography_code: "K02000001", value: 81, notes: "sex=female; age=0" }),
  ];
  const nations = [
    row({ geography_code: "K02000001", value: 99, notes: "sex=female; age=0" }),
    row({ geography_code: "E92000001", value: 82, notes: "sex=female; age=0" }),
  ];
  const series = m.lifeSeries(atBirth, nations, "female", "0");
  assert.equal(series.find((s) => s.id === "K02000001").points[0].v, 81);
  assert.equal(series.find((s) => s.id === "E92000001").points[0].v, 82);
  // At 65 the UK comes from the nations table.
  const at65 = m.lifeSeries(atBirth, [row({ geography_code: "K02000001", value: 21, notes: "sex=female; age=65" })], "female", "65");
  assert.equal(at65.find((s) => s.id === "K02000001").points[0].v, 21);
});

test("window labels name the three-year window that ends in the year", () => {
  assert.equal(m.windowLabel(2024), "2022–24");
  assert.equal(m.windowLabel(2001), "1999–01");
});

test("every Health notes key lists at most four terms, and every key a view asks for exists", async () => {
  const health = terms.PEOPLE_TERMS.health;
  for (const [key, slugs] of Object.entries(health)) {
    assert.ok(slugs.length >= 1 && slugs.length <= 4, `${key} lists ${slugs.length} terms`);
  }
  const dir = new URL("../src/brand/people/", import.meta.url);
  const files = (await readdir(dir)).filter((f) => /^(health-|HealthCanvas).*\.tsx?$/.test(f));
  const asked = new Set();
  for (const f of files) {
    const text = await readFile(new URL(f, dir), "utf8");
    for (const hit of text.matchAll(/peopleTerms\("health",\s*"([^"]+)"\)/g)) asked.add(hit[1]);
  }
  // Data-tab keys live only in INFO / PEOPLE_TERMS, not as peopleTerms("…") string literals.
  for (const [dataKey] of Object.entries(health).filter(([k]) => k.startsWith("data-"))) asked.add(dataKey);
  for (const key of asked) assert.ok(key in health, `no terms list for health "${key}"`);
});

test("every glossary slug the Health stages use exists in data/glossary/terms.yaml", async () => {
  const yaml = await readFile(new URL("../../data/glossary/terms.yaml", import.meta.url), "utf8");
  const known = new Set([...yaml.matchAll(/^\s*-\s*slug:\s*"?([a-z0-9-]+)"?\s*$/gm)].map((hit) => hit[1]));
  const used = new Set(Object.values(terms.PEOPLE_TERMS.health).flat());
  const dir = new URL("../src/brand/people/", import.meta.url);
  for (const f of (await readdir(dir)).filter((name) => /^(health-|HealthCanvas).*\.tsx?$/.test(name))) {
    const text = await readFile(new URL(f, dir), "utf8");
    for (const hit of text.matchAll(/slug="([a-z0-9-]+)"/g)) used.add(hit[1]);
  }
  assert.deepEqual([...used].filter((slug) => !known.has(slug)), []);
});

test("causes: England and Wales stay separate, LC41 keeps its title and drops rates under 20 deaths", () => {
  const cause = (geo, code, series, value, extra = "") =>
    row({
      period_start: "2025-01-01",
      period_end: "2025-12-31",
      geography_code: geo,
      value,
      notes: `series=${series}; cause_code=${code}; cause=${code === "LC41" ? "Suicide and injury/poisoning of undetermined intent" : code}; cause_level=leading_cause; sex=all${extra}`,
    });
  const rows = [
    cause("E92000001", "LC41", m.ASMR, 11, ""),
    cause("E92000001", "LC41", m.COUNTS, 5000),
    cause("W92000004", "LC41", m.ASMR, 14),
    cause("W92000004", "LC41", m.COUNTS, 12),
    cause("W92000004", "LC02", m.ASMR, 50),
    cause("K04000001", "LC02", m.ASMR, 99),
  ];
  const wales = m.causeBars(rows, "wales", "all", "rate", 2025);
  assert.deepEqual(wales.bars.map((b) => b.id), ["LC02"]); // 12 deaths: the LC41 rate is withheld
  assert.deepEqual(wales.withheld.map((w) => w.id), ["LC41"]);
  assert.equal(wales.withheld[0].deaths, 12);
  assert.equal(m.causeBars(rows, "england", "all", "rate", 2025).bars[0].label, "Suicide and injury/poisoning of undetermined intent");
  assert.ok(m.causeLines(rows, "LC02", "all", "rate").every((s) => s.id !== "K04000001"));
  assert.equal(m.boundaryLabel("December 2025 boundaries; source updated 29 April 2026"), "December 2025 boundaries");
});

test("causes: a flagged rate is withheld and the count stays visible", () => {
  const rows = [
    row({
      period_start: "2025-01-01",
      period_end: "2025-12-31",
      geography_code: "W92000004",
      value: 3.2,
      notes: "series=age-standardised mortality rate; cause_code=LC20; cause=Meningitis; cause_level=leading_cause; sex=all; flag_u=u",
    }),
    row({
      period_start: "2025-01-01",
      period_end: "2025-12-31",
      geography_code: "W92000004",
      value: 9,
      notes: "series=deaths registered; cause_code=LC20; cause=Meningitis; cause_level=leading_cause; sex=all",
    }),
  ];
  const deaths = new Map([["W92000004|all|LC20|2025", 9]]);
  assert.equal(m.rateWithheld(rows[0], deaths), true);
  const cell = m.causeCell(rows, "W92000004", "LC20", "all", "rate", 2025);
  assert.equal(cell.withheld, true);
  assert.equal(cell.value, null);
  assert.equal(cell.deaths, 9);
  const list = m.causeBars(rows, "wales", "all", "rate", 2025);
  assert.deepEqual(list.bars, []);
  assert.equal(list.withheld[0].deaths, 9);
});

test("avoidable split: preventable sits inside the avoidable bar for the same index and year", () => {
  const base = { period_start: "2025-01-01", period_end: "2025-12-31", unit: "per 100,000 (ESP2013)" };
  const n = (series, decile, index = "IMD 2025") =>
    `series=${series}; sex=female; group_kind=decile; deprivation_index=${index}; imd_decile=${decile}`;
  const rows = [
    row({ ...base, value: 327.5, notes: n("avoidable mortality", 1) }),
    row({ ...base, value: 95.2, notes: n("avoidable mortality", 10) }),
    row({ ...base, value: 209.6, notes: n("preventable mortality", 1) }),
    row({ ...base, value: 99, notes: n("preventable mortality", 10, "IMD 2019") }),
  ];
  const split = m.avoidableSplit(rows, { place: "england", sex: "female" }, "IMD 2025", 2025);
  assert.deepEqual(split, [
    { group: 1, avoidable: 327.5, preventable: 209.6 },
    { group: 10, avoidable: 95.2, preventable: null },
  ]);
});

test("avoidable causes: Wales reads fifths, sorted by the gap, plain names", () => {
  const base = { period_start: "2025-01-01", period_end: "2025-12-31", unit: "per 100,000 (ESP2013)", geography_code: "W92000004" };
  const n = (cause, q) =>
    `series=avoidable mortality by cause; cause=${cause}; sex=male; group_kind=quintile; deprivation_index=WIMD 2025; wimd_quintile=${q}`;
  const rows = [
    row({ ...base, value: 100, notes: n("Neoplasms", 1) }),
    row({ ...base, value: 60, notes: n("Neoplasms", 5) }),
    row({ ...base, value: 80, notes: n("Diseases of the circulatory system", 1) }),
    row({ ...base, value: 20, notes: n("Diseases of the circulatory system", 5) }),
    row({ ...base, value: 9, notes: n("Injuries", 3) }),
  ];
  const out = m.avoidableCauses(rows, { place: "wales", sex: "male" });
  assert.equal(out.groupWord, "fifth");
  assert.equal(out.year, 2025);
  assert.deepEqual(
    out.rows.map((r) => [r.label, r.least, r.most]),
    [
      ["Heart disease and stroke", 20, 80],
      ["Cancer", 60, 100],
    ],
  );
});

test("avoidable counts: ten tenths add up within a year; a year missing a tenth is left out", () => {
  const n = (decile) => `series=avoidable mortality; sex=female; group_kind=decile; deprivation_index=IMD 2025; imd_decile=${decile}`;
  const rows = [];
  for (let d = 1; d <= 10; d++) rows.push(row({ period_start: "2025-01-01", period_end: "2025-12-31", unit: "deaths", value: d === 1 ? 700 : 100, notes: n(d) }));
  for (let d = 1; d <= 9; d++) rows.push(row({ period_start: "2024-01-01", period_end: "2024-12-31", unit: "deaths", value: 50, notes: n(d) }));
  rows.push(row({ period_start: "2025-01-01", period_end: "2025-12-31", unit: "per 100,000 (ESP2013)", value: 327, notes: n(1) }));
  assert.deepEqual(m.avoidableCounts(rows, { place: "england", sex: "female" }), [{ year: 2025, total: 1600, most: 700 }]);
});
