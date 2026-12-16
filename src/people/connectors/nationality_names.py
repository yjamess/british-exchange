"""Nationality names as ONS publishes them → country name and ISO 3166-1 alpha-3.

Why a separate module (plain language): the nationality tables name people by
adjective ("Indian"), but the world map and the Census name countries
("India"). One small table holds that link so every connector uses the same
spelling. PE-G2-02Q (Census detailed birthplace) will extend it into the full
crosswalk; do not copy these names into other files.

This is a *name* match only. It says nothing statistical: nationality is not
country of birth.

Python note: a plain dict is the simplest correct structure for a lookup table.
https://docs.python.org/3/tutorial/datastructures.html#dictionaries
"""

from __future__ import annotations

from typing import NamedTuple


class Country(NamedTuple):
    """A country name and its ISO 3166-1 alpha-3 code."""

    name: str
    iso3: str


# Published nationality (stripped) → country. Keep alphabetical by country.
NATIONALITY_TO_COUNTRY: dict[str, Country] = {
    "American (USA)": Country("United States", "USA"),
    "Australian": Country("Australia", "AUS"),
    "Bangladeshi": Country("Bangladesh", "BGD"),
    "Bulgarian": Country("Bulgaria", "BGR"),
    "Canadian": Country("Canada", "CAN"),
    "Chinese": Country("China", "CHN"),
    "Dutch": Country("Netherlands", "NLD"),
    "French": Country("France", "FRA"),
    "German": Country("Germany", "DEU"),
    "Ghanaian": Country("Ghana", "GHA"),
    "Greek": Country("Greece", "GRC"),
    "Hungarian": Country("Hungary", "HUN"),
    "Indian": Country("India", "IND"),
    "Italian": Country("Italy", "ITA"),
    "Lithuanian": Country("Lithuania", "LTU"),
    "Nepalese": Country("Nepal", "NPL"),
    "Nigerian": Country("Nigeria", "NGA"),
    "Norwegian": Country("Norway", "NOR"),
    "Pakistani": Country("Pakistan", "PAK"),
    "Polish": Country("Poland", "POL"),
    "Portuguese": Country("Portugal", "PRT"),
    "Romanian": Country("Romania", "ROU"),
    "Slovak": Country("Slovakia", "SVK"),
    "Spanish": Country("Spain", "ESP"),
    "Ukrainian": Country("Ukraine", "UKR"),
}


def country_for(nationality: str) -> Country:
    """Return the country for a published nationality, or fail loudly.

    Failing is deliberate: a new name in a future release should stop the
    connector so a person adds it, rather than silently losing it from the map.
    """
    key = nationality.strip()
    try:
        return NATIONALITY_TO_COUNTRY[key]
    except KeyError:
        raise ValueError(
            f"Nationality {key!r} is not in NATIONALITY_TO_COUNTRY; add it "
            "(country name + ISO3) before publishing."
        ) from None
