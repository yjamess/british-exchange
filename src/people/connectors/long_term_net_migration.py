"""ONS long-term international net migration (UK, year ending).

Thin connector. Parsing and the shared workbook pin live in
``people.connectors.ltim_table1``. This replaces the May 2026
year-ending December 2025 pin.

Running this module republishes immigration, emigration, and net together
so the three flows cannot drift. Net is the published ONS figure, not
rounded immigration minus rounded emigration.
"""

from __future__ import annotations

from people.connectors.ltim_table1 import LtimTable1Connector


class LongTermNetMigrationConnector(LtimTable1Connector):
    """Table 1 Net migration rows, including nationality columns."""

    flow_key = "net"


def main() -> None:
    """Republish all three LTIM flows from the shared YE June 2026 pin."""
    from people.connectors.ltim_table1 import publish_all

    publish_all()


if __name__ == "__main__":
    main()
