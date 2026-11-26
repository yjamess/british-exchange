"use client";

/**
 * Energy Domain 07 — Power Networks.
 * Views: Queue (Chart | Table on the connections register) – Map (SSEN pilot) – Data.
 * Cable capacity lives on Imports › Connectors. Never invent spare capacity. GB ≠ UK.
 */

import { energyTerms } from "./terms";
import { ReadoutCard } from "../instrument/ReadoutCard";
import { useCallback, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useEnergyNavigation } from "./navigation";
import { StageColumns } from "../instrument/StageColumns";
import { RankBars } from "../instrument/TimeChart";
import { NetworkTopologyMap, lineInArea } from "../charts/NetworkTopologyMap";
import {
  ChartTableControl,
  ControlRow,
  EmptyStage,
  ExplorerHead,
  FigureRecord,
  FigureStrip,
  MenuControl,
  ResetButton,
  Stage,
  asSurfaceRead,
  explorerClasses as t,
  type SurfaceRead,
  type ExplorerFigure,
  type ExplorerView,
} from "../template";
import { EnergyStageFollow } from "../connections";
import { ENERGY_SOURCE } from "./citations";
import { energySource } from "./source";
import {
  SSEN_AREAS,
  SSEN_ATLAS_ID,
  SSEN_LINE_CLASSES,
  TEC_REGISTER_ID,
  TEC_STATUSES,
  filterSsenLines,
  filterSsenSubstations,
  filterTecLines,
  fmtMw,
  parseTecLines,
  tecGatePlain,
  tecLargestLines,
  tecPinLabel,
  tecRankByFamily,
  tecRankByStatus,
  tecStatusPlain,
  tecTotalMw,
  tecUniqueProjects,
  type NetworksPack,
  type SsenArea,
  type SsenLineClass,
  type TecLine,
} from "./networks-model";
import s from "./generation.module.css";

import { NETWORKS_VIEWS } from "./views";

const VIEWS: ExplorerView[] = [...NETWORKS_VIEWS];

/** Progress in process order (scoping → built); anything unlisted goes last. */
function statusOrder(status: string): number {
  const k = (TEC_STATUSES as readonly string[]).indexOf(status);
  return k < 0 ? TEC_STATUSES.length : k;
}

/** ISO date → "5 November 2026". */
const fmtDay = (iso: string | null | undefined) =>
  iso
    ? new Date(`${iso.slice(0, 10)}T00:00:00Z`).toLocaleDateString("en-GB", {
        day: "numeric",
        month: "long",
        year: "numeric",
        timeZone: "UTC",
      })
    : "";

/** Queue table: what the plant is, how big, how far along, when it is agreed to connect. */
function QueueLargestTable({
  lines,
  showRegisterId = false,
  pin,
  asPanel = false,
}: {
  lines: TecLine[];
  showRegisterId?: boolean;
  pin?: string | null;
  /** When true, wrap as a stage panel (Queue view). Data uses tableGroup only. */
  asPanel?: boolean;
}) {
  const title = (
    <>
      Biggest connection agreements – MW
      {pin ? ` – as of ${fmtDay(pin)}` : ""}
    </>
  );
  const table = (
    <div className={t.tableWrap}>
      <table className={t.table}>
        <thead>
          <tr>
            <th scope="col">Kind of plant</th>
            <th scope="col">Capacity</th>
            <th scope="col">Queue stage</th>
            <th scope="col">Progress</th>
            <th scope="col">Agreed from</th>
            {showRegisterId ? <th scope="col">Register id</th> : null}
          </tr>
        </thead>
        <tbody>
          {lines.map((line) => (
            <tr key={line.id}>
              <th scope="row">{line.plantFamily}</th>
              <td>{fmtMw(line.mw)}</td>
              <td>{tecGatePlain(line.gate)}</td>
              <td>{tecStatusPlain(line.status)}</td>
              <td>{fmtDay(line.period)}</td>
              {showRegisterId ? <td>{line.projectNumber}</td> : null}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
  if (asPanel) {
    return (
      <section className={s.panel}>
        <h3 className={t.stageTitle}>{title}</h3>
        {table}
      </section>
    );
  }
  return (
    <div className={t.tableGroup}>
      <p className={t.stageTitle}>{title}</p>
      {table}
    </div>
  );
}

/** Exact ranks for Queue › Table (Housing Ages pattern). */
function QueueRankTable({
  title,
  rows,
}: {
  title: string;
  rows: { id: string; label: string; v: number }[];
}) {
  return (
    <section className={s.panel}>
      <h3 className={t.stageTitle}>{title}</h3>
      <div className={t.tableWrap}>
        <table className={t.table}>
          <thead>
            <tr>
              <th scope="col">Category</th>
              <th scope="col">Capacity</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                <th scope="row">{row.label}</th>
                <td>{fmtMw(row.v)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function asArea(v: string | null): SsenArea {
  return SSEN_AREAS.includes(v as SsenArea) ? (v as SsenArea) : "all";
}

function asLineClass(v: string | null): SsenLineClass {
  return SSEN_LINE_CLASSES.includes(v as SsenLineClass) ? (v as SsenLineClass) : "all";
}

function areaLabel(a: SsenArea): string {
  if (a === "SEPD") return "Southern England";
  if (a === "SHEPD") return "North of Scotland";
  return "Southern England and north of Scotland";
}

function lineClassLabel(c: SsenLineClass): string {
  if (c === "ehv-plus") return "132 kV and above";
  if (c === "ehv") return "33 kV to 66 kV";
  return "All high-voltage lines";
}

export function NetworksCanvas({
  pack,
}: {
  pack: NetworksPack;
}) {
  const searchParams = useSearchParams();
  const { sync: writeUrl } = useEnergyNavigation("networks");
  const tecRows = pack.tec?.observations ?? [];

  const [view, setView] = useState(() =>
    VIEWS.some((v) => v.id === searchParams.get("view")) ? searchParams.get("view")! : "queue",
  );
  const [read, setRead] = useState<SurfaceRead>(() => asSurfaceRead(searchParams.get("read")));
  const [area, setArea] = useState<SsenArea>(() => asArea(searchParams.get("area")));
  const [lineClass, setLineClass] = useState<SsenLineClass>(() => asLineClass(searchParams.get("lines")));
  const [siteId, setSiteId] = useState<string | null>(() => searchParams.get("site"));

  const sync = useCallback(
    (
      patch: Partial<{
        view: string;
        read: SurfaceRead;
        area: SsenArea;
        lines: SsenLineClass;
        site: string | null;
      }>,
    ) => {
      const next = {
        view,
        read,
        area,
        lines: lineClass,
        site: siteId,
        ...patch,
      };
      setView(next.view);
      setRead(next.read);
      setArea(next.area);
      setLineClass(next.lines);
      setSiteId(next.site);
      writeUrl({
        view: next.view,
        // Retired Measure / filter params — keep share links short.
        gate: null,
        status: null,
        family: null,
        basis: null,
        layer: null,
        read: next.view === "queue" && next.read === "table" ? "table" : null,
        area: next.area === "all" ? null : next.area,
        lines: next.lines === "all" ? null : next.lines,
        site: next.site,
      });
    },
    [view, read, area, lineClass, siteId, writeUrl],
  );

  const tecReady = Boolean(pack.tec?.observations.length);
  const gridReady = Boolean(pack.ssenAtlas?.substations.length || pack.ssenAtlas?.lines.length);

  const gridSubs = useMemo(
    () => filterSsenSubstations(pack.ssenAtlas?.substations ?? [], area),
    [pack.ssenAtlas, area],
  );
  const gridLines = useMemo(
    () => filterSsenLines(pack.ssenAtlas?.lines ?? [], area, lineClass, lineInArea),
    [pack.ssenAtlas, area, lineClass],
  );
  const selectedSite = siteId ? gridSubs.find((p) => p.id === siteId) ?? null : null;

  const tecParsed = useMemo(() => parseTecLines(tecRows), [tecRows]);
  // Queue story = contractual agreements. Built connected capacity is a pin-date total only.
  const tecLines = useMemo(
    () => filterTecLines(tecParsed, "contractual", "all", "all"),
    [tecParsed],
  );
  const tecBuilt = useMemo(
    () => filterTecLines(tecParsed, "built", "all", "all"),
    [tecParsed],
  );
  const tecByStatus = useMemo(() => {
    const ranks = tecRankByStatus(tecLines);
    return [...ranks].sort((a, b) => statusOrder(a.id) - statusOrder(b.id));
  }, [tecLines]);
  const tecByFamily = useMemo(
    () =>
      tecRankByFamily(tecLines).map((r) => ({
        id: r.id,
        label: r.label.replace(/ – \d[\d,]* projects$/, "").trim() || r.label,
        v: r.v,
      })),
    [tecLines],
  );
  const tecTop = useMemo(() => tecLargestLines(tecLines, read === "table" ? 25 : 15), [tecLines, read]);
  const tecPin = tecPinLabel(tecRows);
  const tecProjects = tecUniqueProjects(tecLines);
  const tecMw = tecTotalMw(tecLines);
  const connectedMw = tecTotalMw(tecBuilt);

  const figures: ExplorerFigure[] =
    view === "queue"
      ? [
          {
            label: "Projects",
            value: tecProjects.toLocaleString("en-GB"),
            note: "Agreed connection date",
          },
          {
            label: "Capacity in the queue",
            value: fmtMw(tecMw),
            note: "Some projects hold more than one connection",
          },
          {
            label: "Already connected",
            value: fmtMw(connectedMw),
            note: tecPin ? `On the wires – as of ${fmtDay(tecPin)}` : "On the wires at the register date",
          },
        ]
      : view === "grid"
        ? [
            {
              label: "Substations",
              value: gridSubs.length.toLocaleString("en-GB"),
              note: areaLabel(area),
            },
            {
              label: "Overhead lines",
              value: gridLines.length.toLocaleString("en-GB"),
              note: lineClassLabel(lineClass),
            },
            {
              label: "Network operator",
              value: "SSEN",
              note: pack.ssenAtlas?.as_of
                ? `One operator so far – as of ${fmtDay(pack.ssenAtlas.as_of)}`
                : "One operator so far",
            },
          ]
        : [];

  const queueDirty = read !== "chart";
  const gridDirty = area !== "all" || lineClass !== "all" || Boolean(siteId);

  const stageTitle =
    view === "data"
      ? "Data – Power networks"
      : view === "grid"
        ? `Invisible grid – SSEN network – ${areaLabel(area)}`
        : read === "table"
          ? "Connections queue – table"
          : "Connections queue";

  return (
    <>
      <ExplorerHead views={VIEWS} view={view} onView={(id) => sync({ view: id })} />
      {view !== "data" && <FigureStrip figures={figures} />}

      {view !== "data" &&
        ((view === "queue" && tecReady) ||
          (view === "grid" && gridReady) ||
          (view === "queue" && queueDirty) ||
          (view === "grid" && gridDirty)) && (
          <ControlRow>
            {view === "queue" && tecReady && (
              <ChartTableControl value={read} onChange={(v) => sync({ read: v })} />
            )}
            {view === "grid" && gridReady && (
              <>
                <MenuControl
                  label="Area"
                  value={area}
                  options={SSEN_AREAS.map((a) => ({ value: a, label: areaLabel(a) }))}
                  onChange={(v) => sync({ area: v as SsenArea, site: null })}
                />
                <MenuControl
                  label="Lines"
                  value={lineClass}
                  options={SSEN_LINE_CLASSES.map((c) => ({ value: c, label: lineClassLabel(c) }))}
                  onChange={(v) => sync({ lines: v as SsenLineClass })}
                />
              </>
            )}
            {(view === "queue" && queueDirty) || (view === "grid" && gridDirty) ? (
              <ResetButton
                onClick={() =>
                  sync({
                    read: "chart",
                    area: "all",
                    lines: "all",
                    site: null,
                  })
                }
              />
            ) : null}
          </ControlRow>
        )}

      <Stage
        title={stageTitle}
        follow={
          <EnergyStageFollow
            domain="networks"
            view={view}
            selection={{}}
            label={`Networks – ${view}`}
          />
        }
        foot={
          <FigureRecord
            source={energySource(
              "networks",
              view,
              view === "grid" ? ENERGY_SOURCE.networksGrid : ENERGY_SOURCE.networksQueue,
            )}
            definition={
              view === "grid"
                ? [
                    "SSEN Distribution substations (primary, grid and bulk supply, and switching) and its higher-voltage overhead lines.",
                    "One network operator so far, covering southern England and the north of Scotland. Not a national map, not underground cables, and not spare capacity.",
                  ]
                : view === "data"
                  ? [
                      "Tables for the connections queue and the SSEN network counts. Cable flows and capacity are on Energy imports › Connectors.",
                      "Register ids (PRO-…) are NESO’s internal codes — the publisher does not publish public project names on this register.",
                    ]
                  : [
                      "Projects waiting to connect to the high-voltage electricity network in Great Britain, from the system operator’s connections register.",
                      "Chart shows progress and kind of plant. Table shows the same totals and the largest agreements. Not a forecast that a project will connect on its agreed date, and not spare capacity on local wires.",
                    ]
            }
            method={
              view === "grid"
                ? [
                    "Substation positions are converted from Ordnance Survey grid references in the operator's release.",
                    "The map shows substations and overhead lines together. Lines are assigned to an area by latitude, because the release does not name the owning licence area.",
                    "The map leaves out 11 kV overhead lines. © SSEN Distribution. Place names and roads come from the shared basemap.",
                  ]
                : view === "data"
                  ? [
                      "The queue and network tables are registers at a date, not time series.",
                      "Register ids match the NESO Transmission Entry Capacity register. Use them to look a row up in the published spreadsheet.",
                    ]
                  : [
                      "Figures use agreed connection dates and megawatts written in each contract. Already connected in the figure strip is MW Connected for built projects at the register pin date — almost all one progress state, so it is not redrawn as a second chart.",
                      "Megawatt totals add every agreement on the register. One project can hold more than one agreement, so the total is not the same as counting distinct projects.",
                      "Progress reads left to right, from scoping to built. Kind of plant ranks the same megawatts by technology. Use View › Table for exact rows; Data keeps the wider register extract. Great Britain only.",
                    ]
            }
            dataHref={view === "grid" ? `/data?record=${SSEN_ATLAS_ID}` : `/data?record=${TEC_REGISTER_ID}`}
            terms={energyTerms("networks", view)}
          />
        }
      >
        {view === "data" ? (
          !tecReady && !gridReady ? (
            <EmptyStage label="Network series unavailable">
              Network figures are not available right now.
            </EmptyStage>
          ) : (
            <div className={s.stack}>
              {tecLines.length > 0 ? (
                <QueueLargestTable lines={tecLargestLines(tecLines, 25)} showRegisterId pin={tecPin} />
              ) : null}
              {(pack.ssenCounts?.observations.length ?? 0) > 0 ? (
                <div className={t.tableGroup}>
                  <p className={t.stageTitle}>
                    SSEN distribution network atlas – feature counts
                    {pack.ssenAtlas?.as_of ? ` – as of ${fmtDay(pack.ssenAtlas.as_of)}` : ""}
                  </p>
                  <div className={t.tableWrap}>
                    <table className={t.table}>
                      <thead>
                        <tr>
                          <th scope="col">Measure</th>
                          <th scope="col">Count</th>
                        </tr>
                      </thead>
                      <tbody>
                        {pack.ssenCounts!.observations.map((row, i) => {
                          const kind =
                            (row.notes ?? "")
                              .split("; ")
                              .find((p) => p.startsWith("kind="))
                              ?.slice(5) ?? `row ${i + 1}`;
                          return (
                            <tr key={`${kind}-${i}`}>
                              <th scope="row">{kind.replaceAll("_", " ")}</th>
                              <td>{Number(row.value).toLocaleString("en-GB")}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : null}
            </div>
          )
        ) : view === "grid" ? (
          !gridReady ? (
            <EmptyStage label="Invisible Grid pilot unavailable">
              SSEN distribution network atlas figures are not available right now.
            </EmptyStage>
          ) : gridSubs.length === 0 && gridLines.length === 0 ? (
            <EmptyStage label="No network features for this selection">
              Try another area or line class.
            </EmptyStage>
          ) : (
            <div className={s.stack}>
              <div className={s.atlasMap}>
                <NetworkTopologyMap
                  substations={gridSubs}
                  lines={gridLines}
                  label="SSEN Invisible Grid pilot"
                  area={area}
                  selectedId={selectedSite?.id ?? null}
                  onSelect={(id) => sync({ site: id })}
                />
              </div>
              {selectedSite ? (
                <aside className={s.stationRecord} aria-label="Substation evidence">
                  <button type="button" className={t.textButton} onClick={() => sync({ site: null })}>
                    Clear selection
                  </button>
                  <ReadoutCard
                    placement="inline"
                    head={selectedSite.locality || selectedSite.number || selectedSite.id}
                    rows={[
                      { label: "Type", value: selectedSite.type },
                      { label: "Owner", value: selectedSite.owner },
                      ...(selectedSite.operating_area
                        ? [{ label: "Operating area", value: selectedSite.operating_area }]
                        : []),
                      ...(selectedSite.number ? [{ label: "Number", value: selectedSite.number }] : []),
                      ...(selectedSite.class ? [{ label: "Class", value: selectedSite.class }] : []),
                      ...(selectedSite.data_confidence
                        ? [{ label: "Data confidence", value: selectedSite.data_confidence }]
                        : []),
                      {
                        label: "Coordinates",
                        value: `${Math.abs(selectedSite.lat).toFixed(4)}°${selectedSite.lat >= 0 ? "N" : "S"} ${Math.abs(selectedSite.lon).toFixed(4)}°${selectedSite.lon >= 0 ? "E" : "W"}`,
                      },
                    ]}
                  />
                </aside>
              ) : (
                <section className={s.matchingStrip} aria-label="Network selection">
                  <div className={s.matchingCount}>
                    <p className="bo-label">On the map</p>
                    <p className={s.stationValue}>
                      <span className="bo-fig">{gridSubs.length.toLocaleString("en-GB")}</span>
                      <span className="bo-label"> substations</span>
                    </p>
                  </div>
                  <dl className={s.matchingMeta}>
                    <div>
                      <dt>Overhead lines · {gridLines.length.toLocaleString("en-GB")}</dt>
                      <dd>{lineClassLabel(lineClass)}</dd>
                    </div>
                    <div>
                      <dt>Licence area</dt>
                      <dd>{areaLabel(area)}</dd>
                    </div>
                    <div>
                      <dt>Select a square</dt>
                      <dd>Substation evidence opens here</dd>
                    </div>
                  </dl>
                </section>
              )}
            </div>
          )
        ) : view === "queue" ? (
          !tecReady ? (
            <EmptyStage label="Connections queue unavailable">
              Transmission entry capacity figures are not available right now.
            </EmptyStage>
          ) : tecLines.length === 0 ? (
            <EmptyStage label="No projects in the queue">
              The connections register has no agreed-connection rows in this pin.
            </EmptyStage>
          ) : read === "table" ? (
            <div className={s.stack}>
              <QueueRankTable title="By progress – MW" rows={tecByStatus} />
              <QueueRankTable title="By kind of plant – MW" rows={tecByFamily} />
              {tecTop.length > 0 ? (
                <QueueLargestTable lines={tecTop} showRegisterId pin={tecPin} asPanel />
              ) : null}
            </div>
          ) : (
            <div className={s.stack}>
              <section className={s.panel}>
                <h3 className={t.stageTitle}>By progress – MW</h3>
                <StageColumns
                  label="Connection agreements by progress, in order from scoping to built, each square the same capacity"
                  stages={tecByStatus.map((r) => ({ id: r.id, label: r.label, v: r.v }))}
                  format={(v) => fmtMw(v)}
                />
              </section>
              <section className={s.panel}>
                <h3 className={t.stageTitle}>By kind of plant – MW</h3>
                <RankBars
                  label="Connection agreements by kind of plant"
                  rows={tecByFamily.slice(0, 12)}
                  format={(v) => fmtMw(v)}
                />
              </section>
            </div>
          )
        ) : null}
      </Stage>
    </>
  );
}
