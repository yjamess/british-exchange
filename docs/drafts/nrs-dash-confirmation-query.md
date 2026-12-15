# Query to NRS about the "-" symbol in Census 2022 output-area tables

Status: **sent by owner 2026-12-15.** Awaiting written reply. Site still treats `-` as zero under the owner decision of 2 Dec 2026 until NRS confirms.

**Where to send it** (all found on NRS pages, none guessed):

- Preferred: the enquiry form at <https://www.scotlandscensus.gov.uk/contact-us/>. The Scotland's Census privacy page says the form can be used to "make an enquiry about census data". The form limits messages to 1,200 characters, so use the short version at the bottom.
- Email: `scotlandscensus@nrscotland.gov.uk`. It is given as "Census Customer Services Email" in the NRS safeguarded microdata user guide (UK Data Service, 11 Dec 2024). The Scotland's Census contact page itself lists this address for media enquiries only, so the form is the safer route.
- Older address: `statisticscustomerservices@nrscotland.gov.uk` appears in a 2011 Census user guide and an ONS page. Treat it as a fallback only.

---

**To:** Scotland's Census, National Records of Scotland
**Subject:** Census 2022 output-area tables UV406 and UV113: what does "-" mean?

Dear Census team,

I am building a public statistics site (British Exchange) that uses the Scotland's Census 2022 output-area tables, downloaded from
<https://www.scotlandscensus.gov.uk/documents/2022-output-area-data/> (file `Census-2022-Output-Area-v1.zip`):

- UV406 Household size
- UV113 Household composition - Households

In these tables the number 0 never appears. Empty cells are printed as "-". The files' notes say that Statistical Disclosure Control has been applied, but they do not say what "-" means, and I could not find a table of symbols on the website.

**Our reading:** "-" means a true count of zero. We load it as 0.

**Example:** UV406, output area S00135307, the "Seven people" and "Eight or more people" columns both show "-". The row reads 62, 22, 24, 8, 5, 4, 1, -, -.

Could you please confirm in writing:

1. Does "-" in these tables always mean a count of zero?
2. Can any cell marked "-" instead mean a value that was suppressed, withheld or not applicable? If so, how can a user tell the difference?
3. Is a "-" cell always the published, perturbed value? Can cell key perturbation turn a small count into "-", or a "-" into a small count?

I understand NRS did not perturb zeros for 2022 (PMP017, Cell Key Perturbation). A one-line answer will do. If there is an NRS page that defines the symbol, a link would be enough.

Thank you,
[Name]
[Organisation / email]

---

**Short version for the 1,200-character web form:**

Hello. In the Census 2022 output-area tables UV406 (Household size) and UV113 (Household composition), from Census-2022-Output-Area-v1.zip, empty cells show "-" and the number 0 never appears. We can find no definition of "-". We read it as a true zero. Example: UV406, output area S00135307, "Seven people" and "Eight or more people" both show "-". Please can you confirm in writing: (1) does "-" always mean a count of zero? (2) can "-" ever mean suppressed or not applicable, and how would a user tell? (3) can perturbation turn a small count into "-" or the reverse? A link to an NRS page that defines the symbol would be enough. Thank you, [Name].
