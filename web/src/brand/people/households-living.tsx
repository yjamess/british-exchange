/**
 * Households › Living arrangements (view id `apart`).
 *
 * Three different surveys, so three different units; they are shown one at a time and never added:
 *  - Living with parents (`young-adults-living-with-parents`, UK LFS): a SHARE of people in an age
 *    group, = persons living with parents ÷ population of that age. Never the rounded published %.
 *  - Living alone (`living-alone-by-age-sex`, UK LFS): PERSONS aged 16 and over, not households.
 *  - Couples and partners (`marital-status-living-arrangements`, E&W): a share of people in an age
 *    group by living arrangement. "Not in a couple" is not "living alone".
 */

import { ChangeRows, RankBars, TimeChart, type ChartSeries } from "../instrument/TimeChart";
import { ReadoutCard } from "../instrument/ReadoutCard";
import { FigureRecord, explorerClasses as t, formatSource } from "../template";
import s from "../energy/generation.module.css";
import { PEOPLE_SOURCE, peopleSource } from "./citations";
import {
  AGE_GROUP_OPTIONS,
  LIVING_ALONE_BANDS,
  PARENT_SEX_OPTIONS,
  SEX_OPTIONS,
  adultPartnerHeadline,
  aloneCount,
  arrangementShares,
  fmtPct,
  fmtPeople,
  fmtPeopleCompact,
  noteNumber,
  pick,
  spanLabel,
  youngAdultsBand,
  youngAdultsShare,
  youngAgeProfile,
  yearOf,
  type LivingMeasure,
} from "./households-model";
import { NothingToDraw, gateRows, noPoints, type LoadedRows, type StageParts } from "./households-shared";
import { peopleTerms } from "./terms";

const UK = "United Kingdom";
const EW = "England and Wales";

export function livingStage({
  measure,
  split,
  year,
  fromYear,
  toYear,
  young,
  alone,
  arrangements,
  pickedAge,
  onPickAge,
}: {
  measure: LivingMeasure;
  /** Second menu value: sex (living with parents), year (by age) or age group (couples). */
  split: string;
  /** The year chosen for "by age" (already checked against the years that exist). */
  year: number | null;
  /** Living alone: earlier year (dashed rule). */
  fromYear: number | null;
  /** Living alone: later year (solid bar). */
  toYear: number | null;
  young: LoadedRows;
  alone: LoadedRows;
  arrangements: LoadedRows;
  pickedAge: number | null;
  onPickAge: (age: number | null) => void;
}): StageParts {
  // ----- figure strip for the chosen measure -----
  // The strip reads the same menus as the chart under it (Sex, Year) and says which ones in its notes.
  let figures = [] as StageParts["figures"];
  if (measure === "with_parents" || measure === "parents_by_age") {
    // "Living with parents, by age" has a Year menu and no Sex menu (both sexes). "Living with parents"
    // has a Sex menu and draws every year, so its strip uses the latest year.
    const sexMenu = measure === "with_parents" ? split : "all";
    const sexFor = sexMenu === "split" ? "all" : sexMenu;
    const sexName = (sex: string) => SEX_OPTIONS.find((o) => o.value === sex)?.label.toLowerCase() ?? "both sexes";
    const yearOfPoint = (p: { t: number }) => Math.floor(p.t);
    const latestPoint = youngAdultsShare(young.rows, sexFor, "20-34").at(-1);
    const yr = measure === "parents_by_age" && year != null ? year : latestPoint ? yearOfPoint(latestPoint) : null;
    const shareAt = (sex: string, atYear: number | null) =>
      atYear == null ? undefined : youngAdultsShare(young.rows, sex, "20-34").find((p) => yearOfPoint(p) === atYear);
    const stamp = (sex: string) => (yr == null ? "" : ` – ${yr}`) + `, ${sexName(sex)}`;
    if (sexMenu === "split") {
      // "Men and women" draws two lines, so the strip names each and the two together.
      const men = shareAt("male", yr);
      const women = shareAt("female", yr);
      const both = shareAt("all", yr);
      figures = [
        { label: "Men aged 20 to 34 with parents", value: men ? fmtPct(men.v) : "—", note: `${UK}${stamp("male")}` },
        { label: "Women aged 20 to 34 with parents", value: women ? fmtPct(women.v) : "—", note: `${UK}${stamp("female")}` },
        { label: "Both sexes aged 20 to 34 with parents", value: both ? fmtPct(both.v) : "—", note: `${UK}${stamp("all")}` },
      ];
    } else {
      const now = shareAt(sexFor, yr);
      const before = shareAt(sexFor, yr == null ? null : yr - 10);
      const count = yr == null ? undefined : pick(young.rows, { kind: "living_with_parents", sex: sexFor, age: "20-34" }).find((r) => yearOf(r) === yr);
      const ci = count ? noteNumber(count.notes, "ci95") : null;
      const who = sexFor === "all" ? "Aged 20 to 34" : `${sexFor === "male" ? "Men" : "Women"} aged 20 to 34`;
      figures = [
        { label: `${who} with parents`, value: now ? fmtPct(now.v) : "—", note: `${UK}${stamp(sexFor)}` },
        { label: "Ten years earlier", value: before ? fmtPct(before.v) : "—", note: `${UK}${yr ? ` – ${yr - 10}` : ""}, ${sexName(sexFor)}` },
        {
          label: "People living with parents",
          value: count?.value != null ? fmtPeopleCompact(count.value) : "—",
          note: `Aged 20 to 34, ${sexName(sexFor)}${yr ? ` – ${yr}` : ""}${ci != null ? ` (± ${fmtPeopleCompact(ci)})` : ""}`,
        },
      ];
    }
  } else if (measure === "alone") {
    // Strip follows the To year (solid bars). From is only on the mirror.
    const yr = toYear;
    const note = `${UK}${yr != null ? ` – ${yr}` : ""}`;
    const show = (sex: string) => {
      if (yr == null) return "—";
      const v = aloneCount(alone.rows, sex, "16+", yr);
      return v != null ? fmtPeopleCompact(v) : "—";
    };
    figures = [
      { label: "Adults living alone", value: show("all"), note: `${note}, both sexes` },
      { label: "Women", value: show("female"), note },
      { label: "Men", value: show("male"), note },
    ];
  } else {
    const h = adultPartnerHeadline(arrangements.rows);
    const note = `${EW}${h ? ` – ${h.year}` : ""}, aged 18 and over`;
    figures = [
      { label: "With a married or civil partner", value: h ? fmtPct(h.married) : "—", note },
      { label: "Cohabiting, never married", value: h ? fmtPct(h.cohabitingNever) : "—", note },
      { label: "Cohabiting after divorce or widowhood", value: h ? fmtPct(h.cohabitingPrevious) : "—", note },
    ];
  }

  // ----- chart / bars for the chosen measure -----
  let body: StageParts["body"] = null;
  let sourceName = "Young adults living with their parents (LFS)";
  let sourceKey: string = PEOPLE_SOURCE.youngAdults;
  let geography = UK;
  let span = "";
  let definition = "";
  const method: string[] = [];

  if (measure === "with_parents") {
    const sexLabel = PARENT_SEX_OPTIONS.find((o) => o.value === split)?.label ?? "Both sexes";
    let series: ChartSeries[];
    let band: { lo: { t: number; v: number }[]; hi: { t: number; v: number }[] } | null = null;
    if (split === "split") {
      series = [
        { id: "male", label: "Men", points: youngAdultsShare(young.rows, "male", "20-34") },
        { id: "female", label: "Women", points: youngAdultsShare(young.rows, "female", "20-34") },
      ];
    } else {
      series = [{ id: split, label: `${sexLabel}, aged 20 to 34`, points: youngAdultsShare(young.rows, split, "20-34") }];
      band = youngAdultsBand(young.rows, split, "20-34");
    }
    span = spanLabel(series);
    definition =
      "The share of people aged 20 to 34 who live in their parents' home. A person with a partner or child of their own counts as having formed their own family, and a term-time student in halls counts as not living with parents.";
    method.push(
      "Worked out from two published counts: people living with parents divided by the population of the same age and sex. The rounded percentages in the source tables are not used.",
      "The shaded band is the 95% interval on the count divided by the population, which is treated as fixed. Men and women are shown without a band; each has a wider interval than both sexes together.",
      "Labour Force Survey estimates, second quarter of each year. The weighting changed in 2020–22, so read the Covid years with care.",
    );
    const gate = gateRows(young, "Young adults living with parents");
    body =
      gate ??
      (noPoints(series) ? (
        <NothingToDraw>No figures could be drawn from the loaded rows for this selection.</NothingToDraw>
      ) : (
        <div className={s.stack}>
          <section className={s.panel}>
            <h3 className={t.stageTitle}>
              Living with parents – aged 20 to 34, {sexLabel.toLowerCase()} – {UK} – {span} – share of the age group, LFS estimate
            </h3>
            <TimeChart
              key={`living-parents-${split}`}
              series={series}
              band={band && band.lo.length ? { ...band, loLabel: "95% low", hiLabel: "95% high", label: "95% interval" } : undefined}
              cadence="annual"
              format={fmtPct}
              label={`Share of ${sexLabel.toLowerCase()} aged 20 to 34 living with parents over time`}
              showTable={false}
            />
          </section>
        </div>
      ));
  } else if (measure === "parents_by_age") {
    const profile = year != null ? youngAgeProfile(young.rows, "all", year) : [];
    const picked = profile.find((p) => p.age === pickedAge);
    span = year != null ? String(year) : "";
    definition =
      "For each single year of age from 15 to 34, the share of people of that age who live in their parents' home, for one year. Choose a row to read its count and interval.";
    method.push(
      "Persons living with parents divided by the population of that age. Both sexes together: men and women are in the Data view.",
      "A single year of age is a small slice of a survey: counts at one age carry wide intervals and weaker quality classes (a is the most precise, d the least). Read the shape of the profile rather than one age against the next.",
      "Labour Force Survey estimates, second quarter. Weighting changed in 2020–22.",
    );
    const gate = gateRows(young, "Young adults living with parents");
    body =
      gate ??
      (profile.length === 0 ? (
        <NothingToDraw>No age profile could be drawn for this year.</NothingToDraw>
      ) : (
        <div className={s.stack}>
          <section className={s.panel}>
            <h3 className={t.stageTitle}>
              Living with parents, by age – {UK} – {span} – share of each age, LFS estimate
            </h3>
            <RankBars
              key={`living-age-${span}`}
              label={`Share of people living with parents at each age from 15 to 34, ${span}`}
              rows={profile.map((p) => ({
                id: String(p.age),
                label: `Age ${p.age}`,
                v: p.share,
                active: p.age === pickedAge,
              }))}
              format={fmtPct}
              onSelect={(id) => onPickAge(Number(id) === pickedAge ? null : Number(id))}
            />
          </section>
          {picked ? (
            <aside className={s.stationRecord} aria-live="polite" aria-label="Age record">
              <div className={s.geoPanelHead}>
                <p className="bo-label">In focus</p>
                <button type="button" className={t.textButton} onClick={() => onPickAge(null)}>
                  Clear
                </button>
              </div>
              <ReadoutCard
                placement="inline"
                head={`Age ${picked.age} – ${span}`}
                rows={[
                  { label: "Living with parents", value: fmtPct(picked.share) },
                  { label: "People", value: fmtPeople(picked.count) },
                  { label: "Of all people this age", value: fmtPeople(picked.population) },
                  { label: "95% interval on the count", value: picked.ci != null ? `± ${fmtPeople(picked.ci)}` : "Not published" },
                  { label: "Quality class", value: picked.cv || "Not published" },
                ]}
              />
            </aside>
          ) : null}
        </div>
      ));
  } else if (measure === "alone") {
    sourceName = "Families and households in the UK, living alone (LFS)";
    sourceKey = PEOPLE_SOURCE.livingAlone;
    span = fromYear != null && toYear != null ? `${fromYear} and ${toYear}` : toYear != null ? String(toYear) : "";
    definition =
      "People aged 16 and over who live alone, by age, from the Labour Force Survey. The count is of people, not households.";
    method.push(
      "Open square = the From year; solid square = the To year; the rule joins the two on one shared scale per sex. Women and men are separate panels so each keeps its own scale.",
      "Persons, not households: it is not added to or compared with the one-person households on the Households view, which counts addresses. The published table has no matching population by age, so these are never turned into rates.",
      "The five age bands do not overlap. The published 65 and over is the total of 65 to 74 and 75 and over, so it is left out of the rows. Both-sexes totals aged 16 and over sit in the figures above.",
      "Labour Force Survey estimates, second quarter of each year; every band carries a 95% interval and quality class in the Data view. Estimates for 16 to 24 are the least certain.",
    );
    // ChangeRows needs both ends of the join; a band missing either year is left out (gap, not zero).
    const rowsFor = (sex: "female" | "male") =>
      fromYear == null || toYear == null
        ? []
        : LIVING_ALONE_BANDS.flatMap((b) => {
            const from = aloneCount(alone.rows, sex, b.id, fromYear);
            const to = aloneCount(alone.rows, sex, b.id, toYear);
            return from != null && to != null ? [{ id: b.id, label: b.label, from, to }] : [];
          });
    const women = rowsFor("female");
    const men = rowsFor("male");
    const gate = gateRows(alone, "People living alone");
    body =
      gate ??
      (fromYear == null || toYear == null || (women.length === 0 && men.length === 0) ? (
        <NothingToDraw>No figures could be drawn from the loaded rows for this selection.</NothingToDraw>
      ) : (
        <div className={s.stack}>
          {women.length ? (
            <section className={s.panel}>
              <h3 className={t.stageTitle}>
                Women living alone – by age – {UK} – {fromYear} to {toYear} – people, LFS estimate
              </h3>
              <ChangeRows
                key={`living-alone-f-${fromYear}-${toYear}`}
                label={`Women living alone by age, United Kingdom, ${fromYear} to ${toYear}`}
                rows={women}
                fromLabel={String(fromYear)}
                toLabel={String(toYear)}
                format={fmtPeopleCompact}
              />
            </section>
          ) : null}
          {men.length ? (
            <section className={s.panel}>
              <h3 className={t.stageTitle}>
                Men living alone – by age – {UK} – {fromYear} to {toYear} – people, LFS estimate
              </h3>
              <ChangeRows
                key={`living-alone-m-${fromYear}-${toYear}`}
                label={`Men living alone by age, United Kingdom, ${fromYear} to ${toYear}`}
                rows={men}
                fromLabel={String(fromYear)}
                toLabel={String(toYear)}
                format={fmtPeopleCompact}
              />
            </section>
          ) : null}
        </div>
      ));
  } else {
    const group = AGE_GROUP_OPTIONS.find((o) => o.value === split)?.label ?? "Aged 30 and over";
    const series = arrangementShares(arrangements.rows, split);
    span = spanLabel(series);
    geography = EW;
    sourceName = "Population estimates by marital status and living arrangements";
    sourceKey = PEOPLE_SOURCE.maritalLiving;
    definition =
      "How people in an age group live: with a married or civil partner, cohabiting, or not in a couple. Shares add to 100% within the age group.";
    method.push(
      "Survey-based estimates of the usual resident population of England and Wales (Labour Force Survey with mid-year population estimates); both sexes.",
      "The age bands for children and young adults changed in the 2025 release, so trends use only bands that did not change (30 and over). The headline figures are for adults aged 18 and over in 2025: each group divided by all people minus the children under 18, who are all not in a couple.",
      "Not in a couple is not the same as living alone: it includes people living with parents, flatmates or children.",
      "Legal marital status is a different question, on the Partnerships view.",
    );
    const gate = gateRows(arrangements, "Living arrangement estimates");
    body =
      gate ??
      (noPoints(series) ? (
        <NothingToDraw>No figures could be drawn from the loaded rows for this selection.</NothingToDraw>
      ) : (
        <div className={s.stack}>
          <section className={s.panel}>
            <h3 className={t.stageTitle}>
              Living arrangement – {group.toLowerCase()} – {EW} – {span} – share of the age group, survey-based estimate
            </h3>
            <TimeChart
              key={`living-couples-${split}`}
              series={series}
              cadence="annual"
              format={fmtPct}
              label={`Living arrangements of people ${group.toLowerCase()}`}
              showTable={false}
            />
          </section>
        </div>
      ));
  }

  // Each measure lists only the terms its own title and notes use.
  const termsKey =
    measure === "with_parents"
      ? "living-parents"
      : measure === "parents_by_age"
        ? "living-parents-age"
        : measure === "alone"
          ? "living-alone"
          : "living-couples";

  const foot = (
    <FigureRecord
      source={formatSource("ONS", sourceName, geography, span || undefined)}
      definition={definition}
      method={[...method, peopleSource(sourceKey)]}
      terms={peopleTerms("households", termsKey)}
      dataHref="/data#people-society"
    />
  );
  return { figures, foot, body };
}
