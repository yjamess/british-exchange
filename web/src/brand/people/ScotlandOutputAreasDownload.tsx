"use client";

/**
 * Households › Data › Scotland Census: download the output-area file from private Storage.
 *
 * Postgres holds only the 35 derived Scotland totals. The 1.622m output-area rows live in
 * `bx-data-archive`; the API signs a short-lived link so the browser never holds the service key.
 */

import { useId, useState } from "react";
import { ReadoutCard } from "../instrument/ReadoutCard";
import { explorerClasses as t } from "../template";
import { fetchOutputAreasLink, type OutputAreasLink } from "@/lib/api";
import s from "../energy/generation.module.css";

const INDICATOR = "scotland-census-households";
/** Published OA row count from the connector (Storage file; not returned by the sign route). */
const OUTPUT_AREA_ROWS = 1_622_705;

function fmtBytes(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)} MB`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(0)} KB`;
  return `${n} B`;
}

function shortSha(sha: string): string {
  return sha.length > 16 ? `${sha.slice(0, 8)}…${sha.slice(-8)}` : sha;
}

export function ScotlandOutputAreasDownload() {
  const titleId = useId();
  const [busy, setBusy] = useState(false);
  const [link, setLink] = useState<OutputAreasLink | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function onDownload() {
    setBusy(true);
    setError(null);
    try {
      const next = await fetchOutputAreasLink(INDICATOR);
      setLink(next);
      // Storage serves the gzip directly; open in a new tab so this page keeps its state.
      window.open(next.url, "_blank", "noopener,noreferrer");
    } catch (err) {
      setLink(null);
      setError(err instanceof Error ? err.message : "Download link could not be prepared.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className={s.panel} aria-labelledby={titleId}>
      <h3 className={t.stageTitle} id={titleId}>
        Output areas – Scotland – Census Day 2022
      </h3>
      <ReadoutCard
        placement="inline"
        head="File in cloud storage"
        rows={[
          { label: "Output areas", value: OUTPUT_AREA_ROWS.toLocaleString("en-GB") },
          {
            label: "Packed size",
            value: link ? `${fmtBytes(link.bytes)} (${link.compression})` : "Ask for a link",
          },
          {
            label: "Checksum",
            value: link ? shortSha(link.sha256) : "Shown when the link is ready",
          },
          {
            label: "Link lasts",
            value: link ? `${Math.round(link.expires_in / 60)} minutes` : "Five minutes once issued",
          },
        ]}
      />
      <button type="button" className={t.textButton} onClick={onDownload} disabled={busy}>
        {busy ? "Preparing link…" : link ? "Download again" : "Download output areas"}
      </button>
      {error ? (
        <p role="alert" className={t.stageMeta}>
          {error}
        </p>
      ) : null}
    </section>
  );
}
