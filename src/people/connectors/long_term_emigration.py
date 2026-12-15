"""ONS long-term international emigration (UK, year ending).

Thin connector. Parsing and the shared workbook pin live in
``people.connectors.ltim_table1``. Running this module republishes
immigration, emigration, and net together so the three flows cannot drift.
"""

from __future__ import annotations

from people.connectors.ltim_table1 import LtimTable1Connector


class LongTermEmigrationConnector(LtimTable1Connector):
    """Table 1 Emigration rows, including nationality columns."""

    flow_key = "emigration"


def main() -> None:
    """Republish all three LTIM flows from the shared YE June 2026 pin."""
    from people.connectors.ltim_table1 import publish_all

    publish_all()


if __name__ == "__main__":
    main()
