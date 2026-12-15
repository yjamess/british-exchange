"""The pinned terms registry stays valid and the popover copy stays short."""

from __future__ import annotations

import pytest

from britain_exchange.glossary import TERMS_PATH, load_terms_yaml


def test_terms_yaml_loads_and_is_unique() -> None:
    terms = load_terms_yaml(TERMS_PATH)
    assert len(terms) >= 70
    slugs = [t.slug for t in terms]
    assert len(slugs) == len(set(slugs))
    for t in terms:
        assert t.definition.endswith("."), t.slug
        assert t.sector in {"shared", "housing-land", "energy-industry", "economy-public-finance", "people-society"}, t.slug


def test_bad_slug_is_rejected(tmp_path) -> None:
    path = tmp_path / "terms.yaml"
    path.write_text('terms:\n  - slug: "Bad Slug"\n    short: x\n    full_name: x\n    definition: x.\n    sector: shared\n')
    with pytest.raises(ValueError, match="bad slug"):
        load_terms_yaml(path)


def test_economy_figure_terms_resolve() -> None:
    """Every economy Notes panel points to an available shared registry term."""
    import json
    import re

    from britain_exchange.db import REPO_ROOT

    terms = {t.slug: t for t in load_terms_yaml()}
    canvases = REPO_ROOT / "web/src/brand/economy"
    for name in (
        "Inflation", "Wages", "Employment", "Household", "Growth",
        "Tax", "Spending", "Debt", "Investment", "Policy",
    ):
        text = (canvases / f"{name}Canvas.tsx").read_text()
        # Named term lists (`const RATE_TERMS = [...INFLATION_TERMS] as const;`) resolve within the file.
        consts = dict(re.findall(r"const (\w+_TERMS)\s*=\s*(\[[^\]\n]*\])", text))

        def slugs_of(expr: str, seen: tuple[str, ...] = ()) -> list[str]:
            out: list[str] = []
            for item in (part.strip() for part in expr.strip()[1:-1].split(",")):
                if not item:
                    continue
                if item.startswith("..."):
                    ref = item[3:]
                    assert ref in consts and ref not in seen, (name, ref)
                    out += slugs_of(consts[ref], (*seen, ref))
                else:
                    # Plain literals, or a conditional like `cond ? "a" : "b"`:
                    # check every quoted slug the expression can produce.
                    # Drop comparisons such as `geoMeasure === "inactivity"` first:
                    # those strings are not slugs.
                    no_compare = re.sub(r'\w+\s*===\s*"[\w-]+"', "", item)
                    out += re.findall(r'"([\w-]+)"', no_compare)
            return out

        records = text.split("<FigureRecord")[1:]
        assert records, name
        for record in records:
            # Only the props of this component: everything before its closing "/>".
            props = record.split("/>", 1)[0]
            match = re.search(r"terms=\{(\[[\s\S]*?\])\}", props)
            if not match:
                continue  # `terms` is optional on FigureRecord
            for slug in slugs_of(match[1]):
                assert slug in terms, (name, slug)
                assert terms[slug].sector in {"shared", "economy-public-finance"}


def test_people_terms_resolve() -> None:
    """Every People Notes list names real glossary rows, and every canvas lookup has a list."""
    import re

    from britain_exchange.db import REPO_ROOT

    terms = {t.slug: t for t in load_terms_yaml()}
    people = REPO_ROOT / "web/src/brand/people"

    # `domain: { view: ["slug", ...], ... }` in terms.ts, read with plain regexes.
    source = (people / "terms.ts").read_text()
    lists: dict[tuple[str, str], list[str]] = {}
    domain = ""
    for line in source.splitlines():
        head = re.match(r"^  (\w+): \{$", line)
        if head:
            domain = head[1]
            continue
        row = re.match(r'^    "?([\w-]+)"?: \[(.*)\],$', line)
        if row and domain:
            lists[(domain, row[1])] = re.findall(r'"([\w-]+)"', row[2])
    assert lists, "no People term lists found"

    for key, slugs in lists.items():
        assert slugs, key
        assert len(slugs) <= 4, key
        for slug in slugs:
            assert slug in terms, (key, slug)
            assert terms[slug].sector in {"shared", "people-society"}, (key, slug)

    calls = 0
    for name in ("Population", "Migration"):
        text = (people / f"{name}Canvas.tsx").read_text()
        for domain_name, view in re.findall(r'peopleTerms\("([\w-]+)", "([\w-]+)"\)', text):
            calls += 1
            assert (domain_name, view) in lists, (name, domain_name, view)
    assert calls >= 15
