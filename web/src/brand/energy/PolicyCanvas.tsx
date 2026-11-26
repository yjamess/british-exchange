"use client";

/**
 * Energy Domain 10 — Industrial Policy.
 * Timeline – Promise & delivery (Housing is the reference for both).
 * Timeline: brand DecisionLedger + CatalogueDossier (no Exact Register under the ledger).
 * Promises: DecisionLedger slabs → brand PromiseVerdict (Promised | Delivered; sources in Notes).
 * Events are not Observations. Linked series are context, never effects.
 */

import { energyTerms } from "./terms";
import { useCallback, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useEnergyNavigation } from "./navigation";
import {
  ControlRow,
  ResetButton,
  DecisionLedger,
  EmptyStage,
  ExplorerHead,
  FigureRecord,
  FigureStrip,
  MenuControl,
  PromiseVerdict,
  Stage,
  TimeChart,
  type ExplorerFigure,
  type LedgerEvent,
  type SourceRow,
} from "@/brand";
import { EnergyStageFollow } from "../connections";
import { ENERGY_SOURCE } from "./citations";
import { energySource, spanLabel } from "./source";
import { energyViewHref } from "./views";
import { POLICY_VIEWS } from "./views/policy";
import {
  EMPTY_POLICY_PLEDGES_PACK,
  deliveredOf,
  pledgeIsScored,
  pledgesOf,
  type EnergyPledge,
  type PolicyPledgesPack,
} from "./policy-pledges";
import ledger from "../policy/policy.module.css";
import {
  EMPTY_POLICY_EVENTS_PACK,
  MARK_DATE_LABEL,
  NATION_LABEL,
  TYPE_LABEL,
  eventById,
  formatIso,
  formatIsoShort,
  markDate,
  markYear,
  orderedPolicyEvents,
  statusLabel,
  type PolicyEventsPack,
} from "./policy-events";
import type { PolicyEvent } from "../housing/canvas/policy/types";
import g from "./generation.module.css";
import { explorerClasses as tc } from "../template";

function nationLine(e: PolicyEvent): string {
  const nations = e.nations ?? [];
  if (!nations.length) return e.jurisdiction;
  return nations.map((n) => NATION_LABEL[n]).join(" – ");
}

/** Short public line for the register — dates only; statutory instrument detail stays in Notes. */
function commencementOf(e: PolicyEvent): string {
  if (e.commencements.length > 0) {
    return e.commencements
      .map((c) => (c.date ? formatIso(c.date) : "Date not given"))
      .join(" – ");
  }
  if (e.type === "programme" || e.type === "institution") {
    return "Same as the start date above";
  }
  return "Not stated in the source";
}

/** Primary / official source only on the open card — the rest goes in Notes. */
function cardSources(e: PolicyEvent): { label: string; href: string }[] {
  const preferred = e.sources.filter((src) => src.role === "primary" || src.role === "official");
  const pick = (preferred.length ? preferred : e.sources).slice(0, 2);
  return pick.map((src) => ({
    // Short label: first clause before an em dash / en dash / parenthesis dump.
    label: src.label.split(/\s+[–—]\s+/)[0]!.replace(/\s*\([^)]*\)\s*$/, "").trim() || src.label,
    href: src.url,
  }));
}

/**
 * Open-card view-model. Exchange outlinks (linked indicators) stay off the card —
 * they belong in Notes / Follow, not “Measured context” on the dossier.
 */
function toLedgerEvent(e: PolicyEvent): LedgerEvent {
  return {
    id: e.id,
    year: String(markYear(e) ?? "—"),
    title: e.title,
    typeLabel: TYPE_LABEL[e.type],
    summary: e.summary,
    extent: e.extent,
    citation: e.citation,
    markLabel: MARK_DATE_LABEL[e.type],
    markValue: formatIso(markDate(e)),
    status: statusLabel(e.status),
    applies: nationLine(e),
    commencement: commencementOf(e),
    sources: cardSources(e),
    context: [],
  };
}

/** Plain domain › view label for Notes (no raw query strings). */
function exchangePlace(domain: string, view: string): string {
  const href = energyViewHref(domain, view);
  const q = new URLSearchParams(href.split("?")[1] ?? "");
  const d = (q.get("domain") ?? domain).replace(/-/g, " ");
  const v = q.get("view") ?? view;
  return `${d} › ${v}`;
}

/** Notes when a timeline record is open — full sources + related Exchange places. */
function timelineFootExtras(e: PolicyEvent | null): string[] {
  if (!e) return [];
  const lines: string[] = [];
  for (const src of e.sources) {
    lines.push(`Source – ${src.label}`);
  }
  for (const c of e.commencements) {
    if (c.instrument || c.citation || c.scope) {
      const bits = [c.date ? formatIso(c.date) : null, c.instrument, c.citation].filter(Boolean);
      lines.push(`Came into force – ${bits.join(" – ")}`);
    }
  }
  for (const link of e.linked_indicators) {
    lines.push(`Related – ${link.title} – ${exchangePlace(link.domain, link.view)}`);
  }
  return lines;
}

export function PolicyCanvas({
  policyEvents = EMPTY_POLICY_EVENTS_PACK,
  policyPledges = EMPTY_POLICY_PLEDGES_PACK,
}: {
  policyEvents?: PolicyEventsPack;
  policyPledges?: PolicyPledgesPack;
}) {
  const searchParams = useSearchParams();
  const { sync: writeUrl } = useEnergyNavigation("policy");

  const ordered = useMemo(() => orderedPolicyEvents(policyEvents.events), [policyEvents.events]);
  const pledges = useMemo(() => pledgesOf(policyPledges), [policyPledges]);

  const [view, setView] = useState<"ledger" | "promise" | "data">(() => {
    const v = searchParams.get("view");
    return v === "promise" || v === "data" ? v : "ledger";
  });
  const [dataSet, setDataSet] = useState<"records" | "pledges">(() =>
    searchParams.get("set") === "pledges" ? "pledges" : "records",
  );
  const [openId, setOpenId] = useState<string | null>(() => {
    const fromUrl = searchParams.get("event");
    return fromUrl && eventById(policyEvents.events, fromUrl) ? fromUrl : null;
  });
  const [pledgeId, setPledgeId] = useState<string | null>(() => {
    const fromUrl = searchParams.get("pledge");
    return fromUrl && policyPledges.pledges.some((p) => p.id === fromUrl) ? fromUrl : null;
  });

  const sync = useCallback(
    (nextId: string | null) => {
      setOpenId(nextId);
      writeUrl({ event: nextId });
    },
    [writeUrl],
  );
  const syncPledge = useCallback(
    (nextId: string | null) => {
      setPledgeId(nextId);
      writeUrl({ pledge: nextId });
    },
    [writeUrl],
  );
  const syncView = useCallback(
    (next: string) => {
      const v = next === "promise" || next === "data" ? next : "ledger";
      setView(v);
      writeUrl({
        view: v,
        event: v === "ledger" ? openId : null,
        pledge: v === "promise" ? pledgeId : null,
        set: v === "data" && dataSet === "pledges" ? "pledges" : null,
      });
    },
    [openId, pledgeId, dataSet, writeUrl],
  );
  const syncSet = useCallback(
    (next: string) => {
      const v = next === "pledges" ? "pledges" : "records";
      setDataSet(v);
      writeUrl({ set: v === "pledges" ? "pledges" : null });
    },
    [writeUrl],
  );

  if (view === "data") {
    return (
      <PolicyDataStage
        events={ordered}
        pledges={pledges}
        pack={policyPledges}
        retrieved={policyEvents.retrieved_at}
        set={dataSet}
        onSet={syncSet}
        onView={syncView}
      />
    );
  }

  if (view === "promise") {
    return (
      <PromiseStage
        pack={policyPledges}
        pledges={pledges}
        events={policyEvents.events}
        openId={pledgeId}
        onOpen={syncPledge}
        onView={syncView}
      />
    );
  }

  const ledgerEvents = ordered.map(toLedgerEvent);
  const first = ordered[0];
  const last = ordered.at(-1);
  const span = spanLabel(ordered.flatMap((e) => markYear(e) ?? []));
  const openEvent = openId ? eventById(policyEvents.events, openId) : null;
  const figures: ExplorerFigure[] = [
    {
      label: "Records",
      value: String(ordered.length),
      note: ordered.length
        ? `Checked ${formatIsoShort(policyEvents.retrieved_at)}`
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

  return (
    <>
      <ExplorerHead views={POLICY_VIEWS} view="ledger" onView={syncView} />
      <FigureStrip figures={figures} />
      {openId && (
        <ControlRow>
          <ResetButton onClick={() => sync(null)} />
        </ControlRow>
      )}

      <Stage
        title="Energy policy timeline"
        meta="Open a record to read what it did"
        follow={<EnergyStageFollow domain="policy" view="ledger" label="Policy – Timeline" />}
        foot={
          <FigureRecord
            source={energySource("policy", "ledger", ENERGY_SOURCE.policy, { period: span })}
            definition={[
              "A chronological list of checked industrial and energy decisions.",
              ...(openEvent ? [`Open – ${openEvent.title}.`] : []),
            ]}
            method={[
              "The date on each card is Royal Assent for an Act, or the start date for a programme.",
              "Related charts elsewhere on the Exchange are context — they do not prove the decision caused the change.",
              ...timelineFootExtras(openEvent),
            ]}
            dataHref="/data#energy-industry"
            terms={energyTerms("policy", "ledger")}
          />
        }
      >
        {ordered.length === 0 ? (
          <EmptyStage label="No decisions listed yet">
            The decision ledger has no checked records yet.
          </EmptyStage>
        ) : (
          <DecisionLedger events={ledgerEvents} openId={openId} onSelect={sync} idPrefix="energy-policy" />
        )}
      </Stage>
    </>
  );
}

/* ——— Data — Housing pattern: one table per register, chosen in the outer ControlRow ——— */

function PolicyDataStage({
  events,
  pledges,
  pack,
  retrieved,
  set,
  onSet,
  onView,
}: {
  events: PolicyEvent[];
  pledges: EnergyPledge[];
  pack: PolicyPledgesPack;
  retrieved: string | null | undefined;
  set: "records" | "pledges";
  onSet: (next: string) => void;
  onView: (id: string) => void;
}) {
  const years = events.flatMap((e) => markYear(e) ?? []);
  const span = spanLabel(years);
  const scored = pledges.filter((p) => pledgeIsScored(p, pack)).length;
  const figures: ExplorerFigure[] = [
    { label: "Records", value: String(events.length), note: span ?? "—" },
    { label: "Pledges", value: String(pledges.length), note: "Promise & delivery" },
    { label: "With a delivery chart", value: String(scored), note: `Of ${pledges.length} pledges` },
  ];
  const pledgeSpan = spanLabel(pledges.map((p) => Number(p.made_date.slice(0, 4))).filter(Number.isFinite));
  return (
    <>
      <ExplorerHead views={POLICY_VIEWS} view="data" onView={onView} />
      <FigureStrip figures={figures} />
      <ControlRow>
        <MenuControl
          label="Table"
          value={set}
          options={[
            { value: "records", label: "Policy records" },
            { value: "pledges", label: "Pledges" },
          ]}
          onChange={onSet}
        />
      </ControlRow>
      <Stage
        title={set === "pledges" ? "Data – energy pledges" : "Data – energy policy records"}
        meta={set === "pledges" ? `United Kingdom – ${pledgeSpan ?? "—"}` : `United Kingdom – ${span ?? "—"}`}
        foot={
          <FigureRecord
            source={
              set === "pledges"
                ? energySource("policy", "promise", ENERGY_SOURCE.policyPledges, { period: pledgeSpan })
                : energySource("policy", "data", ENERGY_SOURCE.policy, { period: span })
            }
            definition={
              set === "pledges"
                ? "Every pledge on Promise & delivery: when it was made, by whom, and its target."
                : "Every checked decision on the timeline: its date, type, start date and status."
            }
            method={[
              set === "pledges"
                ? "A delivery chart is shown only where official figures count the same thing, for the same place and period."
                : `Dates are as published: Royal Assent, start or publication, whichever the record marks.${
                    retrieved ? ` Checked against their sources ${formatIso(retrieved)}.` : ""
                  }`,
            ]}
            dataHref="/data#energy-industry"
            terms={energyTerms("policy", "data")}
          />
        }
      >
        {set === "pledges" ? (
          pledges.length === 0 ? (
            <EmptyStage label="No pledges listed yet">The pledge register has no records yet.</EmptyStage>
          ) : (
            <div className={tc.tableGroup}>
              <p className={tc.stageTitle}>Pledges – {pledges.length}</p>
              <div className={tc.tableWrap}>
                <table className={tc.table}>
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
                            : `${formatIn(p.target.unit)(p.target.value)} ${unitOf(p.target.unit)}`}
                        </td>
                        <td>{pledgeIsScored(p, pack) ? "Yes" : "No"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )
        ) : events.length === 0 ? (
          <EmptyStage label="No decisions listed yet">The decision ledger has no checked records yet.</EmptyStage>
        ) : (
          <div className={tc.tableGroup}>
            <p className={tc.stageTitle}>Policy records – {events.length}</p>
            <div className={tc.tableWrap}>
              <table className={tc.table}>
                <thead>
                  <tr>
                    <th scope="col">Date</th>
                    <th scope="col">Record</th>
                    <th scope="col">Type</th>
                    <th scope="col">Start date</th>
                    <th scope="col">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {events.map((e) => {
                    const primary = e.sources.find((x) => x.role === "primary" || x.role === "official");
                    return (
                      <tr key={e.id}>
                        <th scope="row">{formatIso(markDate(e))}</th>
                        <td>
                          {primary ? (
                            <a href={primary.url} target="_blank" rel="noreferrer">
                              {e.title}
                            </a>
                          ) : (
                            e.title
                          )}
                        </td>
                        <td>{TYPE_LABEL[e.type]}</td>
                        <td>{e.commencements.length ? commencementOf(e) : "Not recorded"}</td>
                        <td>{statusLabel(e.status)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </Stage>
    </>
  );
}

/* ——— Promise & delivery — Housing pattern: quote, Promised | Delivered, chart; sources in Notes ——— */

function nationsOf(p: EnergyPledge): string {
  return p.nations
    .map((n) => NATION_LABEL[n.toLowerCase().replace(/ /g, "-") as keyof typeof NATION_LABEL] ?? n)
    .join(" – ");
}

/** ISO period start → reader's period: "2025" (annual, end-of-year figure), "Q4 2024", "Oct 2024". */
function fmtPeriod(iso: string, cadence: string): string {
  const m = /^(\d{4})-(\d{2})/.exec(iso);
  if (!m) return iso;
  const year = m[1]!;
  const month = Number(m[2]);
  if (cadence === "quarterly") return `Q${Math.floor((month - 1) / 3) + 1} ${year}`;
  if (cadence === "monthly") return new Date(Number(year), month - 1, 1).toLocaleDateString("en-GB", { month: "short", year: "numeric" });
  return year;
}

/** TWh: two decimals; below 0.01, enough decimals for two significant digits (0.00, 0.0028, 1.25). */
function fmtTwh(v: number): string {
  const small = v !== 0 && Math.abs(v) < 0.01;
  const dp = small ? 1 - Math.floor(Math.log10(Math.abs(v))) : 2;
  return v.toLocaleString("en-GB", { minimumFractionDigits: dp, maximumFractionDigits: dp });
}

/** Unit-aware figures: capacity in GW, quarterly TWh kept small, shares as percentages. */
function formatIn(unit: string): (v: number) => string {
  if (unit.startsWith("MW")) return (v) => (v / 1000).toLocaleString("en-GB", { maximumFractionDigits: 1 });
  if (unit.startsWith("TWh")) return fmtTwh;
  if (unit === "share-of-generation") return (v) => `${Math.round(v * 100)}`;
  return (v) => Math.round(v).toLocaleString("en-GB");
}

function unitOf(unit: string): string {
  if (unit.startsWith("MW")) return "GW";
  if (unit === "TWh-per-quarter") return "TWh a quarter";
  if (unit === "installations-per-year") return "installations a year";
  if (unit === "MW-production-capacity") return "GW of production capacity";
  if (unit === "share-of-generation") return "% of generation";
  if (unit.startsWith("TWh")) return "TWh";
  return unit.replace(/-/g, " ");
}

function cadenceOf(points: { t: number }[]) {
  const gaps = points.slice(1).map((x, i) => x.t - points[i]!.t);
  const min = gaps.length ? Math.min(...gaps) : 1;
  return min < 0.2 ? ("monthly" as const) : min < 0.5 ? ("quarterly" as const) : ("annual" as const);
}

function madeDate(p: EnergyPledge): string {
  return formatIso(p.made_date);
}

/** Notes rows for the open pledge (Housing `policyFootRows`): the pledge, its sources, the delivery series. */
function promiseFootRows(p: EnergyPledge | null, series: PolicyPledgesPack["delivery"][string] | undefined): SourceRow[] {
  if (!p) return [];
  const rows: SourceRow[] = [{ label: "Pledge", text: `${p.title} – ${p.made_by} – ${madeDate(p)}` }];
  for (const src of p.sources) rows.push({ label: "Pledge source", text: src.label, href: src.url });
  if (series) {
    rows.push({
      label: "Delivery series",
      text: `${series.source.publisher} – ${series.source.title}${series.source.release ? ` – ${series.source.release}` : ""}${p.target.period_note ? `. ${p.target.period_note}` : ""}`,
      href: `/data?record=${series.source.id}`,
    });
  }
  return rows;
}

function pledgeToLedger(p: EnergyPledge): LedgerEvent {
  const t0 = p.target.period_start ? formatIso(p.target.period_start) : null;
  const t1 = p.target.period_end ? formatIso(p.target.period_end) : null;
  const f = formatIn(p.target.unit);
  return {
    id: p.id,
    year: p.made_date.slice(0, 4),
    title: p.title,
    typeLabel: "Pledge",
    summary: p.statement,
    extent:
      p.target.value != null
        ? `${f(p.target.value)} ${unitOf(p.target.unit)}`
        : "No single number was stated",
    citation: p.made_by,
    markLabel: "Made",
    markValue: madeDate(p),
    // Slab register stays light — period and sources live in Notes (empty string hides the row).
    status: "",
    applies: nationsOf(p) || "Not stated",
    commencement: t0 || t1 ? `${t0 ?? "—"} – ${t1 ?? "onward"}` : "",
    sources: [],
    context: [],
  };
}

function PromiseStage({
  pack,
  pledges,
  events,
  openId,
  onOpen,
  onView,
}: {
  pack: PolicyPledgesPack;
  pledges: EnergyPledge[];
  events: PolicyEvent[];
  openId: string | null;
  onOpen: (id: string | null) => void;
  onView: (id: string) => void;
}) {
  const withDeliveryN = pledges.filter((p) => pledgeIsScored(p, pack)).length;
  const open = pledges.find((p) => p.id === openId) ?? null;
  const figures: ExplorerFigure[] = [
    { label: "Pledges", value: String(pledges.length), note: "Quoted from official documents" },
    {
      label: "With a chart",
      value: String(withDeliveryN),
      note: withDeliveryN ? "Where official figures match" : "None yet",
    },
    {
      label: "Open",
      value: open ? open.made_date.slice(0, 4) : "—",
      note: open ? open.title : "Open a pledge to read it",
    },
  ];

  const openSeries = open && pledgeIsScored(open, pack) ? pack.delivery[open.id] : undefined;
  const footRows = promiseFootRows(open, openSeries);
  const madeSpan = spanLabel(pledges.map((p) => Number(p.made_date.slice(0, 4))));
  // Related timeline records for the open pledge — Notes only, not on the card.
  const relatedRecords = (open?.linked_event_ids ?? [])
    .map((id) => eventById(events, id))
    .filter((e): e is PolicyEvent => e != null);

  return (
    <>
      <ExplorerHead views={POLICY_VIEWS} view="promise" onView={onView} />
      <FigureStrip figures={figures} />
      {openId && (
        <ControlRow>
          <ResetButton onClick={() => onOpen(null)} />
        </ControlRow>
      )}

      <Stage
        title="Promises and what was published against them"
        meta="Open a pledge to read the words"
        follow={<EnergyStageFollow domain="policy" view="promise" label="Policy – Promise & delivery" />}
        foot={
          <FigureRecord
            source={energySource("policy", "promise", ENERGY_SOURCE.policyPledges, { period: madeSpan })}
            definition={[
              "Promises quoted from government and party documents.",
              "Where official figures count the same thing, they sit beside the promise.",
              ...footRows.map((row) => row.text),
              ...relatedRecords.map((e) => `Related record – ${e.title}`),
            ]}
            method={[
              "A rise or fall beside a promise does not prove the promise caused it.",
              ...(open?.target.period_note ? [`Period – ${open.target.period_note}`] : []),
            ]}
            dataHref={openSeries ? `/data?record=${openSeries.source.id}` : "/data#energy-industry"}
            terms={energyTerms("policy", "promise")}
          />
        }
      >
        {pledges.length === 0 ? (
          <EmptyStage label="No pledges listed yet">No energy pledges are listed yet.</EmptyStage>
        ) : (
          <div className={g.stack}>
            <DecisionLedger
              events={pledges.map((p) => pledgeToLedger(p))}
              openId={openId}
              onSelect={onOpen}
              empty="No pledges listed."
              idPrefix="energy-promise"
              renderPanel={(ev) => {
                const p = pledges.find((x) => x.id === ev.id);
                if (!p) return null;
                const series = pack.delivery[p.id];
                const d = series ? deliveredOf(p, series.points) : null;
                const withDelivery = pledgeIsScored(p, pack);
                const f = formatIn(p.target.unit);
                const unit = unitOf(p.target.unit);
                const deliveredFigure =
                  withDelivery && d
                    ? d.value != null
                      ? f(d.value)
                      : d.inside.at(-1) != null
                        ? f(d.inside.at(-1)!.v)
                        : null
                    : null;
                const first = d?.inside[0];
                const lastIn = d?.inside.at(-1);
                const cadence = series ? cadenceOf(series.points) : "annual";
                const step = cadence === "quarterly" ? "quarters" : cadence === "monthly" ? "months" : "years";
                const when = (period: string) => fmtPeriod(period, cadence);
                const deliveredWhen =
                  !withDelivery || !d || !lastIn
                    ? ""
                    : p.match?.aggregation === "sum"
                      ? first && first.period !== lastIn.period
                        ? `Total ${when(first.period)} to ${when(lastIn.period)}`
                        : when(lastIn.period)
                      : p.match?.aggregation === "latest"
                        ? when(lastIn.period)
                        : `${d.met ?? 0} of ${d.inside.length} ${step} met the target`;
                const finding = (
                  withDelivery ? p.status_note : (p.not_scored_reason ?? p.status_note)
                )?.trim() || null;
                const applies = nationsOf(p);
                const chartPoints = withDelivery && d ? d.inside : [];
                return (
                  <PromiseVerdict
                    label={p.title}
                    quote={p.statement}
                    made={`${p.made_by} – ${madeDate(p)}${applies ? ` – ${applies}` : ""}`}
                    promised={p.target.value != null ? f(p.target.value) : "—"}
                    unit={p.target.value != null ? unit : "No single number was stated"}
                    delivered={deliveredFigure}
                    deliveredDetail={
                      deliveredFigure != null
                        ? deliveredWhen
                          ? `${unit} – ${deliveredWhen}`
                          : unit
                        : undefined
                    }
                    finding={finding || null}
                  >
                    {withDelivery && series && d && chartPoints.length > 0 ? (
                      <div className={ledger.dossierInstrument}>
                        <p className={ledger.dossierInstrumentLabel}>Official figures</p>
                        <TimeChart
                          series={[
                            {
                              id: "delivered",
                              label: series.source.title,
                              points: chartPoints.map((x) => ({ t: x.t, v: x.v })),
                            },
                            ...(p.target.value != null && p.match?.aggregation !== "sum"
                              ? [
                                  {
                                    id: "target",
                                    label: "Target",
                                    role: "reference" as const,
                                    points: chartPoints.map((x) => ({
                                      t: x.t,
                                      v: p.target.value as number,
                                    })),
                                  },
                                ]
                              : []),
                          ]}
                          cadence={cadence}
                          format={f}
                          zero
                          marks
                          height={200}
                          label={`${p.title}: published delivery`}
                        />
                      </div>
                    ) : null}
                  </PromiseVerdict>
                );
              }}
            />
          </div>
        )}
      </Stage>
    </>
  );
}
