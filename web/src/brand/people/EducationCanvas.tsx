"use client";

/**
 * People Domain 06: Education & Skills (Wave A functional shell).
 *
 * Stable view ids; plain public labels; Data last. No Map (national England only).
 *
 *   pupils       → Pupils
 *   attendance   → Attendance
 *   attainment   → Attainment
 *   destinations → Destinations
 *   data         → Data
 */

import { useCallback, useId, useState, type ReactNode } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import type { PrintOption } from "../PrintSelect";
import {
  ControlRow,
  ExplorerHead,
  FigureStrip,
  MenuControl,
  ResetButton,
  Stage,
  type ExplorerView,
} from "../template";
import {
  ABSENCE,
  ABSENCE_MEASURE_OPTIONS,
  ATTAINMENT8,
  ATTAINMENT_MEASURE_OPTIONS,
  DESTINATION_SHOW_OPTIONS,
  DESTINATIONS,
  EDUCATION_DATASETS,
  FSM,
  GCSE,
  KS2,
  PERSISTENT,
  PUPILS,
  PUPILS_MEASURE_OPTIONS,
  asEducationDataset,
  type AbsenceMeasure,
  type AttainmentMeasure,
  type DestinationShow,
  type EducationDatasetId,
  type PupilsMeasure,
} from "./education-model";
import { attendanceStage } from "./education-attendance";
import { attainmentStage } from "./education-attainment";
import { educationDataStage } from "./education-data";
import { destinationsStage } from "./education-destinations";
import { pupilsStage } from "./education-pupils";
import { packRows, type StageParts } from "./education-shared";
import { useEducationRows } from "./education-slice";
import type { EducationPack } from "./types";

const VIEWS: ExplorerView[] = [
  { id: "pupils", label: "Pupils" },
  { id: "attendance", label: "Attendance" },
  { id: "attainment", label: "Attainment" },
  { id: "destinations", label: "Destinations" },
  { id: "data", label: "Data" },
];

const toMenu = <T extends string>(options: { value: T; label: string }[]): PrintOption<T>[] =>
  options.map((o) => ({ value: o.value, label: o.label }));

const PUPILS_MEASURE_MENU = toMenu(PUPILS_MEASURE_OPTIONS);
const ABSENCE_MEASURE_MENU = toMenu(ABSENCE_MEASURE_OPTIONS);
const ATTAINMENT_MEASURE_MENU = toMenu(ATTAINMENT_MEASURE_OPTIONS);
const DESTINATION_SHOW_MENU = toMenu(DESTINATION_SHOW_OPTIONS);
const DATASET_MENU: PrintOption<EducationDatasetId>[] = EDUCATION_DATASETS.map((d) => ({
  value: d.id,
  label: d.label,
}));

type EducationState = {
  view: string;
  pupilsMeasure: PupilsMeasure;
  absenceMeasure: AbsenceMeasure;
  attainmentMeasure: AttainmentMeasure;
  destinationShow: DestinationShow;
  dataset: EducationDatasetId;
};

const DEFAULTS: EducationState = {
  view: "pupils",
  pupilsMeasure: "headcount",
  absenceMeasure: "overall",
  attainmentMeasure: "ks2",
  destinationShow: "overall",
  dataset: "pupils",
};

function oneOf<T extends string>(raw: string | null, options: { value: T }[], fallback: T): T {
  return options.some((o) => o.value === raw) ? (raw as T) : fallback;
}

function readState(params: URLSearchParams): EducationState {
  return {
    view: oneOf(
      params.get("view"),
      VIEWS.map((v) => ({ value: v.id })),
      DEFAULTS.view,
    ),
    pupilsMeasure: oneOf(params.get("measure"), PUPILS_MEASURE_OPTIONS, DEFAULTS.pupilsMeasure),
    absenceMeasure: oneOf(params.get("absence"), ABSENCE_MEASURE_OPTIONS, DEFAULTS.absenceMeasure),
    attainmentMeasure: oneOf(params.get("attain"), ATTAINMENT_MEASURE_OPTIONS, DEFAULTS.attainmentMeasure),
    destinationShow: oneOf(params.get("show"), DESTINATION_SHOW_OPTIONS, DEFAULTS.destinationShow),
    dataset: asEducationDataset(params.get("dataset")),
  };
}

function writeUrl(pathname: string, st: EducationState) {
  const u = new URLSearchParams(window.location.search);
  u.set("domain", "education");
  u.set("view", st.view);
  for (const key of ["measure", "absence", "attain", "show", "dataset"]) u.delete(key);
  if (st.view === "pupils" && st.pupilsMeasure !== DEFAULTS.pupilsMeasure) u.set("measure", st.pupilsMeasure);
  if (st.view === "attendance" && st.absenceMeasure !== DEFAULTS.absenceMeasure) {
    u.set("absence", st.absenceMeasure);
  }
  if (st.view === "attainment" && st.attainmentMeasure !== DEFAULTS.attainmentMeasure) {
    u.set("attain", st.attainmentMeasure);
  }
  if (st.view === "destinations" && st.destinationShow !== DEFAULTS.destinationShow) {
    u.set("show", st.destinationShow);
  }
  if (st.view === "data" && st.dataset !== DEFAULTS.dataset) u.set("dataset", st.dataset);
  window.history.replaceState(null, "", `${pathname}?${u}`);
}

export function EducationCanvas({ pack }: { pack: EducationPack }) {
  const pathname = usePathname();
  const params = useSearchParams();
  const titleId = useId();
  const [state, setState] = useState<EducationState>(() => readState(params));
  const [showAllRows, setShowAllRows] = useState(false);
  const { view, pupilsMeasure, absenceMeasure, attainmentMeasure, destinationShow, dataset } = state;

  const update = useCallback(
    (patch: Partial<EducationState>) => {
      const next = { ...state, ...patch };
      writeUrl(pathname, next);
      setState(next);
      if (patch.dataset != null || patch.view != null) setShowAllRows(false);
    },
    [pathname, state],
  );

  const onPupils = view === "pupils";
  const onAttendance = view === "attendance";
  const onAttainment = view === "attainment";
  const onDestinations = view === "destinations";
  const onData = view === "data";

  // Prefer pack rows when the domain loaded with the page; fall back to a browser fetch.
  const packPupils = packRows(pack.pupils?.observations);
  const packFsm = packRows(pack.fsm?.observations);
  const packAbsence = packRows(pack.absence?.observations);
  const packPersistent = packRows(pack.persistentAbsence?.observations);
  const packKs2 = packRows(pack.ks2?.observations);
  const packGcse = packRows(pack.gcse?.observations);
  const packA8 = packRows(pack.attainment8?.observations);
  const packDest = packRows(pack.destinations?.observations);

  const needPupils = (onPupils && pupilsMeasure === "headcount") || (onData && dataset === "pupils");
  const needFsm = (onPupils && pupilsMeasure === "fsm") || (onData && dataset === "fsm");
  const needAbsence = (onAttendance && absenceMeasure === "overall") || (onData && dataset === "absence");
  const needPersistent =
    (onAttendance && absenceMeasure === "persistent") || (onData && dataset === "persistent");
  const needKs2 = (onAttainment && attainmentMeasure === "ks2") || (onData && dataset === "ks2");
  const needGcse = (onAttainment && attainmentMeasure === "gcse") || (onData && dataset === "gcse");
  const needA8 = (onAttainment && attainmentMeasure === "a8") || (onData && dataset === "a8");
  const needDest = onDestinations || (onData && dataset === "destinations");

  const slicePupils = useEducationRows(PUPILS, {}, needPupils && packPupils.status !== "ready");
  const sliceFsm = useEducationRows(FSM, {}, needFsm && packFsm.status !== "ready");
  const sliceAbsence = useEducationRows(ABSENCE, {}, needAbsence && packAbsence.status !== "ready");
  const slicePersistent = useEducationRows(
    PERSISTENT,
    {},
    needPersistent && packPersistent.status !== "ready",
  );
  const sliceKs2 = useEducationRows(KS2, {}, needKs2 && packKs2.status !== "ready");
  const sliceGcse = useEducationRows(GCSE, {}, needGcse && packGcse.status !== "ready");
  const sliceA8 = useEducationRows(ATTAINMENT8, {}, needA8 && packA8.status !== "ready");
  const sliceDest = useEducationRows(DESTINATIONS, {}, needDest && packDest.status !== "ready");

  const pupilsData = packPupils.status === "ready" ? packPupils : slicePupils;
  const fsmData = packFsm.status === "ready" ? packFsm : sliceFsm;
  const absenceData = packAbsence.status === "ready" ? packAbsence : sliceAbsence;
  const persistentData = packPersistent.status === "ready" ? packPersistent : slicePersistent;
  const ks2Data = packKs2.status === "ready" ? packKs2 : sliceKs2;
  const gcseData = packGcse.status === "ready" ? packGcse : sliceGcse;
  const a8Data = packA8.status === "ready" ? packA8 : sliceA8;
  const destData = packDest.status === "ready" ? packDest : sliceDest;

  const dataSet = EDUCATION_DATASETS.find((d) => d.id === dataset) ?? EDUCATION_DATASETS[0]!;
  const dataRows =
    dataset === "pupils"
      ? pupilsData
      : dataset === "fsm"
        ? fsmData
        : dataset === "absence"
          ? absenceData
          : dataset === "persistent"
            ? persistentData
            : dataset === "ks2"
              ? ks2Data
              : dataset === "gcse"
                ? gcseData
                : dataset === "a8"
                  ? a8Data
                  : destData;

  let stage: StageParts;
  if (view === "attendance") {
    stage = attendanceStage({ measure: absenceMeasure, overall: absenceData, persistent: persistentData });
  } else if (view === "attainment") {
    stage = attainmentStage({ measure: attainmentMeasure, ks2: ks2Data, gcse: gcseData, a8: a8Data });
  } else if (view === "destinations") {
    stage = destinationsStage({ show: destinationShow, data: destData });
  } else if (view === "data") {
    stage = educationDataStage({
      set: dataSet,
      data: dataRows,
      titleId,
      showAll: showAllRows,
      onShowAll: () => setShowAllRows(true),
    });
  } else {
    stage = pupilsStage({ measure: pupilsMeasure, headcount: pupilsData, fsm: fsmData });
  }

  const controls: ReactNode[] = [];
  if (view === "pupils") {
    controls.push(
      <MenuControl
        key="measure"
        label="Measure"
        value={pupilsMeasure}
        options={PUPILS_MEASURE_MENU}
        onChange={(v) => update({ pupilsMeasure: v })}
      />,
    );
  }
  if (view === "attendance") {
    controls.push(
      <MenuControl
        key="absence"
        label="Measure"
        value={absenceMeasure}
        options={ABSENCE_MEASURE_MENU}
        onChange={(v) => update({ absenceMeasure: v })}
      />,
    );
  }
  if (view === "attainment") {
    controls.push(
      <MenuControl
        key="attain"
        label="Measure"
        value={attainmentMeasure}
        options={ATTAINMENT_MEASURE_MENU}
        onChange={(v) => update({ attainmentMeasure: v })}
      />,
    );
  }
  if (view === "destinations") {
    controls.push(
      <MenuControl
        key="show"
        label="Show"
        value={destinationShow}
        options={DESTINATION_SHOW_MENU}
        onChange={(v) => update({ destinationShow: v })}
      />,
    );
  }
  if (view === "data") {
    controls.push(
      <MenuControl
        key="dataset"
        label="Series"
        value={dataset}
        options={DATASET_MENU}
        onChange={(v) => update({ dataset: v })}
      />,
    );
  }

  const stageTitle =
    view === "pupils"
      ? pupilsMeasure === "headcount"
        ? "Pupils in schools"
        : "Free school meal eligibility"
      : view === "attendance"
        ? absenceMeasure === "overall"
          ? "Overall absence"
          : "Persistent absence"
        : view === "attainment"
          ? ATTAINMENT_MEASURE_OPTIONS.find((o) => o.value === attainmentMeasure)?.label ?? "Attainment"
          : view === "destinations"
            ? "Sustained destinations after key stage 4"
            : dataSet.label;

  return (
    <>
      <ExplorerHead views={VIEWS} view={view} onView={(id) => update({ view: id })} />
      <FigureStrip figures={stage.figures} />
      <ControlRow>
        {controls}
        <ResetButton
          onClick={() => {
            writeUrl(pathname, { ...DEFAULTS, view });
            setState({ ...DEFAULTS, view });
            setShowAllRows(false);
          }}
        />
      </ControlRow>
      <Stage title={stageTitle} meta="England" foot={stage.foot}>
        {stage.body}
      </Stage>
    </>
  );
}
