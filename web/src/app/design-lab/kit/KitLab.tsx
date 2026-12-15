"use client";

/**
 * Design lab — inventory of shared instruments used on Housing, Energy and Economy.
 * Mock numbers only. Sector-custom instruments are listed so reuse gaps are visible.
 */

import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";
import {
  TimeChart,
  RankBars,
  SeriesLegend,
  EventRail,
  DecisionLedger,
  RegionMap,
  WorldChoropleth,
  ReadoutCard,
  BlockSquares,
  CalendarSquares,
  TileBridge,
  SquareStacks,
  ToneGrid,
  StepRows,
  Busbar,
  StageColumns,
  ChartRecorder,
  DurationCurve,
  GlyphRows,
  LabelledColumns,
} from "@/brand";
import { ChangeRows } from "@/brand/instrument/TimeChart";
import { CUSTOM } from "./custom";
import {
  MOCK_BARS,
  MOCK_BLOCKS,
  MOCK_BRIDGE,
  MOCK_BUSBAR,
  MOCK_CALENDAR,
  MOCK_CHANGE,
  MOCK_DURATION,
  MOCK_GLYPH_ROWS,
  MOCK_GLYPHS,
  MOCK_LABELLED,
  MOCK_LEDGER,
  MOCK_LEGEND,
  MOCK_LINE,
  MOCK_RAIL,
  MOCK_RANKS,
  MOCK_RECORDER,
  MOCK_REGIONS,
  MOCK_STACKS,
  MOCK_STAGES,
  MOCK_STEPS,
  MOCK_TONE_COLS,
  MOCK_TONE_ROWS,
  MOCK_TONE_THRESHOLDS,
  MOCK_WORLD,
  fmtGbp,
  fmtGw,
  fmtNum,
  fmtPct,
  mockStackShares,
  mockToneCell,
} from "./mock";
import s from "./kit.module.css";

const TOC = [
  { id: "charts", label: "Charts" },
  { id: "ranks", label: "Ranks & change" },
  { id: "instruments", label: "Instruments" },
  { id: "maps", label: "Maps" },
  { id: "policy", label: "Policy" },
  { id: "custom", label: "Sector-custom" },
] as const;

function Card({
  id,
  name,
  path,
  used,
  note,
  children,
}: {
  id?: string;
  name: string;
  path: string;
  used: string;
  note: string;
  children: ReactNode;
}) {
  return (
    <article className={s.card} id={id}>
      <header className={s.cardHead}>
        <h3>{name}</h3>
        <div className={s.meta}>
          <span>
            <code>{path}</code>
          </span>
          <span>Used on {used}</span>
        </div>
        <p className={s.note}>{note}</p>
      </header>
      <div className={s.stage}>{children}</div>
    </article>
  );
}

export function KitLab() {
  const stack = useMemo(() => mockStackShares(), []);
  const [railId, setRailId] = useState<string | null>(MOCK_RAIL[0]!.id);
  const [region, setRegion] = useState<string | null>(MOCK_REGIONS[0]?.code ?? null);
  const [country, setCountry] = useState<string | null>("FRA");
  const [ledgerId, setLedgerId] = useState<string | null>(null);
  const [sector, setSector] = useState<"All" | "Housing" | "Energy" | "Economy">("All");

  const custom = CUSTOM.filter((c) => sector === "All" || c.sector === sector);

  return (
    <main className={`bo-wrap ${s.page}`}>
      <header className={s.head}>
        <div className={s.navRow}>
          <Link href="/design-lab">← Design lab</Link>
          <Link href="/housing">Housing</Link>
          <Link href="/energy">Energy</Link>
          <Link href="/economy">Economy</Link>
        </div>
        <p className="bo-label">Design lab / Component kit</p>
        <h1 className="bo-d1">What the three sectors already share.</h1>
        <p className="bo-prose">
          Live mockups of the shared chart, map and instrument kit from{" "}
          <code>@/brand</code>, plus a list of sector-only custom pieces. Numbers here are
          invented — this page is for reuse, not statistics.
        </p>
      </header>

      <nav className={s.toc} aria-label="Kit sections">
        {TOC.map((t) => (
          <a key={t.id} href={`#${t.id}`}>
            {t.label}
          </a>
        ))}
      </nav>

      <section className={s.section} id="charts" aria-labelledby="charts-title">
        <div className={s.sectionHead}>
          <p className="bo-label">01 / Shared</p>
          <h2 id="charts-title" className="bo-d3">
            TimeChart
          </h2>
          <p>
            One component, three kinds: line, bars, stack. Provisional is dotted. Gaps are
            dashed. Multi-series names sit in <code>SeriesLegend</code> under the plot.
          </p>
        </div>
        <div className={s.grid}>
          <Card
            name="TimeChart · line"
            path="instrument/TimeChart.tsx"
            used="Housing, Energy, Economy (almost every History / Over time tab)"
            note="Default form for a series through time. Motion on; leaders off."
          >
            <TimeChart
              series={MOCK_LINE}
              cadence="annual"
              format={fmtNum}
              height={280}
              motion={false}
              label="Mock line chart"
            />
          </Card>
          <Card
            name="TimeChart · bars"
            path="instrument/TimeChart.tsx · kind=&quot;bars&quot;"
            used="Housing supply, Energy generation totals, Economy spending levels"
            note="Column grammar for annual or quarterly levels. Always includes zero."
          >
            <TimeChart
              series={MOCK_BARS}
              kind="bars"
              cadence="annual"
              format={fmtNum}
              height={260}
              motion={false}
              label="Mock bar chart"
            />
          </Card>
          <Card
            name="TimeChart · stack"
            path="instrument/TimeChart.tsx · kind=&quot;stack&quot;"
            used="Energy mix, Economy composition, Housing tenure shares"
            note="Shares that sum to 1. Axis prints as percent unless overridden."
          >
            <TimeChart
              series={stack}
              kind="stack"
              cadence="annual"
              format={fmtPct}
              height={280}
              motion={false}
              label="Mock stack chart"
            />
          </Card>
          <Card
            name="SeriesLegend"
            path="instrument/SeriesLegend.tsx"
            used="Under every multi-series TimeChart"
            note="Open key — swatch, name, optional latest value. Never a boxed card."
          >
            <SeriesLegend items={MOCK_LEGEND} />
          </Card>
          <Card
            name="EventRail"
            path="instrument/EventRail.tsx"
            used="Policy timelines paired with TimeCharts"
            note="Dated events on the same time axis as charts below. Not data points."
          >
            <EventRail
              marks={MOCK_RAIL}
              time={[2014, 2025]}
              selected={railId}
              onSelect={setRailId}
              label="Mock event rail"
            />
            <TimeChart
              series={MOCK_LINE.slice(0, 1)}
              cadence="annual"
              format={fmtNum}
              height={200}
              motion={false}
              sharedTime={[2014, 2025]}
              label="Mock series under the rail"
            />
          </Card>
          <Card
            name="LabelledColumns"
            path="instrument/LabelledColumns.tsx"
            used="Economy anatomy and similar level series"
            note="Owner-preferred bar form: value above the column, hatch for provisional."
          >
            <LabelledColumns
              columns={MOCK_LABELLED}
              format={fmtNum}
              label="Mock labelled columns"
              readoutLabel="Value"
              height={140}
            />
          </Card>
        </div>
      </section>

      <section className={s.section} id="ranks" aria-labelledby="ranks-title">
        <div className={s.sectionHead}>
          <p className="bo-label">02 / Shared</p>
          <h2 id="ranks-title" className="bo-d3">
            Ranks and change
          </h2>
          <p>Category comparisons and “how far has each place moved?” — not Map substitutes.</p>
        </div>
        <div className={s.grid}>
          <Card
            name="RankBars"
            path="instrument/TimeChart.tsx · RankBars"
            used="Housing, Energy, Economy — latest-period place or category ranks"
            note="One shared scale. Optional reference hairline. Signed values grow from mid-track."
          >
            <RankBars
              rows={MOCK_RANKS}
              reference={{ label: "England", v: 300 }}
              format={fmtGbp}
              label="Mock rank bars"
              motion={false}
            />
          </Card>
          <Card
            name="ChangeRows"
            path="instrument/TimeChart.tsx · ChangeRows"
            used="Housing / Energy region change readings"
            note="Open square = first period, solid = latest, joined by a rule."
          >
            <ChangeRows
              rows={MOCK_CHANGE}
              reference={{ label: "England", from: 220, to: 300 }}
              fromLabel="2014"
              toLabel="2025"
              format={fmtGbp}
              label="Mock change rows"
            />
          </Card>
        </div>
      </section>

      <section className={s.section} id="instruments" aria-labelledby="instruments-title">
        <div className={s.sectionHead}>
          <p className="bo-label">03 / Shared</p>
          <h2 id="instruments-title" className="bo-d3">
            Counting and process instruments
          </h2>
          <p>
            One-ink forms from <code>web/src/brand/instrument/</code>. Prefer these before a new
            custom machine.
          </p>
        </div>
        <div className={s.grid}>
          <Card
            name="ToneGrid"
            path="instrument/ToneGrid.tsx"
            used="Economy prices calendars; Energy / Housing two-way grids"
            note="Same seven stepped tones as the maps. Provisional = hatch."
          >
            <ToneGrid
              label="Mock tone grid"
              rowLabel="Region"
              rows={MOCK_TONE_ROWS}
              cols={MOCK_TONE_COLS}
              cell={mockToneCell}
              thresholds={MOCK_TONE_THRESHOLDS}
              format={fmtNum}
              legendTitle="Mock change"
              describe={(r, c, cell) =>
                `${MOCK_TONE_ROWS[r]?.label} · ${MOCK_TONE_COLS[c]?.label}: ${cell?.v ?? "—"}`
              }
            />
          </Card>
          <Card
            name="BlockSquares"
            path="instrument/BlockSquares.tsx"
            used="Housing renting squares; Economy counted forms"
            note="Quantities counted in squares at one fixed scale. Blocks never add."
          >
            <BlockSquares
              blocks={MOCK_BLOCKS}
              per={2}
              unit="units"
              label="Mock block squares"
              head="Mock stock and flow"
            />
          </Card>
          <Card
            name="SquareStacks"
            path="instrument/SquareStacks.tsx"
            used="Economy composition (100 squares)"
            note="Part-to-whole waffle that restacks into ranked columns."
          >
            <SquareStacks
              parts={MOCK_STACKS}
              label="Mock square stacks"
              head="Mock composition"
              unit="£1 of every £100"
            />
          </Card>
          <Card
            name="CalendarSquares"
            path="instrument/CalendarSquares.tsx"
            used="Economy Debt › Repayment calendar"
            note="Amounts due by period, counted up in squares."
          >
            <CalendarSquares
              columns={MOCK_CALENDAR}
              per={5}
              unit="£bn"
              label="Mock repayment calendar"
              keyItems={[
                { print: "solid", label: "Gilts" },
                { print: "hatch", label: "Bills" },
              ]}
            />
          </Card>
          <Card
            name="TileBridge"
            path="instrument/TileBridge.tsx"
            used="Economy debt bridge / balance walks"
            note="Something added up or taken away on one spine."
          >
            <TileBridge
              rows={MOCK_BRIDGE}
              label="Mock tile bridge"
              head="Mock period"
              format={(v, kind) => (kind === "step" ? `${v > 0 ? "+" : ""}${fmtNum(v)}` : fmtNum(v))}
            />
          </Card>
          <Card
            name="StepRows"
            path="instrument/StepRows.tsx"
            used="Energy balances; Economy budget walks"
            note="RankBars grammar for a flow read top to bottom."
          >
            <StepRows
              rows={MOCK_STEPS}
              format={fmtNum}
              label="Mock step rows"
              keyLabels={{ total: "Level", step: "Taken off" }}
            />
          </Card>
          <Card
            name="Busbar"
            path="instrument/Busbar.tsx"
            used="Energy interconnectors / networks"
            note="Feeders from one bus on a shared scale."
          >
            <Busbar rows={MOCK_BUSBAR} bus="GB system (mock)" format={fmtGw} label="Mock busbar" />
          </Card>
          <Card
            name="StageColumns"
            path="instrument/StageColumns.tsx"
            used="Housing planning / supply stages"
            note="Process left to right: one column of squares per stage."
          >
            <StageColumns stages={MOCK_STAGES} format={fmtNum} label="Mock stage columns" />
          </Card>
          <Card
            name="GlyphRows"
            path="instrument/GlyphRows.tsx"
            used="Energy / Economy isotype counting"
            note="One glyph = a fixed quantity. Never stretch a glyph to mean more."
          >
            <GlyphRows
              label="Mock glyph rows"
              rows={MOCK_GLYPH_ROWS}
              glyphs={MOCK_GLYPHS}
              unit="1 unit"
              size={28}
            />
          </Card>
          <div className={s.split}>
            <Card
              name="ChartRecorder"
              path="instrument/ChartRecorder.tsx"
              used="Energy half-hourly demand"
              note="Fine-grained pen on recorder paper. Gaps lift the pen."
            >
              <ChartRecorder
                label="Mock recorder"
                values={MOCK_RECORDER.values}
                perDay={MOCK_RECORDER.perDay}
                days={MOCK_RECORDER.days}
                periodLabel={MOCK_RECORDER.periodLabel}
                format={fmtGw}
                readoutLabel="Demand"
                height={240}
              />
            </Card>
            <Card
              name="DurationCurve"
              path="instrument/DurationCurve.tsx"
              used="Energy load duration"
              note="Values ranked high → low. X axis is share of periods, not time."
            >
              <DurationCurve
                label="Mock duration curve"
                values={MOCK_DURATION.values}
                periods={MOCK_DURATION.periods}
                periodWord={MOCK_DURATION.periodWord}
                format={fmtGw}
                readoutLabel="Level"
                height={240}
              />
            </Card>
          </div>
          <Card
            name="ReadoutCard"
            path="instrument/ReadoutCard.tsx"
            used="Inspection on charts, maps and instruments"
            note="Shared hover / focus card. Charts own placement; this is the face."
          >
            <ReadoutCard
              placement="inline"
              head="Mock period · 2024"
              rows={[
                { label: "Series A", value: "58.2", tone: "var(--bo-chart-1)" },
                { label: "Series B", value: "41.0", tone: "var(--bo-chart-2)" },
                { label: "Status", value: "Final" },
              ]}
            />
          </Card>
        </div>
      </section>

      <section className={s.section} id="maps" aria-labelledby="maps-title">
        <div className={s.sectionHead}>
          <p className="bo-label">04 / Shared</p>
          <h2 id="maps-title" className="bo-d3">
            Maps
          </h2>
          <p>
            Place series use maps, not RankBars alone. Deeper map studies live at{" "}
            <Link href="/design-lab/maps">/design-lab/maps</Link>.
          </p>
        </div>
        <div className={s.grid}>
          <Card
            name="RegionMap"
            path="map/RegionMap.tsx"
            used="Energy Prices / Consumption; Economy Wages geography; Manufacturing"
            note="English regions (or UK nations) on InkMap. Explorer stages use size=&quot;wide&quot;."
          >
            <div className={s.mapStage}>
              <RegionMap
                data={MOCK_REGIONS}
                selected={region}
                onSelect={setRegion}
                label="Mock region map"
                legendFormat={fmtGbp}
                legendUnit="mock index"
                size="wide"
              />
            </div>
          </Card>
          <Card
            name="WorldChoropleth"
            path="map/WorldChoropleth.tsx"
            used="Economy Trade; Energy Imports lifelines"
            note="SVG world choropleth in the same tone grammar. Optional arcs to the UK."
          >
            <div className={s.mapStage}>
              <WorldChoropleth
                data={MOCK_WORLD}
                selected={country}
                onSelect={setCountry}
                label="Mock world map"
                legendFormat={fmtNum}
                legendUnit="mock score"
                size="wide"
              />
            </div>
          </Card>
          <article className={s.card}>
            <header className={s.cardHead}>
              <h3>Also in the map family</h3>
              <p className={s.note}>
                <strong>AreaMap</strong> — local-authority choropleth (Housing atlas).{" "}
                <strong>StationPointMap</strong> / <strong>FieldPointMap</strong> — generation sites
                and field points on InkMap. <strong>MapLegend</strong> — shared tone key. Prefer
                these over a new SVG map.
              </p>
            </header>
          </article>
        </div>
      </section>

      <section className={s.section} id="policy" aria-labelledby="policy-title">
        <div className={s.sectionHead}>
          <p className="bo-label">05 / Shared</p>
          <h2 id="policy-title" className="bo-d3">
            Policy ledger
          </h2>
          <p>
            Housing is the reference. Energy and Economy map their events into the same view-model.
            Lab studies: <Link href="/design-lab/policy-ledger">/design-lab/policy-ledger</Link>.
          </p>
        </div>
        <div className={s.grid}>
          <Card
            name="DecisionLedger + CatalogueDossier"
            path="policy/DecisionLedger.tsx"
            used="Housing Policy; Energy Policy; Economy Policy"
            note="Electric closed slabs → paper open catalogue card. One open at a time."
          >
            <DecisionLedger
              events={MOCK_LEDGER}
              openId={ledgerId}
              onSelect={setLedgerId}
              idPrefix="kit-ledger"
            />
          </Card>
        </div>
      </section>

      <section className={s.section} id="custom" aria-labelledby="custom-title">
        <div className={s.sectionHead}>
          <p className="bo-label">06 / Sector-only</p>
          <h2 id="custom-title" className="bo-d3">
            Custom instruments (do not duplicate lightly)
          </h2>
          <p>
            Screenshots from the live explorers. Filter by sector. Where a shared form is close, it
            is noted as a prefer. Click a shot to open the live page.
          </p>
        </div>
        <div className={s.filters} role="group" aria-label="Filter by sector">
          {(["All", "Housing", "Energy", "Economy"] as const).map((f) => (
            <button
              key={f}
              type="button"
              aria-pressed={sector === f}
              onClick={() => setSector(f)}
            >
              {f}
            </button>
          ))}
        </div>
        <div className={s.customGrid}>
          {custom.map((c) => (
            <article key={`${c.sector}-${c.name}`} className={s.customCard}>
              <Link href={c.href} className={s.shotLink} aria-label={`Open live ${c.name}`}>
                {/* eslint-disable-next-line @next/next/no-img-element -- static lab captures */}
                <img
                  className={s.shot}
                  src={`/design-lab/kit/${c.shot}.png?v=5`}
                  alt={`Stage for ${c.name}`}
                  loading="lazy"
                  onError={(e) => {
                    e.currentTarget.style.display = "none";
                    const fallback = e.currentTarget.nextElementSibling;
                    if (fallback instanceof HTMLElement) fallback.dataset.show = "true";
                  }}
                />
                <span className={s.shotFallback}>Live page →</span>
              </Link>
              <div className={s.metaBlock}>
                <span className={s.sector}>{c.sector}</span>
                <strong>{c.name}</strong>
                <p>{c.where}</p>
                <p>{c.note}</p>
                <p>
                  <code>web/src/brand/{c.path}</code>
                </p>
                {c.prefer ? <p className={s.prefer}>Prefer if possible: {c.prefer}</p> : null}
                <p>
                  <Link href={c.href}>Open live →</Link>
                </p>
              </div>
            </article>
          ))}
        </div>
      </section>

      <footer className={s.foot}>
        Shared kit import: <code>import {"{ TimeChart, RankBars, … }"} from &quot;@/brand&quot;</code>.
        Identity rules: <code>docs/visual-identity.md</code>. Before a new domain instrument, check
        this page and the kit list in the orchestrator skill.
      </footer>
    </main>
  );
}
