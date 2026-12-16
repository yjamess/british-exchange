"use client";

/**
 * Economy Domain 10 — Economic policy.
 * Locked shell (Housing / Energy): Timeline – Promise & delivery – Data.
 * Brand DecisionLedger + CatalogueDossier + PromiseVerdict. No ExactRegister under Timeline
 * (tables live on Data). Sources and pledge citations stay in Notes / References — not in
 * the open promise card. Linked series are context, never effects.
 */

import { useCallback, useMemo, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { EconomyStageFollow } from "../connections";
import { TimeChart } from "../instrument/TimeChart";
import {
  ControlRow,
  DecisionLedger,
  EmptyStage,
  ExplorerHead,
  FigureRecord,
  FigureStrip,
  MenuControl,
  PromiseVerdict,
  ResetButton,
  Stage,
  explorerClasses as t,
  type ExplorerFigure,
  type ExplorerView,
  type LedgerEvent,
  type SourceRow,
} from "@/brand";
import s from "../energy/generation.module.css";
import ledger from "../policy/policy.module.css";
import {
  eraOf,
  eventById,
  formatIso,
  formatIsoShort,
  markYear,
  orderedPolicyEvents,
  statusLabel,
  TYPE_LABEL,
} from "../energy/policy-events";
import {
  deliveredOf,
  pledgeIsScored,
  pledgesOf,
  type EnergyPledge,
} from "../energy/policy-pledges";
import type { PolicyEvent, Relationship } from "../housing/canvas/policy/types";
import { ECONOMY_SOURCE, economySource } from "./citations";
import {
  EMPTY_POLICY_EVENTS_PACK,
  EMPTY_POLICY_PLEDGES_PACK,
  POLICY_AREA_LABEL,
  POLICY_AREA_OPTIONS,
  asPolicyArea,
  relationshipSentence,
  toLedgerEvent,
  type PolicyEventsPack,
  type PolicyPledgesPack,
} from "./policy-model";
import type { PolicyPack } from "./types";

/** Public labels — locked. View ids stay stable for share links (ledger / promise / data). */
const VIEWS: ExplorerView[] = [
  { id: "ledger", label: "Timeline" },
  { id: "promise", label: "Promise & delivery" },
  { id: "data", label: "Data" },
];

/** Terms each stage actually uses: pledges speak of the OBR, CPI inflation, debt and GDP; the timeline of fiscal and monetary decisions. */
const PROMISE_TERMS = ["obr", "fiscal-policy", "cpi", "inflation", "mpc", "gdp", "outturn"];
const TIMELINE_TERMS = ["fiscal-policy", "obr", "bank-rate", "mpc", "inflation", "cpi", "gdp"];

type View = "ledger" | "promise" | "data";
type DataSet = "records" | "pledges" | "changes";

function asView(raw: string | null): View {
  // Legacy "changes" / "Decision ledger" URLs → Data / Timeline.
  if (raw === "changes") return "data";
  return VIEWS.some((v) => v.id === raw) ? (raw as View) : "ledger";
}

function asDataSet(raw: string | null, fromView: string | null): DataSet {
  if (fromView === "changes" || raw === "changes") return "changes";
  if (raw === "pledges") return "pledges";
  return "records";
}

function viewLabel(id: string): string {
  return VIEWS.find((v) => v.id === id)?.label ?? "Policy";
}

export function PolicyCanvas({ pack }: { pack: PolicyPack }) {
  const events: PolicyEventsPack =
    pack.policyEvents ?? EMPTY_POLICY_EVENTS_PACK;
  const pledgesPack: PolicyPledgesPack =
    pack.policyPledges ?? EMPTY_POLICY_PLEDGES_PACK;
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [view, setView] = useState<View>(() => asView(searchParams.get("view")));
  const [area, setArea] = useState(() => asPolicyArea(searchParams.get("area")));
  const [eraId, setEraId] = useState<string>(() => searchParams.get("era") ?? "all");
  const [dataSet, setDataSet] = useState<DataSet>(() =>
    asDataSet(searchParams.get("set"), searchParams.get("view")),
  );
  const [openId, setOpenId] = useState<string | null>(() => {
    const fromUrl = searchParams.get("event");
    return fromUrl && eventById(events.events, fromUrl) ? fromUrl : null;
  });
  const [pledgeId, setPledgeId] = useState<string | null>(() => {
    const fromUrl = searchParams.get("pledge");
    return fromUrl && pledgesPack.pledges.some((p) => p.id === fromUrl) ? fromUrl : null;
  });

  const sync = useCallback(
    (next: {
      view?: View;
      area?: string;
      era?: string;
      set?: DataSet;
      event?: string | null;
      pledge?: string | null;
    }) => {
      const v = next.view ?? view;
      const a = next.area ?? area;
      const e = next.era ?? eraId;
      const set = next.set ?? dataSet;
      const ev = next.event !== undefined ? next.event : openId;
      const pl = next.pledge !== undefined ? next.pledge : pledgeId;
      const u = new URLSearchParams(window.location.search);
      u.set("domain", "policy");
      u.set("view", v);
      if (v === "ledger") {
        if (a !== "all") u.set("area", a);
        else u.delete("area");
        if (e !== "all") u.set("era", e);
        else u.delete("era");
        if (ev) u.set("event", ev);
        else u.delete("event");
      } else {
        u.delete("area");
        u.delete("era");
        u.delete("event");
      }
      if (v === "promise" && pl) u.set("pledge", pl);
      else u.delete("pledge");
      if (v === "data") u.set("set", set);
      else u.delete("set");
      window.history.replaceState(null, "", `${pathname}?${u}`);
      if (next.view != null) setView(next.view);
      if (next.area != null) setArea(asPolicyArea(next.area));
      if (next.era != null) setEraId(next.era);
      if (next.set != null) setDataSet(next.set);
      if (next.event !== undefined) setOpenId(next.event);
      if (next.pledge !== undefined) setPledgeId(next.pledge);
    },
    [pathname, view, area, eraId, dataSet, openId, pledgeId],
  );

  const ordered = useMemo(
    () => orderedPolicyEvents(events.events),
    [events.events],
  );
  const titleOf = useCallback(
    (registry: string, id: string) =>
      registry === "economy" ? (eventById(events.events, id)?.title ?? id) : id,
    [events.events],
  );
  const filtered = useMemo(
    () =>
      ordered.filter((e) => {
        if (area !== "all" && e.policy_area !== area) return false;
        if (eraId !== "all" && eraOf(e, events.eras)?.id !== eraId) return false;
        return true;
      }),
    [ordered, area, eraId, events.eras],
  );
  const ledgerEvents = useMemo(
    () => filtered.map((e) => toLedgerEvent(e, titleOf)),
    [filtered, titleOf],
  );
  const pledges = useMemo(() => pledgesOf(pledgesPack), [pledgesPack]);
  const openPledge = pledges.find((p) => p.id === pledgeId) ?? null;

  const figures: ExplorerFigure[] = useMemo(() => {
    if (view === "promise") {
      const withDelivery = pledges.filter((p) => pledgeIsScored(p, pledgesPack)).length;
      return [
        {
          label: "Pledges",
          value: String(pledges.length),
          note: "Quoted from official documents",
        },
        {
          label: "With a delivery chart",
          value: String(withDelivery),
          note: withDelivery ? "Where official figures match the pledge" : "None yet",
        },
        {
          label: "Open",
          value: openPledge ? openPledge.made_date.slice(0, 4) : "—",
          note: openPledge ? openPledge.made_by : "Open a pledge to read it",
        },
      ];
    }
    if (view === "data") {
      const scored = pledges.filter((p) => pledgeIsScored(p, pledgesPack)).length;
      return [
        { label: "Records", value: String(events.events.length), note: "Timeline" },
        { label: "Pledges", value: String(pledges.length), note: "Promise & delivery" },
        {
          label: dataSet === "changes" ? "Changes" : "With a delivery chart",
          value: dataSet === "changes" ? String(events.relationships.length) : String(scored),
          note:
            dataSet === "changes"
              ? "Repeals, amendments and creations"
              : `Of ${pledges.length} pledges`,
        },
      ];
    }
    const first = filtered[0];
    const last = filtered.at(-1);
    return [
      {
        label: "Records",
        value: String(filtered.length),
        note: filtered.length
          ? `Checked against their sources – ${formatIsoShort(events.retrieved_at)}`
          : "None listed yet",
      },
      {
        label: "Earliest",
        value: first ? String(markYear(first) ?? "—") : "—",
        note: first?.title ?? "",
      },
      {
        label: "Latest",
        value: last ? String(markYear(last) ?? "—") : "—",
        note: last?.title ?? "",
      },
    ];
  }, [view, pledges, pledgesPack, openPledge, filtered, events, dataSet]);

  const eraOptions = [
    { value: "all", label: "All eras" },
    ...events.eras.map((e) => ({ value: e.id, label: e.label })),
  ];

  const openSeries =
    openPledge && pledgeIsScored(openPledge, pledgesPack)
      ? pledgesPack.delivery[openPledge.id]
      : undefined;
  const promiseFoot = promiseFootRows(openPledge, openSeries);

  let body: React.ReactNode;
  let foot: React.ReactNode;
  let stageTitle = viewLabel(view);
  let stageMeta: string | undefined;

  if (view === "promise") {
    stageTitle = "Promises and what was published against them";
    stageMeta = "Open a pledge to read the words, and any official figures set beside them";
    foot = (
      <FigureRecord
        terms={PROMISE_TERMS}
        source={economySource(ECONOMY_SOURCE.policyPledges, "United Kingdom", "Register")}
        definition={[
          "Promises quoted from government and party documents.",
          "Where official figures count the same thing, for the same place and period, they sit beside the promise. Otherwise you see the words alone.",
          ...promiseFoot.map((row) => row.text),
        ]}
        method={[
          "Figures that rise or fall with a promise do not prove the promise caused the change.",
          ...(openPledge?.measure_definition ? [openPledge.measure_definition] : []),
          ...(openPledge && !openSeries && openPledge.target.period_note
            ? [openPledge.target.period_note]
            : []),
        ]}
      />
    );
    body =
      pledges.length === 0 ? (
        <EmptyStage label="No pledges listed yet">The pledge register is not available.</EmptyStage>
      ) : (
        <div className={s.stack}>
          <DecisionLedger
            events={pledges.map((p) => pledgeToLedger(p, pledgesPack, events.events))}
            openId={pledgeId}
            onSelect={(id) => sync({ pledge: id })}
            empty="No pledges listed."
            idPrefix="economy-promise"
            renderPanel={(ev) => {
              const p = pledges.find((x) => x.id === ev.id);
              if (!p) return null;
              return <PledgePanel p={p} pack={pledgesPack} />;
            }}
          />
        </div>
      );
  } else if (view === "data") {
    stageTitle =
      dataSet === "pledges"
        ? "Data – economic pledges"
        : dataSet === "changes"
          ? "Data – changes and reversals"
          : "Data – economic policy records";
    foot = (
      <FigureRecord
        terms={dataSet === "pledges" ? PROMISE_TERMS : TIMELINE_TERMS}
        source={economySource(
          dataSet === "pledges" ? ECONOMY_SOURCE.policyPledges : ECONOMY_SOURCE.policy,
          "United Kingdom",
          "Register",
        )}
        definition={
          dataSet === "pledges"
            ? "Every pledge on Promise & delivery: when it was made, by whom, and its target."
            : dataSet === "changes"
              ? "How decisions changed one another: each row is one sourced relationship, read as a sentence."
              : "Every checked decision on the timeline: its year, area, mark date and status."
        }
        method={
          dataSet === "pledges"
            ? "A delivery chart is shown only where official figures count the same thing, for the same place and period."
            : dataSet === "changes"
              ? [
                  "Dates are the day the source gives for the change. A blank date means the source does not give one.",
                  "Sources for each relationship sit in References — not as a column on this table.",
                ]
              : [
                  events.note,
                  events.retrieved_at
                    ? `Checked against their sources ${formatIsoShort(events.retrieved_at)}.`
                    : "",
                ].filter(Boolean)
        }
      />
    );
    body = <PolicyDataBody set={dataSet} events={events} pledges={pledges} pack={pledgesPack} titleOf={titleOf} onOpenEvent={(id) => sync({ view: "ledger", era: "all", area: "all", event: id })} />;
  } else {
    stageTitle = "Economic policy timeline";
    stageMeta = "Open a record to read its catalogue card";
    foot = (
      <FigureRecord
        terms={TIMELINE_TERMS}
        source={economySource(ECONOMY_SOURCE.policy, "United Kingdom", "Register")}
        definition="A chronological list of checked economic decisions: Acts, programmes and institutions."
        method={[
          events.note,
          "Announcement, Royal Assent, commencement and repeal dates stay separate fields. Linked indicators are context only.",
        ]}
      />
    );
    body =
      ledgerEvents.length === 0 ? (
        <EmptyStage label="No decisions listed">No checked record matches this selection yet.</EmptyStage>
      ) : (
        <div className={s.stack}>
          <DecisionLedger
            events={ledgerEvents}
            openId={openId}
            onSelect={(id) => sync({ event: id })}
            idPrefix="economy-policy"
            renderOpen={(ev) => (
              <ConnectedRecords
                id={ev.id}
                relationships={events.relationships}
                events={events.events}
                onOpen={(id) => {
                  const next = eventById(events.events, id);
                  sync({
                    event: id,
                    era: next ? (eraOf(next, events.eras)?.id ?? "all") : "all",
                    area: "all",
                  });
                }}
              />
            )}
          />
        </div>
      );
  }

  const showArea = view === "ledger";
  const showEra = view === "ledger";
  const showReset =
    (showArea && area !== "all") ||
    (showEra && eraId !== "all") ||
    Boolean(openId) ||
    Boolean(pledgeId) ||
    (view === "data" && dataSet !== "records");

  return (
    <>
      <ExplorerHead
        views={VIEWS}
        view={view}
        onView={(id) =>
          sync({
            view: asView(id),
            event: null,
            pledge: null,
            set: id === "data" ? dataSet : undefined,
          })
        }
      />
      <FigureStrip figures={figures} />
      <ControlRow>
        {showArea ? (
          <MenuControl
            label="Policy area"
            value={area}
            options={POLICY_AREA_OPTIONS}
            onChange={(v) => sync({ area: v, event: null })}
          />
        ) : null}
        {showEra ? (
          <MenuControl
            label="Era"
            value={eraId}
            options={eraOptions}
            onChange={(v) => sync({ era: v, event: null })}
          />
        ) : null}
        {view === "data" ? (
          <MenuControl
            label="Table"
            value={dataSet}
            options={[
              { value: "records", label: "Policy records" },
              { value: "pledges", label: "Pledges" },
              { value: "changes", label: "Changes and reversals" },
            ]}
            onChange={(v) => sync({ set: v as DataSet })}
          />
        ) : null}
        {showReset ? (
          <ResetButton
            onClick={() =>
              sync({
                area: "all",
                era: "all",
                event: null,
                pledge: null,
                set: "records",
              })
            }
          />
        ) : null}
      </ControlRow>
      <Stage
        title={stageTitle}
        meta={stageMeta}
        follow={
          <EconomyStageFollow
            domain="policy"
            view={view}
            label={`Policy – ${viewLabel(view)}`}
          />
        }
        foot={foot}
      >
        {body}
      </Stage>
    </>
  );
}

/* ——— Timeline: connected records inside the open catalogue card (Housing pattern) ——— */

function ConnectedRecords({
  id,
  relationships,
  events,
  onOpen,
}: {
  id: string;
  relationships: Relationship[];
  events: PolicyEvent[];
  onOpen: (id: string) => void;
}) {
  const links = relationships
    .filter((r) => r.from === id || r.to === id)
    .map((r) => {
      const otherId = r.from === id ? r.to : r.from;
      const other = eventById(events, otherId);
      return other ? { rel: r, other, outgoing: r.from === id } : null;
    })
    .filter((x): x is NonNullable<typeof x> => x != null);
  if (!links.length) return null;
  return (
    <section aria-label="Connected records">
      <h4 className={ledger.sec}>Connected records</h4>
      <ul className={ledger.destList}>
        {links.map(({ rel, other, outgoing }) => (
          <li key={`${rel.from}-${rel.kind}-${rel.to}`}>
            <button type="button" onClick={() => onOpen(other.id)}>
              {other.title}
            </button>
            <span className={ledger.destNote}>
              {rel.date ? rel.date.slice(0, 4) : "—"} –{" "}
              {outgoing ? statusLabel(rel.kind) : `${statusLabel(rel.kind)} by`}
              {rel.note ? ` – ${rel.note}` : ""}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/* ——— Data: records / pledges / changes (no ExactRegister under Timeline) ——— */

function PolicyDataBody({
  set,
  events,
  pledges,
  pack,
  titleOf,
  onOpenEvent,
}: {
  set: DataSet;
  events: PolicyEventsPack;
  pledges: EnergyPledge[];
  pack: PolicyPledgesPack;
  titleOf: (registry: string, id: string) => string;
  onOpenEvent: (id: string) => void;
}) {
  if (set === "pledges") {
    if (!pledges.length) {
      return (
        <EmptyStage label="No pledges listed yet">The pledge register has no records yet.</EmptyStage>
      );
    }
    return (
      <div className={t.tableGroup}>
        <p className={t.stageTitle}>Pledges – {pledges.length}</p>
        <div className={t.tableWrap}>
          <table className={t.table}>
            <thead>
              <tr>
                <th scope="col">Made</th>
                <th scope="col">Pledge</th>
                <th scope="col">By</th>
                <th scope="col">Target</th>
                <th scope="col">Delivery chart</th>
              </tr>
            </thead>
            <tbody>
              {pledges.map((p) => (
                <tr key={p.id}>
                  <th scope="row">{p.made_date.slice(0, 4)}</th>
                  <td>{p.title}</td>
                  <td>{p.made_by}</td>
                  <td>
                    {p.target.value == null
                      ? "—"
                      : p.target.unit.includes("current-budget")
                        ? "Zero or surplus"
                        : p.target.unit.includes("CPI")
                          ? `${p.target.value}%`
                          : String(p.target.value)}
                  </td>
                  <td>{pledgeIsScored(p, pack) ? "Yes" : "No"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  if (set === "changes") {
    if (!events.relationships.length) {
      return <EmptyStage label="No relationships">No sourced relationships yet.</EmptyStage>;
    }
    return (
      <div className={t.tableGroup}>
        <p className={t.stageTitle}>
          Repeals, amendments and creations – {events.relationships.length}
        </p>
        <div className={t.tableWrap}>
          <table className={t.table}>
            <thead>
              <tr>
                <th scope="col">Date</th>
                <th scope="col">Change</th>
                <th scope="col">Note</th>
              </tr>
            </thead>
            <tbody>
              {[...events.relationships]
                .sort((a, b) => (a.date ?? "9999").localeCompare(b.date ?? "9999"))
                .map((r) => (
                  <tr key={`${r.from}-${r.kind}-${r.to}`}>
                    <td>{r.date ? formatIso(r.date) : "Not given"}</td>
                    <th scope="row">
                      <button
                        type="button"
                        className={t.textButton}
                        onClick={() => onOpenEvent(r.from)}
                      >
                        {relationshipSentence(r, (id) => titleOf("economy", id))}
                      </button>
                    </th>
                    <td>{r.note || "—"}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  if (!events.events.length) {
    return (
      <EmptyStage label="No decisions listed yet">
        The decision ledger has no checked records yet.
      </EmptyStage>
    );
  }
  return (
    <div className={t.tableGroup}>
      <p className={t.stageTitle}>Policy records – {events.events.length}</p>
      <div className={t.tableWrap}>
        <table className={t.table}>
          <thead>
            <tr>
              <th scope="col">Year</th>
              <th scope="col">Title</th>
              <th scope="col">Area</th>
              <th scope="col">Type</th>
              <th scope="col">Status</th>
            </tr>
          </thead>
          <tbody>
            {orderedPolicyEvents(events.events).map((e) => (
              <tr key={e.id}>
                <td>{markYear(e) ?? "—"}</td>
                <th scope="row">
                  <button type="button" className={t.textButton} onClick={() => onOpenEvent(e.id)}>
                    {e.title}
                  </button>
                </th>
                <td>{e.policy_area ? POLICY_AREA_LABEL[e.policy_area] : "—"}</td>
                <td>{TYPE_LABEL[e.type]}</td>
                <td>{statusLabel(e.status)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ——— Promise & delivery (Energy / Housing PromiseVerdict pattern) ——— */

function promiseFootRows(
  p: EnergyPledge | null,
  series: PolicyPledgesPack["delivery"][string] | undefined,
): SourceRow[] {
  if (!p) return [];
  const rows: SourceRow[] = [
    { label: "Pledge", text: `${p.title} – ${p.made_by} – ${formatIso(p.made_date)}` },
  ];
  for (const src of p.sources) {
    rows.push({ label: "Pledge source", text: src.label, href: src.url });
  }
  if (series) {
    rows.push({
      label: "Delivery series",
      text: `${series.source.publisher} – ${series.source.title}${
        series.source.release ? ` – ${series.source.release}` : ""
      }${p.target.period_note ? `. ${p.target.period_note}` : ""}`,
      href: `/data?record=${series.source.id}`,
    });
  }
  return rows;
}

function pledgeToLedger(
  p: EnergyPledge,
  pack: PolicyPledgesPack,
  events: PolicyEvent[],
): LedgerEvent {
  const t0 = p.target.period_start ? formatIso(p.target.period_start) : null;
  const t1 = p.target.period_end ? formatIso(p.target.period_end) : null;
  return {
    id: p.id,
    year: p.made_date.slice(0, 4),
    title: p.title,
    typeLabel: "Pledge",
    summary: p.statement,
    extent:
      p.target.value != null
        ? p.target.unit.includes("current-budget")
          ? "Zero or surplus"
          : p.target.unit.includes("CPI")
            ? `${p.target.value}% a year (CPI)`
            : `${p.target.value} ${p.target.unit.replace(/-/g, " ")}`
        : "No single number was stated",
    citation: p.made_by,
    markLabel: "Made",
    markValue: formatIso(p.made_date),
    status: formatIso(p.made_date),
    applies: p.nations.join(" – ") || "Not stated",
    commencement:
      t0 || t1
        ? `${t0 ?? "—"} – ${t1 ?? "onward"}`
        : (p.target.period_note ?? "Period not stated"),
    // Sources stay in Notes / References — not inside the open card.
    sources: [],
    context: p.linked_event_ids.flatMap((id) => {
      const e = eventById(events, id);
      return e
        ? [
            {
              id: e.id,
              title: e.title,
              href: `/economy?domain=policy&view=ledger&event=${e.id}`,
              note: "Related record",
            },
          ]
        : [];
    }),
  };
}

function PledgePanel({ p, pack }: { p: EnergyPledge; pack: PolicyPledgesPack }) {
  const scored = pledgeIsScored(p, pack);
  const series = pack.delivery[p.id];
  const d = scored && series ? deliveredOf(p, series.points) : null;
  const unit = p.target.unit.replace(/-/g, " ");
  const promisedFigure =
    p.target.value == null
      ? "—"
      : p.target.unit.includes("current-budget")
        ? "Zero or surplus"
        : p.target.unit.includes("CPI")
          ? `${p.target.value}%`
          : String(p.target.value);
  const promisedUnit =
    p.target.value == null
      ? "No single number was stated"
      : p.target.unit.includes("current-budget")
        ? "current budget"
        : p.target.unit.includes("CPI")
          ? "a year (CPI)"
          : unit;
  const deliveredFigure =
    scored && d
      ? d.value != null
        ? d.value.toLocaleString("en-GB", { maximumFractionDigits: 1 })
        : d.inside.at(-1) != null
          ? d.inside.at(-1)!.v.toLocaleString("en-GB", { maximumFractionDigits: 1 })
          : null
      : null;
  const lastIn = d?.inside.at(-1);
  const first = d?.inside[0];
  const deliveredWhen =
    !scored || !d || !lastIn
      ? ""
      : p.match?.aggregation === "sum"
        ? first && first.period !== lastIn.period
          ? `Total ${first.period} to ${lastIn.period}`
          : lastIn.period
        : p.match?.aggregation === "latest"
          ? lastIn.period
          : lastIn.period;
  // Public card line only — period_note / measure_definition stay in Notes.
  const finding =
    (scored ? p.status_note : (p.not_scored_reason ?? p.status_note))?.trim() || null;
  const applies = p.nations.join(" – ");

  return (
    <PromiseVerdict
      label={p.title}
      quote={p.statement}
      made={`${p.made_by} – ${formatIso(p.made_date)}${applies ? ` – ${applies}` : ""}`}
      promised={promisedFigure}
      unit={promisedUnit}
      delivered={deliveredFigure}
      deliveredDetail={
        deliveredFigure != null
          ? deliveredWhen
            ? `${unit} – ${deliveredWhen}`
            : unit
          : undefined
      }
      finding={finding}
    >
      {scored && series && d && d.inside.length > 0 ? (
        <div className={ledger.dossierInstrument}>
          <p className={ledger.dossierInstrumentLabel}>Official figures</p>
          <TimeChart
            series={[
              {
                id: "delivered",
                label: series.source.title,
                points: d.inside.map((x) => ({ t: x.t, v: x.v })),
              },
              ...(p.target.value != null && p.match?.aggregation !== "sum"
                ? [
                    {
                      id: "target",
                      label: "Target",
                      role: "reference" as const,
                      points: d.inside.map((x) => ({
                        t: x.t,
                        v: p.target.value as number,
                      })),
                    },
                  ]
                : []),
            ]}
            cadence="monthly"
            format={(v: number) =>
              v.toLocaleString("en-GB", { maximumFractionDigits: 1 })
            }
            zero
            marks
            height={240}
            label={`${p.title}: published delivery`}
          />
        </div>
      ) : null}
    </PromiseVerdict>
  );
}
