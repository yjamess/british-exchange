"""Deprecated shim — population-by-uk-nation moved to People (2026-11-18).

Import from ``people.connectors.population_by_uk_nation`` instead.
Regions may Follow the People indicator; do not re-ingest under data/regions/.
"""

from __future__ import annotations

from people.connectors.population_by_uk_nation import (  # noqa: F401
    INDICATOR_ID,
    PopulationByUkNationConnector,
    parse_pop,
)


def main() -> None:
    raise SystemExit(
        "population-by-uk-nation is owned by People. Run:\n"
        "  uv run python -m people.connectors.population_by_uk_nation"
    )


if __name__ == "__main__":
    main()
