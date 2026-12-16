"use client";

/**
 * People Domain 04: Health & Health Outcomes.
 *
 * Owner lock (2026-12-15): six research-area tabs + Data (behaviours and maternal/infant omitted
 * until Ready series exist). Rich and poor areas / Map removed 2026-12-16. Stable ids; plain public labels.
 *
 *   life         → Life and health
 *   deaths       → Deaths (+ leading causes)
 *   illness      → Long-term conditions (QOF)
 *   disability   → Disability (FRS age/region/impairment + Census severity)
 *   mental       → Mental health (suicides, APMS CMHC, QOF mental registers)
 *   avoidable    → Avoidable deaths
 *   data         → Data
 *
 * Legacy URLs: view=map|inequalities|gaps (non-avoidable) → life; gaps+avoidable → avoidable.
 */

import { useCallback, useId, useMemo, useState, type ReactNode } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import type { PrintOption } from "../PrintSelect";
import {
  ControlRow,
  ExplorerHead,
  FigureStrip,
  MenuControl,
  MultiMenuControl,
  ResetButton,
  Stage,
  type ExplorerView,
} from "../template";
import {
  AGE_READING_OPTIONS,
  AGE_SPECIFIC,
  ASMR,
  AVOIDABLE_INDICATOR,
  CAUSE_ALL,
  CAUSE_INDICATOR,
  CAUSE_NATIONS,
  CAUSE_NATION_OPTIONS,
  CAUSE_UNIT_OPTIONS,
  DEFAULT_LIFE_SEXES,
  DEATH_MEASURE_OPTIONS,
  DEATH_PLACE_OPTIONS,
  DEATH_SEX_OPTIONS,
  APMS_CMHC,
  CENSUS_DISABILITY,
  DISABILITY_MEASURE_OPTIONS,
  FRS_DISABILITY,
  GAP_PLACES,
  GAP_PLACE_OPTIONS,
  HEALTH_DATASETS,
  LIFE_AGE_OPTIONS,
  LIFE_MEASURE_OPTIONS,
  LIFE_PLACES_OPTIONS,
  LIFE_SEX_OPTIONS,
  MENTAL_MEASURE_OPTIONS,
  NI_CODE,
  NI_DEATHS,
  QOF_CONDITION_OPTIONS,
  QOF_MENTAL_OPTIONS,
  QOF_PREVALENCE,
  SCOTLAND_ASDR,
  SCOTLAND_CODE,
  SCOTLAND_DEATHS,
  SUICIDES_EW,
  SUICIDE_PLACE_OPTIONS,
  asDataset,
  causeYears,
  formatSexesParam,
  normalizeSexes,
  parseSexes,
  sexesSummary,
  type CauseNation,
  type CauseUnit,
  type DeathMeasure,
  type DeathPlaces,
  type AgeReading,
  type DeathSex,
  type DisabilityMeasure,
  type GapPlace,
  type HealthDatasetId,
  type LifeAge,
  type LifeMeasure,
  type LifePlaces,
  type LifeSex,
  type MentalMeasure,
} from "./health-model";
import { avoidableStage } from "./health-avoidable";
import { causesStage } from "./health-causes";
import { dataStage } from "./health-data";
import { deathsStage } from "./health-deaths";
import { disabilityStage } from "./health-disability";
import { illnessStage, QOF_ALL } from "./health-illness";
import { lifeStage } from "./health-life";
import { mentalStage } from "./health-mental";
import { packRows, type StageParts } from "./health-shared";
import { useHealthRows } from "./health-slice";
import type { HealthPack } from "./types";

const VIEWS: ExplorerView[] = [
  { id: "life", label: "Life and health" },
  { id: "deaths", label: "Deaths" },
  { id: "illness", label: "Long-term conditions" },
  { id: "disability", label: "Disability" },
  { id: "mental", label: "Mental health" },
  { id: "avoidable", label: "Avoidable deaths" },
  { id: "data", label: "Data" },
];

const DEATHS_INDICATOR = "deaths-registered-ew";
const toMenu = <T extends string>(options: { value: T; label: string }[]): PrintOption<T>[] =>
  options.map((o) => ({ value: o.value, label: o.label }));

const LIFE_MEASURE_MENU = toMenu(LIFE_MEASURE_OPTIONS);
const LIFE_SEX_MENU = toMenu(LIFE_SEX_OPTIONS);
const LIFE_AGE_MENU = toMenu(LIFE_AGE_OPTIONS);
const LIFE_PLACES_MENU = toMenu(LIFE_PLACES_OPTIONS);
const DEATH_MEASURE_MENU = toMenu(DEATH_MEASURE_OPTIONS);
const DEATH_PLACE_MENU = toMenu(DEATH_PLACE_OPTIONS);
const DEATH_SEX_MENU = toMenu(DEATH_SEX_OPTIONS);
const CAUSE_UNIT_MENU = toMenu(CAUSE_UNIT_OPTIONS);
const CAUSE_NATION_MENU = toMenu(CAUSE_NATION_OPTIONS);
const AGE_READING_MENU = toMenu(AGE_READING_OPTIONS);
const GAP_PLACE_MENU = toMenu(GAP_PLACE_OPTIONS);
const QOF_MENTAL_MENU = toMenu(QOF_MENTAL_OPTIONS);
const DISABILITY_MEASURE_MENU = toMenu(DISABILITY_MEASURE_OPTIONS);
const MENTAL_MEASURE_MENU = toMenu(MENTAL_MEASURE_OPTIONS);
const SUICIDE_PLACE_MENU = toMenu(SUICIDE_PLACE_OPTIONS);
const CENSUS_PLACE_OPTIONS: { value: "E92000001" | "W92000004"; label: string }[] = [
  { value: "E92000001", label: "England" },
  { value: "W92000004", label: "Wales" },
];
const CENSUS_PLACE_MENU = toMenu(CENSUS_PLACE_OPTIONS);
const DATASET_MENU: PrintOption<HealthDatasetId>[] = HEALTH_DATASETS.map((d) => ({ value: d.id, label: d.label }));

const CAUSE_CODE = /^(all|LC\d{2})$/;

type HealthState = {
  view: string;
  measure: LifeMeasure;
  sexes: LifeSex[];
  age: LifeAge;
  lifePlaces: LifePlaces;
  deathMeasure: DeathMeasure;
  places: DeathPlaces;
  deathSex: DeathSex;
  ageReading: AgeReading;
  causeUnit: CauseUnit;
  causeNation: CauseNation;
  cause: string;
  year: string;
  gapPlace: GapPlace;
  condition: string;
  disabilityMeasure: DisabilityMeasure;
  censusPlace: "E92000001" | "W92000004";
  mentalMeasure: MentalMeasure;
  mentalCondition: string;
  suicidePlace: string;
  dataset: HealthDatasetId;
};

const DEFAULTS: HealthState = {
  view: "life",
  measure: "life",
  sexes: [...DEFAULT_LIFE_SEXES],
  age: "0",
  lifePlaces: "uk",
  deathMeasure: "rate",
  places: "nations",
  deathSex: "all",
  ageReading: "rate",
  causeUnit: "rate",
  causeNation: "england",
  cause: CAUSE_ALL,
  year: "",
  gapPlace: "england",
  condition: QOF_ALL,
  disabilityMeasure: "prevalence",
  censusPlace: "E92000001",
  mentalMeasure: "suicide_rate",
  mentalCondition: "DEP",
  suicidePlace: "E92000001",
  dataset: "life_uk",
};

const sexesMatch = (a: LifeSex[], b: LifeSex[]) => formatSexesParam(a) === formatSexesParam(b);

function oneOf<T extends string>(raw: string | null, options: { value: T }[], fallback: T): T {
  return options.some((o) => o.value === raw) ? (raw as T) : fallback;
}

/** Map retired Rich-and-poor / Map URLs onto the remaining tabs. */
function migrateView(raw: string | null, measure: string | null): string {
  if (raw === "gaps" && measure === "avoidable") return "avoidable";
  if (raw === "map" || raw === "inequalities" || raw === "gaps") return DEFAULTS.view;
  if (VIEWS.some((v) => v.id === raw)) return raw as string;
  return DEFAULTS.view;
}

function readState(params: URLSearchParams): HealthState {
  const rawView = params.get("view");
  const rawMeasure = params.get("measure");
  const migrated = migrateView(rawView, rawMeasure);

  return {
    view: migrated,
    measure: oneOf(params.get("measure"), LIFE_MEASURE_OPTIONS, DEFAULTS.measure),
    sexes: parseSexes(params.get("sex")),
    age: oneOf(params.get("age"), LIFE_AGE_OPTIONS, DEFAULTS.age),
    lifePlaces: oneOf(params.get("place"), LIFE_PLACES_OPTIONS, DEFAULTS.lifePlaces),
    deathMeasure: oneOf(params.get("measure"), DEATH_MEASURE_OPTIONS, DEFAULTS.deathMeasure),
    places: oneOf(params.get("places"), DEATH_PLACE_OPTIONS, DEFAULTS.places),
    deathSex: oneOf(params.get("sex"), DEATH_SEX_OPTIONS, DEFAULTS.deathSex),
    ageReading: oneOf(params.get("read"), AGE_READING_OPTIONS, DEFAULTS.ageReading),
    causeUnit: oneOf(params.get("show"), CAUSE_UNIT_OPTIONS, DEFAULTS.causeUnit),
    causeNation: oneOf(params.get("place"), CAUSE_NATION_OPTIONS, DEFAULTS.causeNation),
    cause: CAUSE_CODE.test(params.get("cause") ?? "") ? (params.get("cause") as string) : DEFAULTS.cause,
    year: /^\d{4}$/.test(params.get("year") ?? "") ? (params.get("year") as string) : "",
    gapPlace: oneOf(params.get("place"), GAP_PLACE_OPTIONS, DEFAULTS.gapPlace),
    condition:
      params.get("condition") === QOF_ALL || !params.get("condition")
        ? QOF_ALL
        : oneOf(params.get("condition"), QOF_CONDITION_OPTIONS, DEFAULTS.condition),
    disabilityMeasure: oneOf(params.get("measure"), DISABILITY_MEASURE_OPTIONS, DEFAULTS.disabilityMeasure),
    censusPlace: oneOf(params.get("place"), CENSUS_PLACE_OPTIONS, DEFAULTS.censusPlace),
    mentalMeasure: oneOf(params.get("measure"), MENTAL_MEASURE_OPTIONS, DEFAULTS.mentalMeasure),
    mentalCondition: oneOf(params.get("condition"), QOF_MENTAL_OPTIONS, DEFAULTS.mentalCondition),
    suicidePlace: oneOf(params.get("place"), SUICIDE_PLACE_OPTIONS, DEFAULTS.suicidePlace),
    dataset: asDataset(params.get("dataset")),
  };
}

function writeUrl(pathname: string, st: HealthState) {
  const u = new URLSearchParams(window.location.search);
  u.set("domain", "health");
  u.set("view", st.view);
  for (const key of [
    "measure",
    "sex",
    "age",
    "places",
    "band",
    "read",
    "year",
    "area",
    "place",
    "dataset",
    "show",
    "cause",
    "surface",
    "condition",
  ]) {
    u.delete(key);
  }
  if (st.view === "life") {
    u.set("measure", st.measure);
    u.set("sex", formatSexesParam(st.sexes));
    u.set("age", st.age);
    u.set("place", st.lifePlaces);
  }
  if (st.view === "deaths") {
    u.set("measure", st.deathMeasure);
    u.set("sex", st.deathSex);
    if (st.deathMeasure === "rate") u.set("places", st.places);
    if (st.deathMeasure === "age") u.set("read", st.ageReading);
    if (st.deathMeasure === "causes") {
      u.set("show", st.causeUnit);
      u.set("place", st.causeNation);
      u.set("cause", st.cause);
      if (st.year) u.set("year", st.year);
    }
  }
  if (st.view === "illness" && st.condition !== QOF_ALL) u.set("condition", st.condition);
  if (st.view === "disability") {
    u.set("measure", st.disabilityMeasure);
    if (st.disabilityMeasure === "prevalence") u.set("sex", st.deathSex);
    if (st.disabilityMeasure === "census") u.set("place", st.censusPlace);
  }
  if (st.view === "mental") {
    u.set("measure", st.mentalMeasure);
    if (st.mentalMeasure === "suicide_rate" || st.mentalMeasure === "suicide_count") {
      u.set("place", st.suicidePlace);
      u.set("sex", st.deathSex);
    }
    if (st.mentalMeasure === "cmhc") u.set("sex", st.deathSex);
    if (st.mentalMeasure === "qof") u.set("condition", st.mentalCondition);
  }
  if (st.view === "avoidable") {
    u.set("place", st.gapPlace);
    u.set("sex", st.sexes[0] ?? "female");
  }
  if (st.view === "data") u.set("dataset", st.dataset);
  window.history.replaceState(null, "", `${pathname}?${u}`);
}

export function HealthCanvas({ pack }: { pack: HealthPack }) {
  const pathname = usePathname();
  const params = useSearchParams();
  const titleId = useId();

  const [state, setState] = useState<HealthState>(() => readState(params));
  const {
    view,
    measure,
    sexes,
    age,
    lifePlaces,
    deathMeasure,
    places,
    deathSex,
    ageReading,
    gapPlace,
    condition,
    disabilityMeasure,
    censusPlace,
    mentalMeasure,
    mentalCondition,
    suicidePlace,
    dataset,
  } = state;
  const { causeUnit, causeNation, cause } = state;
  const [showAllRows, setShowAllRows] = useState(false);
  const [showAllCauses, setShowAllCauses] = useState(false);

  const update = useCallback(
    (patch: Partial<HealthState>) => {
      const next = { ...state, ...patch };
      writeUrl(pathname, next);
      setState(next);
      if (patch.dataset != null || patch.view != null) setShowAllRows(false);
      if (patch.view != null || patch.deathMeasure != null) setShowAllCauses(false);
    },
    [pathname, state],
  );

  const onRate = view === "deaths" && deathMeasure === "rate";
  const onUkNations = onRate && places === "nations";
  const rateRows = useHealthRows(
    DEATHS_INDICATOR,
    [{ series: ASMR, demographic: deathSex }],
    onRate,
  );
  const scotlandRows = useHealthRows(
    SCOTLAND_DEATHS,
    [{ series: SCOTLAND_ASDR, demographic: deathSex, geography_code: SCOTLAND_CODE }],
    onUkNations,
  );
  const niRows = useHealthRows(
    NI_DEATHS,
    [{ series: ASMR, demographic: deathSex, geography_code: NI_CODE }],
    onUkNations,
  );
  const ageRows = useHealthRows(DEATHS_INDICATOR, [{ series: AGE_SPECIFIC }], view === "deaths" && deathMeasure === "age");
  const onAvoidable = view === "avoidable";
  // Avoidable deaths read one sex at a time; the shared sex state keeps its first choice.
  const avoidSex: LifeSex = sexes[0] ?? "female";
  const avoidableGapRows = useHealthRows(
    AVOIDABLE_INDICATOR,
    ["avoidable mortality", "preventable mortality", "avoidable mortality by cause"].map((series) => ({
      geography_code: GAP_PLACES[gapPlace].code,
      series,
      demographic: avoidSex,
    })),
    onAvoidable,
  );
  const onCauses = view === "deaths" && deathMeasure === "causes";
  const causeRows = useHealthRows(
    CAUSE_INDICATOR,
    CAUSE_NATIONS.map((n) => ({ geography_code: n.code, demographic: deathSex })),
    onCauses,
  );
  const illnessRows = useHealthRows(QOF_PREVALENCE, [{ series: "qof recorded prevalence" }], view === "illness");
  const onDisabilityFrs = view === "disability" && disabilityMeasure !== "census";
  const onDisabilityCensus = view === "disability" && disabilityMeasure === "census";
  // Series-scoped parts so each Disability measure has its own cache key (avoids a stale
  // Wave-D full-indicator cache that predated impairment rows) and stays under the row cap.
  const frsDisabilityParts: Record<string, string>[] =
    disabilityMeasure === "impairment"
      ? [{ series: "impairment type share among disabled people" }]
      : disabilityMeasure === "age"
        ? [{ series: "disability prevalence by age group" }]
        : disabilityMeasure === "region"
          ? [{ series: "disability prevalence by region" }]
          : [{ series: "disability prevalence by sex" }];
  const disabilityRows = useHealthRows(FRS_DISABILITY, frsDisabilityParts, onDisabilityFrs);
  const censusDisabilityRows = useHealthRows(
    CENSUS_DISABILITY,
    [{ series: "TS038ASP", geography_code: censusPlace }],
    onDisabilityCensus,
  );
  const onMentalSuicide =
    view === "mental" && (mentalMeasure === "suicide_rate" || mentalMeasure === "suicide_count");
  const onMentalApms = view === "mental" && mentalMeasure === "cmhc";
  const onMentalQof = view === "mental" && mentalMeasure === "qof";
  const mentalRows = useHealthRows(
    SUICIDES_EW,
    [{ series: "age-standardised suicide rate" }, { series: "suicides registered" }],
    onMentalSuicide,
  );
  const apmsRows = useHealthRows(APMS_CMHC, [{}], onMentalApms);
  const mentalQofRows = useHealthRows(
    QOF_PREVALENCE,
    [{ series: "qof recorded prevalence" }],
    onMentalQof,
  );
  const dataSet = HEALTH_DATASETS.find((d) => d.id === dataset) ?? HEALTH_DATASETS[0]!;
  const sliceRows = useHealthRows(dataSet.indicator, dataSet.parts, view === "data" && dataSet.source === "slice");

  const lifeRows = useMemo(() => pack.lifeAtBirth?.observations ?? [], [pack.lifeAtBirth]);
  const nationRows = useMemo(() => pack.nations?.observations ?? [], [pack.nations]);
  const hleRows = useMemo(() => pack.hle?.observations ?? [], [pack.hle]);

  const causeYearList = useMemo(() => causeYears(causeRows.rows), [causeRows.rows]);
  const causeYear = causeYearList.includes(Number(state.year)) ? Number(state.year) : (causeYearList.at(-1) ?? 0);

  let controls: ReactNode = null;
  if (view === "life") {
    controls = (
      <ControlRow>
        <MenuControl label="Place" value={lifePlaces} options={LIFE_PLACES_MENU} onChange={(v) => update({ lifePlaces: v })} />
        <MenuControl label="Measure" value={measure} options={LIFE_MEASURE_MENU} onChange={(v) => update({ measure: v })} />
        <MultiMenuControl
          label="Sex"
          values={sexes}
          options={LIFE_SEX_MENU}
          summary={sexesSummary}
          onChange={(next) => update({ sexes: normalizeSexes(next) })}
        />
        <MenuControl label="Age" value={age} options={LIFE_AGE_MENU} onChange={(v) => update({ age: v })} />
        {lifePlaces !== DEFAULTS.lifePlaces ||
        measure !== DEFAULTS.measure ||
        !sexesMatch(sexes, DEFAULTS.sexes) ||
        age !== DEFAULTS.age ? (
          <ResetButton
            onClick={() =>
              update({
                lifePlaces: DEFAULTS.lifePlaces,
                measure: DEFAULTS.measure,
                sexes: [...DEFAULTS.sexes],
                age: DEFAULTS.age,
              })
            }
          />
        ) : null}
      </ControlRow>
    );
  } else if (view === "deaths") {
    controls = (
      <ControlRow>
        <MenuControl
          label="Measure"
          value={deathMeasure}
          options={DEATH_MEASURE_MENU}
          onChange={(v) => update({ deathMeasure: v })}
        />
        {deathMeasure === "age" ? (
          <MenuControl label="Reading" value={ageReading} options={AGE_READING_MENU} onChange={(v) => update({ ageReading: v })} />
        ) : (
          <MenuControl label="Sex" value={deathSex} options={DEATH_SEX_MENU} onChange={(v) => update({ deathSex: v })} />
        )}
        {deathMeasure === "rate" ? (
          <MenuControl label="Places" value={places} options={DEATH_PLACE_MENU} onChange={(v) => update({ places: v })} />
        ) : null}
        {deathMeasure === "causes" ? (
          <>
            <MenuControl label="Show" value={causeUnit} options={CAUSE_UNIT_MENU} onChange={(v) => update({ causeUnit: v })} />
            <MenuControl label="Place" value={causeNation} options={CAUSE_NATION_MENU} onChange={(v) => update({ causeNation: v })} />
            {causeYearList.length > 0 ? (
              <MenuControl
                label="Year"
                value={String(causeYear)}
                options={causeYearList.map((y) => ({ value: String(y), label: String(y) }))}
                onChange={(v) => update({ year: v })}
              />
            ) : null}
          </>
        ) : null}
        {deathMeasure !== DEFAULTS.deathMeasure ||
        (deathMeasure === "age" ? ageReading !== DEFAULTS.ageReading : deathSex !== DEFAULTS.deathSex) ||
        (deathMeasure === "rate" && places !== DEFAULTS.places) ||
        (deathMeasure === "causes" &&
          (causeUnit !== DEFAULTS.causeUnit ||
            causeNation !== DEFAULTS.causeNation ||
            cause !== DEFAULTS.cause ||
            (causeYearList.length > 0 && causeYear !== causeYearList.at(-1)))) ? (
          <ResetButton
            onClick={() =>
              update({
                deathMeasure: DEFAULTS.deathMeasure,
                deathSex: DEFAULTS.deathSex,
                places: DEFAULTS.places,
                ageReading: DEFAULTS.ageReading,
                causeUnit: DEFAULTS.causeUnit,
                causeNation: DEFAULTS.causeNation,
                cause: DEFAULTS.cause,
                year: "",
              })
            }
          />
        ) : null}
      </ControlRow>
    );
  } else if (view === "illness") {
    // The condition is chosen by clicking its row in the stage (as a leading cause is), so no menu.
    controls =
      condition !== DEFAULTS.condition ? (
        <ControlRow>
          <ResetButton onClick={() => update({ condition: DEFAULTS.condition })} />
        </ControlRow>
      ) : null;
  } else if (view === "disability") {
    controls = (
      <ControlRow>
        <MenuControl
          label="Measure"
          value={disabilityMeasure}
          options={DISABILITY_MEASURE_MENU}
          onChange={(v) => update({ disabilityMeasure: v })}
        />
        {disabilityMeasure === "prevalence" ? (
          <MenuControl label="Sex" value={deathSex} options={DEATH_SEX_MENU} onChange={(v) => update({ deathSex: v })} />
        ) : null}
        {disabilityMeasure === "census" ? (
          <MenuControl
            label="Place"
            value={censusPlace}
            options={CENSUS_PLACE_MENU}
            onChange={(v) => update({ censusPlace: v })}
          />
        ) : null}
        {disabilityMeasure !== DEFAULTS.disabilityMeasure ||
        (disabilityMeasure === "prevalence" && deathSex !== DEFAULTS.deathSex) ||
        (disabilityMeasure === "census" && censusPlace !== DEFAULTS.censusPlace) ? (
          <ResetButton
            onClick={() =>
              update({
                disabilityMeasure: DEFAULTS.disabilityMeasure,
                deathSex: DEFAULTS.deathSex,
                censusPlace: DEFAULTS.censusPlace,
              })
            }
          />
        ) : null}
      </ControlRow>
    );
  } else if (view === "mental") {
    const onSuicide = mentalMeasure === "suicide_rate" || mentalMeasure === "suicide_count";
    controls = (
      <ControlRow>
        <MenuControl
          label="Measure"
          value={mentalMeasure}
          options={MENTAL_MEASURE_MENU}
          onChange={(v) => update({ mentalMeasure: v })}
        />
        {onSuicide ? (
          <MenuControl
            label="Place"
            value={suicidePlace}
            options={SUICIDE_PLACE_MENU}
            onChange={(v) => update({ suicidePlace: v })}
          />
        ) : null}
        {onSuicide || mentalMeasure === "cmhc" ? (
          <MenuControl label="Sex" value={deathSex} options={DEATH_SEX_MENU} onChange={(v) => update({ deathSex: v })} />
        ) : null}
        {mentalMeasure === "qof" ? (
          <MenuControl
            label="Condition"
            value={mentalCondition}
            options={QOF_MENTAL_MENU}
            onChange={(v) => update({ mentalCondition: v })}
          />
        ) : null}
        {mentalMeasure !== DEFAULTS.mentalMeasure ||
        (onSuicide && (suicidePlace !== DEFAULTS.suicidePlace || deathSex !== DEFAULTS.deathSex)) ||
        (mentalMeasure === "cmhc" && deathSex !== DEFAULTS.deathSex) ||
        (mentalMeasure === "qof" && mentalCondition !== DEFAULTS.mentalCondition) ? (
          <ResetButton
            onClick={() =>
              update({
                mentalMeasure: DEFAULTS.mentalMeasure,
                suicidePlace: DEFAULTS.suicidePlace,
                deathSex: DEFAULTS.deathSex,
                mentalCondition: DEFAULTS.mentalCondition,
              })
            }
          />
        ) : null}
      </ControlRow>
    );
  } else if (view === "avoidable") {
    controls = (
      <ControlRow>
        <MenuControl label="Place" value={gapPlace} options={GAP_PLACE_MENU} onChange={(v) => update({ gapPlace: v })} />
        <MenuControl label="Sex" value={avoidSex} options={LIFE_SEX_MENU} onChange={(v) => update({ sexes: [v] })} />
        {gapPlace !== DEFAULTS.gapPlace || avoidSex !== DEFAULTS.sexes[0] ? (
          <ResetButton
            onClick={() => update({ gapPlace: DEFAULTS.gapPlace, sexes: [...DEFAULTS.sexes], age: "0" })}
          />
        ) : null}
      </ControlRow>
    );
  } else {
    controls = (
      <ControlRow>
        <MenuControl
          label="Dataset"
          value={dataset}
          options={DATASET_MENU}
          onChange={(v) => update({ dataset: v })}
        />
        {dataset !== DEFAULTS.dataset ? <ResetButton onClick={() => update({ dataset: DEFAULTS.dataset })} /> : null}
      </ControlRow>
    );
  }

  let stage: StageParts;
  if (view === "life") {
    stage = lifeStage({ measure, sexes, age, places: lifePlaces, atBirth: lifeRows, nations: nationRows, hle: hleRows });
  } else if (view === "deaths") {
    if (deathMeasure === "causes") {
      stage = causesStage({
        unit: causeUnit,
        nation: causeNation,
        sex: deathSex,
        year: causeYear,
        cause,
        onCause: (code) => update({ cause: code }),
        data: causeRows,
        showAll: showAllCauses,
        onShowAll: () => setShowAllCauses(true),
      });
    } else {
      const data = deathMeasure === "rate" ? rateRows : ageRows;
      stage = deathsStage({
        measure: deathMeasure,
        places,
        sex: deathSex,
        ageReading,
        data,
        scotland: places === "nations" ? scotlandRows : undefined,
        northernIreland: places === "nations" ? niRows : undefined,
      });
    }
  } else if (view === "illness") {
    stage = illnessStage({
      condition,
      onCondition: (code) => update({ condition: code }),
      data: illnessRows,
    });
  } else if (view === "disability") {
    stage = disabilityStage({
      measure: disabilityMeasure,
      sex: deathSex,
      censusPlace,
      frs: disabilityRows,
      census: censusDisabilityRows,
    });
  } else if (view === "mental") {
    stage = mentalStage({
      measure: mentalMeasure,
      place: suicidePlace,
      sex: deathSex,
      qofCondition: mentalCondition,
      suicides: mentalRows,
      apms: apmsRows,
      qof: mentalQofRows,
    });
  } else if (view === "avoidable") {
    stage = avoidableStage({ place: gapPlace, sex: avoidSex, data: avoidableGapRows });
  } else {
    const data =
      dataSet.id === "life_uk"
        ? packRows(lifeRows)
        : dataSet.id === "life_nations"
          ? packRows(nationRows)
          : dataSet.id === "hle"
            ? packRows(hleRows)
            : sliceRows;
    stage = dataStage({
      set: dataSet,
      data,
      titleId,
      showAll: showAllRows,
      onShowAll: () => setShowAllRows(true),
    });
  }

  return (
    <>
      <ExplorerHead views={VIEWS} view={view} onView={(id) => update({ view: id })} />
      <FigureStrip figures={stage.figures} />
      {controls}
      <Stage title={VIEWS.find((v) => v.id === view)?.label ?? "Health"} foot={stage.foot}>
        {stage.body}
      </Stage>
    </>
  );
}
