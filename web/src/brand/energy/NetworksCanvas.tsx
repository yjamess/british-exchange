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
  heading = "Biggest connection agreements – MW",
}: {
  lines: TecLine[];
  /** Register ids belong on Data only. */
  showRegisterId?: boolean;
  pin?: string | null;
  /** When true, wrap as a stage panel (Queue view). Data uses tableGroup only. */
  asPanel?: boolean;
  heading?: string;
}) {
  const title = (
    <>
      {heading}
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
  if (c === "ehv") return "22 kV to 66 kV";
  return "All high-voltage lines";
}

/**
 * Plain row label for an SSEN atlas count: what is counted, then the slice ("Overhead line segments – 33 kV").
 * Map rows count what the map draws; register rows count every record, including removed and abandoned.
 */
function ssenCountLabel(notes: string): { group: "map" | "register"; label: string } | null {
  const n = Object.fromEntries(
    notes.split(";").map((p) => p.trim()).filter((p) => p.includes("=")).map((p) => [p.slice(0, p.indexOf("=")), p.slice(p.indexOf("=") + 1)]),
  );
  const kv = (v: string | undefined) => (v ? v.replace(/^(\d+)\.0+ kV$/, "$1 kV").replace(/^(\d+\.\d*?)0+ kV$/, "$1 kV") : "");
  const map = (label: string) => ({ group: "map" as const, label });
  const reg = (label: string) => ({ group: "register" as const, label });
  switch (n.kind) {
    case "atlas_ohl_segments":
      return map("Overhead line segments (22 kV and above)");
    case "atlas_substations":
      return map("Existing primary, grid and switching substations");
    case "ohl_by_network_type":
      return reg(`Overhead line segments – ${n.network_type === "EHV" ? "extra high voltage" : n.network_type === "EHV+" ? "132 kV" : n.network_type === "HV" ? "high voltage" : n.network_type}`);
    case "ohl_by_voltage":
      return reg(`Overhead line segments – ${kv(n.voltage)}`);
    case "substations_by_owner":
      return reg(`Substations – ${n.owner === "SEPD" ? "southern England" : n.owner === "SHEPD" ? "north of Scotland" : n.owner}`);
    case "substations_by_status":
      return reg(`Substations – ${(n.status ?? "").toLowerCase()}`);
    case "substations_by_type":
      return reg(`Substations – ${(n.type ?? "").toLowerCase()}`);
    case "total_overhead_line_segments":
      return reg("All overhead line segments");
    case "total_substations":
      return reg("All substations, including removed and abandoned");
    default:
      return n.kind ? reg(n.kind.replaceAll("_", " ")) : null;
  }
}

export function NetworksCanvas({
  pack,
}: {
  pack: NetworksPack;
}) {
  const searchParams = useSearchParams();
  const { sync: writeUrl } = useEnergyNavigation("networks");
  const tecRows = useMemo(() => pack.tec?.observations ?? [], [pack.tec?.observations]);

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
  const tecRegister = useMemo(() => tecLargestLines(tecLines, tecLines.length), [tecLines]);
  const ssenCountGroups = useMemo(() => {
    const rows = (pack.ssenCounts?.observations ?? []).flatMap((row) => {
      const hit = ssenCountLabel(row.notes ?? "");
      return hit ? [{ ...hit, value: Number(row.value) }] : [];
    });
    return [
      { id: "map", title: "SSEN network – on the map", rows: rows.filter((r) => r.group === "map") },
      { id: "register", title: "SSEN network – whole register", rows: rows.filter((r) => r.group === "register") },
    ].filter((g) => g.rows.length > 0);
  }, [pack.ssenCounts]);
  const tecPin = tecPinLabel(tecRows);
  // "In the queue" means not yet built: contractual rows already marked Built are left out.
  const tecQueued = tecLines.filter((l) => l.status !== "Built");
  const tecProjects = tecUniqueProjects(tecQueued);
  const tecMw = tecTotalMw(tecQueued);
  const tecOverdueMw = tecPin ? tecTotalMw(tecQueued.filter((l) => l.period && l.period < tecPin)) : 0;
  const connectedMw = tecTotalMw(tecBuilt);

  const figures: ExplorerFigure[] =
    view === "queue"
      ? [
          {
            label: "Projects waiting",
            value: tecProjects.toLocaleString("en-GB"),
            note: tecPin ? `As of ${fmtDay(tecPin)}` : "At the register date",
          },
          {
            label: "Capacity in the queue",
            value: `${Math.round(tecMw / 1000).toLocaleString("en-GB")} GW`,
            note:
              tecOverdueMw > 0
                ? `Includes ${fmtMw(tecOverdueMw)} with agreed dates already passed`
                : "Not yet built",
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
              label: "Overhead line segments",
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
        : `Connections queue – Great Britain${tecPin ? ` – as of ${fmtDay(tecPin)}` : ""} – MW`;

  const ssenAsOf = pack.ssenAtlas?.as_of ?? null;
  const dataPeriod =
    tecPin && ssenAsOf
      ? `Registers as of ${fmtDay(tecPin)} and ${fmtDay(ssenAsOf)}`
      : tecPin || ssenAsOf
        ? `Register as of ${fmtDay(tecPin ?? ssenAsOf)}`
        : null;
  const sourceRow =
    view === "data"
      ? energySource("networks", view, `${ENERGY_SOURCE.networksQueue} and ${ENERGY_SOURCE.networksGrid}`, {
          period: dataPeriod,
        })
      : view === "grid"
        ? energySource("networks", view, ENERGY_SOURCE.networksGrid, {
            period: ssenAsOf ? `As of ${fmtDay(ssenAsOf)}` : null,
          })
        : energySource("networks", view, ENERGY_SOURCE.networksQueue, {
            period: tecPin ? `As of ${fmtDay(tecPin)}` : null,
          });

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
            source={sourceRow}
            definition={
              view === "grid"
                ? [
                    "SSEN Distribution substations (primary, grid and bulk supply, and switching) and its higher-voltage overhead lines.",
                    "One network operator so far, covering southern England and the north of Scotland. Not a national map, not underground cables, and not spare capacity.",
                  ]
                : view === "data"
                  ? [
                      "Every connection agreement on the system operator’s register, largest first, and counts of SSEN Distribution substations and overhead line segments.",
                      "Register ids are the system operator’s own codes; the register does not publish project names.",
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
                      "Register ids match the NESO Transmission Entry Capacity register.",
                      "On the map counts what the Map view draws; Whole register counts every record, including removed and abandoned substations.",
                    ]
                  : [
                      "Figures use agreed connection dates and megawatts written in each contract. Already connected is the connected megawatts of built projects at the register date.",
                      "Capacity in the queue adds the megawatts of every project not yet built; projects already built are counted under Already connected.",
                      "Progress reads left to right, from scoping to built. Kind of plant ranks the same megawatts by technology. Great Britain only.",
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
                <QueueLargestTable
                  lines={tecRegister}
                  heading="Every connection agreement – MW"
                  showRegisterId
                  pin={tecPin}
                />
              ) : null}
              {ssenCountGroups.map((group) => (
                <div key={group.id} className={t.tableGroup}>
                  <p className={t.stageTitle}>
                    {group.title}
                    {ssenAsOf ? ` – as of ${fmtDay(ssenAsOf)}` : ""}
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
                        {group.rows.map((row, i) => (
                          <tr key={`${row.label}-${i}`}>
                            <th scope="row">{row.label}</th>
                            <td>{row.value.toLocaleString("en-GB")}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ))}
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
                      <dt>Overhead line segments – {gridLines.length.toLocaleString("en-GB")}</dt>
                      <dd>{lineClassLabel(lineClass)}</dd>
                    </div>
                    <div>
                      <dt>Licence area</dt>
                      <dd>{areaLabel(area)}</dd>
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
                <QueueLargestTable lines={tecTop} pin={tecPin} asPanel />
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
