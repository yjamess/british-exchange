"""People sector connectors.

Long-term international migration (PE-G2-02A) shares one Table 1 parser:

- ``ltim_table1`` — pin the workbook and publish all three flows
- ``long_term_immigration``
- ``long_term_emigration``
- ``long_term_net_migration``

Internal migration (PE-G2-02B / 02I / 02N):

- ``internal_migration_england_wales`` — YE Jun 2025 LAD23 LA + region flows
- ``internal_migration_la_od_pack`` — IM2025-T2 LA×LA Storage pack

Home Office immigration system (PE-G2-02C):

- ``home_office_immigration_system`` — Vis_01 / Asy_00a / Se_01 YE Sep 2026

Census stocks (PE-G2-02D / 02J / 02K):

- ``census_country_of_birth`` — TS004 E&W country / region / LTLA
- ``census_passports_held`` — TS005 E&W country / region / LTLA
- ``census_year_of_arrival`` — TS015 E&W country / region / LTLA

Households (PE-G2-03A / 03B):

- ``families_and_households`` — ONS LFS Families and households UK 2025
- ``census_household_composition`` — TS003 E&W country / region / LTLA

Households depth (PE-G2-03C → 03I, shared pin helper ``_pinned``):

- ``young_adults_living_with_parents`` — ONS UK LFS, ages 15–34, 1996–2025
- ``living_alone_by_age_sex`` — Families and households Table 6 (reuses 03A pin)
- ``families_dependent_children`` — Families and households Tables 3–4
- ``marital_status_living_arrangements`` — ONS E&W 2002–2025
- ``divorces_and_dissolutions`` — ONS E&W 2024 and 2025 edition
- ``marriages_england_wales`` — ONS E&W marriages, final to 2023
- ``census_household_size`` — TS017 E&W country / region / LTLA
- ``census_household_composition_extended`` — TS003 extra columns + RM006 + RM197, E&W (TS003 country / region / LTLA; RM006, RM197 LTLA)
- ``households_dependent_children_census`` — ONS Census 2021 households by number of dependent children, E&W LTLA (table 1b, rounded to nearest 5)

Health census (PE-G2-04J / 04K):

- ``census_general_health_ew`` — TS037 + TS037ASP, England and Wales
- ``census_disability_ew`` — TS038 + TS038ASP, Equality Act two-stage, England and Wales

Education Wave A (PE-G2-06A):

- ``school_pupils_headcount_england`` — January census headcount by phase
- ``school_fsm_eligibility_england`` — FSM eligible share, All pupils breakdown
- ``pupil_absence_overall_england`` — autumn and spring session absence rate
- ``pupil_persistent_absence_england`` — autumn and spring 10% persistent absence
- ``ks2_expected_standard_rwm_england`` — revised KS2 reading, writing and maths
- ``gcse_grade_4_english_maths`` — re-pin; provisional stays provisional
- ``ks4_attainment_8_england`` — same KS4 characteristics file
- ``ks4_sustained_destinations_england`` — national mainstream sustained destinations
"""
