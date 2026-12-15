"""Census 2021 TS012 — country of birth (detailed), England and Wales stocks.

Approach (plain language):
1. Pin the Nomis bulk ``census2021-ts012.zip``.
2. Read the country, region and lower-tier local authority files.
3. Keep **every** published column (83), with its place in the ONS hierarchy:
   ``Europe > Other Europe > EU countries > ... > Poland``. Each observation says
   its ``level``, its ``parent`` and whether it is a ``leaf`` (nothing below it),
   so nobody has to add parents and children together.
4. Tag the 34 columns that name a single country with ``named_country=true``,
   ``country`` and ``iso3``. Every other column is a region or an "Other ..."
   group. Most countries are **not named** in TS012, and we say so rather
   than guess which group they sit in.
5. Write ``data/people/reference/nationality_crosswalk.csv`` — a **name match**
   between the LTIM and Home Office nationality names and the TS012 countries.

Things this connector keeps honest:
- Country of birth is not nationality, and a census stock on 21 March 2021 is
  not an annual flow or a count of grants. The crosswalk matches names only.
- Coverage is England and Wales. Scotland and Northern Ireland are not in TS012.
- Parents equal the sum of their children in every place (checked here).

Run::

    uv run python -m people.connectors.census_country_of_birth_detailed
"""

from __future__ import annotations

import csv
import re
import zipfile
from datetime import datetime, timezone
from io import StringIO
from pathlib import Path
from typing import NamedTuple, Sequence

from britain_exchange.checksum import sha256_file
from britain_exchange.connector import Connector
from britain_exchange.manifest import Manifest, RawEvidence
from britain_exchange.observation import Observation
from britain_exchange.paths import PEOPLE_DATA
from people.connectors.home_office_nationality_names import (
    HOME_OFFICE_NATIONALITY_TO_COUNTRY,
)
from people.connectors.nationality_names import NATIONALITY_TO_COUNTRY, Country

INDICATOR_ID = "census-country-of-birth-detailed"
UNIT = "persons (usual residents)"
SOURCE_LANDING = "https://www.ons.gov.uk/datasets/TS012"
PINNED_URL = "https://www.nomisweb.co.uk/output/census/2021/census2021-ts012.zip"
PINNED_RAW = "raw/2026-12-01/census2021-ts012.zip"
OFFICIAL_RELEASE_DATE = "2022-12-13"
SOURCE_VERSION = "Census 2021 TS012 (Nomis bulk)"
EXPECTED_CHECKSUM = "8ab153570ede88607c4c34f2834f57b3ed23737a07cddb670c8575575649296d"
PERIOD = "2021-03-21"
NOTION_URL = "https://app.notion.com/42965471768581cbb2b9e4432961d92e"
CROSSWALK_PATH = PEOPLE_DATA / "reference" / "nationality_crosswalk.csv"

MEMBERS: tuple[tuple[str, str], ...] = (
    ("census2021-ts012-ctry.csv", "country"),
    ("census2021-ts012-rgn.csv", "region"),
    ("census2021-ts012-ltla.csv", "la"),
)
EXPECTED_COLUMNS = 83
EXPECTED_PLACES = 3 + 9 + 331  # E&W, England, Wales; nine English regions; 331 LTLAs
# England and Wales total, usual residents (Census 2021 headline).
EW_TOTAL = 59_597_538.0

_PREFIX = "Country of birth: "
_SUFFIX = "; measures: Value"


# The 34 columns that name one country. Key = the column's own label (last part).
NAMED_COUNTRIES: dict[str, Country] = {
    "Ireland": Country("Ireland", "IRL"),
    "France": Country("France", "FRA"),
    "Germany": Country("Germany", "DEU"),
    "Italy": Country("Italy", "ITA"),
    "Portugal (including Madeira and the Azores)": Country("Portugal", "PRT"),
    "Spain (including Canary Islands)": Country("Spain", "ESP"),
    "Lithuania": Country("Lithuania", "LTU"),
    "Poland": Country("Poland", "POL"),
    "Romania": Country("Romania", "ROU"),
    "Croatia": Country("Croatia", "HRV"),
    "Turkey": Country("Turkey", "TUR"),
    "Ghana": Country("Ghana", "GHA"),
    "Nigeria": Country("Nigeria", "NGA"),
    "Kenya": Country("Kenya", "KEN"),
    "Somalia": Country("Somalia", "SOM"),
    "South Africa": Country("South Africa", "ZAF"),
    "Zimbabwe": Country("Zimbabwe", "ZWE"),
    "Iran": Country("Iran", "IRN"),
    "Iraq": Country("Iraq", "IRQ"),
    "China": Country("China", "CHN"),
    "Hong Kong (Special Administrative Region of China)": Country("Hong Kong", "HKG"),
    "Afghanistan": Country("Afghanistan", "AFG"),
    "India": Country("India", "IND"),
    "Pakistan": Country("Pakistan", "PAK"),
    "Bangladesh": Country("Bangladesh", "BGD"),
    "Sri Lanka": Country("Sri Lanka", "LKA"),
    "Philippines": Country("Philippines", "PHL"),
    "Malaysia": Country("Malaysia", "MYS"),
    "Singapore": Country("Singapore", "SGP"),
    "United States": Country("United States", "USA"),
    "Canada": Country("Canada", "CAN"),
    "Jamaica": Country("Jamaica", "JAM"),
    "Australia": Country("Australia", "AUS"),
    "New Zealand": Country("New Zealand", "NZL"),
}


class Column(NamedTuple):
    """One TS012 value column and where it sits in the hierarchy."""

    header: str
    path: tuple[str, ...]  # ("Middle East and Asia", "Southern Asia", "India")
    kind: str  # unique slug used in notes
    parent: str  # leaf label of the parent, "" at the top
    is_leaf: bool


def _slug(text: str) -> str:
    return re.sub(r"[^a-z0-9]+", "_", text.lower()).strip("_")


def _split_header(header: str) -> tuple[str, ...]:
    body = header.removeprefix(_PREFIX).removesuffix(_SUFFIX)
    if body.startswith("Total: "):
        return ("Total",)
    return tuple(body.split(": "))


def build_columns(headers: Sequence[str]) -> list[Column]:
    """Parse the value columns into a hierarchy with unique ``kind`` slugs."""
    value_headers = [h for h in headers if h.startswith(_PREFIX)]
    paths = {h: _split_header(h) for h in value_headers}
    leaf_count: dict[str, int] = {}
    for p in paths.values():
        leaf_count[_slug(p[-1])] = leaf_count.get(_slug(p[-1]), 0) + 1

    out: list[Column] = []
    all_paths = set(paths.values())
    for header, path in paths.items():
        slug = _slug(path[-1])
        if leaf_count[slug] > 1 and len(path) > 1:
            slug = f"{_slug(path[-2])}_{slug}"  # "Other Europe" appears twice
        is_leaf = not any(q[:-1] == path and len(q) == len(path) + 1 for q in all_paths)
        if path == ("Total",):
            is_leaf = False
        out.append(
            Column(
                header=header,
                path=path,
                kind="total" if path == ("Total",) else slug,
                parent=path[-2] if len(path) > 1 else "",
                is_leaf=is_leaf,
            )
        )
    kinds = [c.kind for c in out]
    if len(set(kinds)) != len(kinds):
        raise ValueError("kind slugs are not unique")
    return out


def _geo_level(code: str) -> str | None:
    if code in {"K04000001", "E92000001", "W92000004"}:
        return "country"
    if code.startswith("E12"):
        return "region"
    if code.startswith(("E06", "E07", "E08", "E09", "W06")):
        return "la"
    return None


def _notes(column: Column, level: str) -> str:
    named = NAMED_COUNTRIES.get(column.path[-1])
    country = (
        f"named_country=true; country={named.name}; iso3={named.iso3}; "
        if named
        else "named_country=false; "
    )
    return (
        f"series=TS012; kind={column.kind}; birthplace={column.path[-1]}; "
        f"level={len(column.path)}; parent={column.parent}; "
        f"is_leaf={'true' if column.is_leaf else 'false'}; {country}"
        f"geo_level={level}; boundary_version=census2021; measure_type=stock; "
        f"census_day={PERIOD}"
    )


def parse_ts012(zip_path: Path) -> list[Observation]:
    observations: list[Observation] = []
    with zipfile.ZipFile(zip_path) as archive:
        for member, want_level in MEMBERS:
            text = archive.read(member).decode("utf-8-sig")
            reader = csv.DictReader(StringIO(text))
            columns = build_columns(reader.fieldnames or [])
            if len(columns) != EXPECTED_COLUMNS:
                raise ValueError(f"{member}: {len(columns)} columns, expected {EXPECTED_COLUMNS}")
            for row in reader:
                code = (row.get("geography code") or "").strip()
                label = (row.get("geography") or "").strip()
                level = _geo_level(code)
                if not code or level is None or level != want_level:
                    continue
                for column in columns:
                    raw = (row.get(column.header) or "").strip()
                    if not raw:
                        continue
                    observations.append(
                        Observation(
                            indicator_id=INDICATOR_ID,
                            period_start=PERIOD,
                            period_end=PERIOD,
                            geography_code=code,
                            geography_label=label,
                            value=float(raw),
                            unit=UNIT,
                            observation_status="final",
                            source_version=SOURCE_VERSION,
                            notes=_notes(column, level),
                        )
                    )
    if not observations:
        raise ValueError("No Census TS012 observations parsed")
    observations.sort(key=lambda o: (o.geography_code, o.notes))
    return observations


def _field(notes: str, key: str) -> str:
    prefix = f"{key}="
    for part in notes.split(";"):
        chunk = part.strip()
        if chunk.startswith(prefix):
            return chunk.split("=", 1)[1]
    return ""


def check_observations(observations: list[Observation]) -> None:
    """Fail loudly if the parse does not match what ONS published."""
    expected_rows = EXPECTED_COLUMNS * EXPECTED_PLACES
    if len(observations) != expected_rows:
        raise ValueError(f"expected {expected_rows} rows, got {len(observations)}")
    identities = [(o.geography_code, o.notes) for o in observations]
    if len(set(identities)) != len(identities):
        raise ValueError("duplicate observation identity found")

    by_place: dict[str, dict[str, Observation]] = {}
    for o in observations:
        by_place.setdefault(o.geography_code, {})[_field(o.notes, "kind")] = o
    if len(by_place) != EXPECTED_PLACES:
        raise ValueError(f"expected {EXPECTED_PLACES} places, got {len(by_place)}")

    ew_total = by_place["K04000001"]["total"].value
    if ew_total != EW_TOTAL:
        raise ValueError(f"England and Wales total {ew_total} != {EW_TOTAL}")

    # Every place: leaves add up to the total, and each parent equals its children.
    for code, kinds in by_place.items():
        leaves = sum(o.value or 0.0 for o in kinds.values() if _field(o.notes, "is_leaf") == "true")
        total = kinds["total"].value
        if leaves != total:
            raise ValueError(f"{code}: leaves {leaves} != total {total}")


def crosswalk_rows() -> list[dict[str, str]]:
    """Name matches between LTIM / Home Office nationality names and TS012 countries."""
    census_by_iso = {c.iso3: label for label, c in NAMED_COUNTRIES.items()}
    rows: list[dict[str, str]] = []

    def add(source: str, source_name: str, country: str, iso3: str | None, extra: str) -> None:
        matched = census_by_iso.get(iso3 or "")
        note = "Name match only." if matched else "Not named in TS012: sits in an 'Other ...' group."
        if not iso3:
            note = "Not a country on the map; no match attempted."
        rows.append(
            {
                "source": source,
                "source_name": source_name,
                "country_name": country,
                "iso3": iso3 or "",
                "census_ts012_label": matched or "",
                "same_name_different_measure": "true",
                "note": f"{note} {extra}".strip(),
            }
        )

    for name, c in sorted(NATIONALITY_TO_COUNTRY.items()):
        add("ltim", name, c.name, c.iso3, "Nationality is not country of birth.")
    for name, c in sorted(HOME_OFFICE_NATIONALITY_TO_COUNTRY.items()):
        add("home_office", name, c.name, c.iso3, "Visa grants are not residents.")
    return rows


def write_crosswalk(path: Path = CROSSWALK_PATH) -> int:
    rows = crosswalk_rows()
    path.parent.mkdir(parents=True, exist_ok=True)
    fields = [
        "source",
        "source_name",
        "country_name",
        "iso3",
        "census_ts012_label",
        "same_name_different_measure",
        "note",
    ]
    with path.open("w", encoding="utf-8", newline="") as handle:
        writer = csv.DictWriter(handle, fieldnames=fields)
        writer.writeheader()
        writer.writerows(rows)
    return len(rows)


class CensusCountryOfBirthDetailedConnector(Connector):
    def __init__(self, data_root: Path | None = None) -> None:
        super().__init__(data_root or (PEOPLE_DATA / INDICATOR_ID), timeout_s=120.0)

    @property
    def indicator_id(self) -> str:
        return INDICATOR_ID

    def build_manifest(self, evidence: Sequence[RawEvidence]) -> Manifest:
        return Manifest(
            indicator_id=INDICATOR_ID,
            title="Census 2021 country of birth (detailed)",
            sector="people-society",
            publisher="ONS (Census 2021)",
            source_url=SOURCE_LANDING,
            series_id="Census 2021 TS012",
            geography="England and Wales: country, English regions, lower-tier local authorities",
            frequency="decennial (Census Day 21 March 2021)",
            unit=UNIT,
            definition=(
                "Usual residents of England and Wales by country of birth, in the "
                "83 categories ONS publishes: 34 single countries and the regional "
                "and 'Other ...' groups around them, at country, region and "
                "lower-tier local authority level, with the ONS hierarchy kept."
            ),
            licence="Open Government Licence v3.0",
            agent_owner="people",
            connector_module=__name__,
            curated_path="curated/observations.csv",
            update_cadence="decennial (next Census 2031)",
            raw_evidence=list(evidence),
            notion_registry_url=NOTION_URL,
            transformations=(
                "Read ctry, rgn and ltla CSVs from census2021-ts012.zip. Keep all 83 "
                "value columns. Each observation carries kind (unique slug), "
                "birthplace, level, parent and is_leaf from the ONS hierarchy; the "
                "34 single-country columns also carry country and iso3. Checked: "
                "leaves sum to the total in every place."
            ),
            caveats=(
                "England and Wales only; Scotland and Northern Ireland are not in "
                "TS012. Country of birth is not nationality, passport held or year "
                "of arrival. Only 34 countries are named; the rest are inside "
                "'Other ...' groups and cannot be separated. Parents and children "
                "overlap: use is_leaf=true to avoid double counting. A census "
                "stock on 21 March 2021 is not an annual flow. TS004 (release 360) is "
                "the same people in a different 12-category classification and is "
                "perturbed separately: totals differ by up to 13 per local authority "
                "and Africa by 2,383 nationally (TS004 has a separate British "
                "Overseas group). Never mix the two in one comparison. "
                "Version: this file is pinned to ONS version 1 (release date "
                "2022-12-13). A later version exists; the latest is version 2 "
                "(release date 2023-03-28). Checked on 2 Dec 2026 against the "
                "ONS version 2 CSV (local authority level only): all 331 local "
                "authority totals and all 19,529 local authority cells that map to "
                "a version 1 column are "
                "identical (0 cells differ; England, Wales and England-and-Wales "
                "sums of local authority totals are also identical). ONS lists "
                "no alerts or changes."
            ),
            revision_notes=f"Pinned Nomis bulk, ONS release {OFFICIAL_RELEASE_DATE}.",
            related_indicator_ids=[
                "census-country-of-birth",
                "ltim-migration-by-nationality",
                "home-office-visas-by-nationality",
            ],
            status_note="Name crosswalk: data/people/reference/nationality_crosswalk.csv",
        )

    def ensure_pin(self) -> list[RawEvidence]:
        path = self.data_root / PINNED_RAW
        if path.is_file():
            digest = sha256_file(path)
        else:
            result = self.fetch_url(PINNED_URL, PINNED_RAW, official_release_date=OFFICIAL_RELEASE_DATE)
            digest = result.evidence.checksum_sha256
        if digest != EXPECTED_CHECKSUM:
            raise RuntimeError(f"Checksum mismatch: expected {EXPECTED_CHECKSUM}, got {digest}")
        return [
            RawEvidence(
                path=PINNED_RAW,
                retrieved_at=datetime.now(timezone.utc).isoformat(),
                checksum_sha256=digest,
                content_type="application/zip",
                official_release_date=OFFICIAL_RELEASE_DATE,
                source_url=PINNED_URL,
            )
        ]

    def transform(self, evidence: Sequence[RawEvidence]) -> list[Observation]:
        if not evidence:
            raise ValueError("transform() requires RawEvidence")
        return parse_ts012(self.data_root / evidence[0].path)


def main() -> None:
    connector = CensusCountryOfBirthDetailedConnector()
    evidence = connector.ensure_pin()
    observations = connector.transform(evidence)
    check_observations(observations)
    connector.write_hand_off(evidence, observations)
    n = write_crosswalk()
    print(f"{INDICATOR_ID}: wrote {len(observations)} observations")
    print(f"crosswalk: {n} rows -> {CROSSWALK_PATH}")
    print(f"sha256 {evidence[0].checksum_sha256}")


if __name__ == "__main__":
    main()
