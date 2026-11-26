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
  PromiseVerdict,
  Stage,
  TimeChart,
  type ExplorerFigure,
  type LedgerEvent,
} from "@/brand";
import { EnergyStageFollow } from "../connections";
import { ENERGY_SOURCE } from "./citations";
import { energySource } from "./source";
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

function nationLine(e: PolicyEvent): string {
  const nations = e.nations ?? [];
  if (!nations.length) return e.jurisdiction;
  return nations.map((n) => NATION_LABEL[n]).join(" – ");
}

function commencementOf(e: PolicyEvent): string {
  if (e.commencements.length > 0) {
    return e.commencements
      .map((c) => {
        const when = c.date ? formatIso(c.date) : "Date not given";
        const instrument = c.instrument ? ` (${c.instrument})` : "";
        return `${when}${instrument}`;
      })
      .join(" – ");
  }
  if (e.type === "programme" || e.type === "institution") {
    return "No separate commencement date for this record type.";
  }
  return "Not recorded in this register.";
}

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
    sources: e.sources.map((src) => ({ label: src.label, href: src.url })),
    context: e.linked_indicators.map((link) => ({
      id: link.id,
      title: link.title,
      href: energyViewHref(link.domain, link.view),
      note: link.note,
    })),
  };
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

  const [view, setView] = useState<"ledger" | "promise">(() =>
    searchParams.get("view") === "promise" ? "promise" : "ledger",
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
      const v = next === "promise" ? "promise" : "ledger";
      setView(v);
      writeUrl({ view: v, event: v === "ledger" ? openId : null, pledge: v === "promise" ? pledgeId : null });
    },
    [openId, pledgeId, writeUrl],
  );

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
  const open = eventById(policyEvents.events, openId);
  const first = ordered[0];
  const last = ordered.at(-1);
  const figures: ExplorerFigure[] = [
    {
      label: "Records",
      value: String(ordered.length),
      note: ordered.length
        ? `Checked against their sources – ${formatIsoShort(policyEvents.retrieved_at)}`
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
      note: open ? open.title : (last?.title ?? ""),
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
        meta="Open a record to read its catalogue card"
        follow={<EnergyStageFollow domain="policy" view="ledger" label="Policy – Timeline" />}
        foot={
          <FigureRecord
            source={energySource("policy", "ledger", ENERGY_SOURCE.policy)}
            definition={[
              "A chronological list of checked industrial and energy decisions.",
              "Closed rows are solid electric. Open a row for the catalogue card: the story on the left, the register on the right.",
            ]}
            method={[
              policyEvents.note,
              "Assent, commencement and programme publication dates stay separate fields. Linked indicators are context only.",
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

/* ——— Promise & delivery — Housing pattern: quote, Promised | Delivered, chart; sources in Notes ——— */

function nationsOf(p: EnergyPledge): string {
  return p.nations
    .map((n) => NATION_LABEL[n.toLowerCase().replace(/ /g, "-") as keyof typeof NATION_LABEL] ?? n)
    .join(" – ");
}

/** Unit-aware figures: capacity in GW, quarterly TWh kept small, shares as percentages. */
function formatIn(unit: string): (v: number) => string {
  if (unit.startsWith("MW")) return (v) => (v / 1000).toLocaleString("en-GB", { maximumFractionDigits: 1 });
  if (unit.startsWith("TWh")) return (v) => (v === 0 ? "0" : v < 0.01 ? v.toFixed(4) : v.toFixed(2));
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

function pledgeToLedger(p: EnergyPledge, pack: PolicyPledgesPack, events: PolicyEvent[]): LedgerEvent {
  const withDelivery = pledgeIsScored(p, pack);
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
    status: madeDate(p),
    applies: nationsOf(p) || "Not stated",
    commencement: t0 || t1 ? `${t0 ?? "—"} – ${t1 ?? "onward"}` : (p.target.period_note ?? "Period not stated"),
    // Sources stay in the Notes / Reference band — not inside the open card.
    sources: [],
    context: p.linked_event_ids.flatMap((id) => {
      const e = eventById(events, id);
      return e
        ? [
            {
              id: e.id,
              title: e.title,
              href: `/energy?domain=policy&view=ledger&event=${e.id}`,
              note: "Related record",
            },
          ]
        : [];
    }),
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
      note: withDeliveryN ? "Where official figures match the pledge" : "None yet",
    },
    {
      label: "Open",
      value: open ? open.made_date.slice(0, 4) : "—",
      note: open ? open.made_by : "Open a pledge to read it",
    },
  ];

  const openSeries = open ? pack.delivery[open.id] : undefined;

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
        meta="Open a pledge to read the words, and any official figures set beside them"
        follow={<EnergyStageFollow domain="policy" view="promise" label="Policy – Promise & delivery" />}
        foot={
          <FigureRecord
            source={energySource("policy", "promise", ENERGY_SOURCE.policyPledges)}
            definition={[
              "Promises quoted from government and party documents.",
              "Where official figures count the same thing, for the same place and period, they sit beside the promise. Otherwise you see the words alone.",
            ]}
            method={[
              "Figures that rise or fall with a promise do not prove the promise caused the change.",
              ...(open
                ? [
                    `Pledge – ${open.title} – ${open.made_by} – ${madeDate(open)}.`,
                    ...open.sources.map((src) => `Pledge source – ${src.label}.`),
                    ...(open.measure_definition ? [`How it is counted – ${open.measure_definition}`] : []),
                    ...(open.target.period_note ? [`Period – ${open.target.period_note}`] : []),
                    ...(openSeries
                      ? [
                          `Delivery series – ${openSeries.source.publisher} – ${openSeries.source.title}${openSeries.source.release ? ` – ${openSeries.source.release}` : ""}.`,
                        ]
                      : []),
                  ]
                : []),
            ]}
            dataHref="/data#energy-industry"
            terms={energyTerms("policy", "promise")}
          />
        }
      >
        {pledges.length === 0 ? (
          <EmptyStage label="No pledges listed yet">No energy pledges are listed yet.</EmptyStage>
        ) : (
          <div className={g.stack}>
            <DecisionLedger
              events={pledges.map((p) => pledgeToLedger(p, pack, events))}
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
                const f = formatIn(p.match?.unit ?? p.target.unit);
                const unit = unitOf(p.match?.unit ?? p.target.unit);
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
                const deliveredWhen =
                  !withDelivery || !d || !lastIn
                    ? ""
                    : p.match?.aggregation === "sum"
                      ? first && first.period !== lastIn.period
                        ? `Total ${first.period} to ${lastIn.period}`
                        : lastIn.period
                      : p.match?.aggregation === "latest"
                        ? lastIn.period
                        : `${d.met ?? 0} of ${d.inside.length} ${step} met the target`;
                // Public card line only — never period_note / measure_definition (those stay in Notes).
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
                                    points: chartPoints.map((x) => ({ t: x.t, v: p.target.value as number })),
                                  },
                                ]
                              : []),
                          ]}
                          cadence={cadence}
                          format={f}
                          zero
                          marks
                          height={240}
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
