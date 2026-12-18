# The Imperative to Transform: series workspace

*Opened 2026-12-10. Delete or archive this file when the series closes.*

Four independent articles for managing partners and practice leaders in
independent, corporate-facing law firms, plus a standalone companion on
intellectual property practice. The writer supplied finished drafts and an
editorial framework, so the series skipped `idea-to-brief` and
`content-pipeline`: the framework in `series-overview.md` serves as the
brief, and the drafts in `source/` are the writer's text. Claude did a
house-voice edit of each draft (style guide, AI-tells sweep, voice lint at
zero errors) and rebuilt every exhibit in the house style.

## Schedule

| Publish | Title | Slug | Ships as |
|---|---|---|---|
| Fri 2026-12-11 | The Imperative to Transform: Building a Technology-Led Legal Practice | `building-a-technology-led-legal-practice` | `draft: true` |
| Fri 2026-12-18 | From Human Capital to Operating Capability: The New Economics of Legal Services | `from-human-capital-to-operating-capability` | `draft: true` |
| Week of 2026-12-21 (placeholder Tue 2026-12-22) | The Imperative to Transform in Intellectual Property Law | `the-imperative-to-transform-ip-law` | `draft: true` |
| Mon 2026-12-15 (post-dated; release week of 2026-12-21) | The Capability Dividend: Creating and Capturing Value in Technology-Led Legal Services | `the-capability-dividend` | `draft: true` |
| Fri 2027-01-01 | Financing the Transformation: A New Operating Architecture for Independent Law Firms | `financing-the-transformation` | `draft: true` |

All five merge as drafts (owner decision, 2026-12-10): nothing appears in
the library, the sitemap or the Ask the Library index until it is released.
A draft still renders at its URL (`/why-spaarke/<slug>`), unlisted, so it
can be reviewed on the live site or on the pull request's preview
environment. To release an article, flip `draft` to `false` in a one-line PR
on its day, and in the same PR add its reviewed routing summary
(`npx tsx scripts/generate-article-summaries.ts`) and entry-card questions
(`npx tsx scripts/generate-suggested-questions.ts`); the corpus build warns
when either is missing. If the IP date or either holiday Friday moves,
change `date`, `posted` and the file name together.

## Files

- Articles: `content/blog/<date>-<slug>.mdx`.
- Exhibits: `public/articles/<slug>/exhibit-N.svg`, drawn by
  `scripts/generate-imperative-exhibits.py` (the reproducible source the
  framework asks for; every figure is computed there from the stated
  inputs). Two exhibits are markdown tables in the MDX: Exhibit 2 of the
  first article and Exhibit 3 of the financing article.
- Heroes: cut paper, `public/articles/<slug>/hero-v2.svg` and
  `hero-v2-dark.svg`, drawn by functions in
  `scripts/generate-cut-paper-heroes.py`.
- Writer's drafts and framework: `source/`, `series-overview.md`.

## Decisions taken in the edit (for the writer to confirm)

- **Byline** is `Ralph Schroeder`, as on the two most recent articles. The
  framework leaves final attribution open.
- **Exhibit 3 of the IP article was reconciled.** The draft's chart showed a
  $24,000 hourly fee for 40 hours against a $50,000 fee for 100 hours,
  which no single rate produces. The rebuilt example uses a $500 billing
  rate and $300 hourly delivery cost: today $50,000 fee and $20,000 profit;
  with AI and hourly billing $20,000 and $4,000 (after $4,000 of
  technology, review and quality assurance); priced on value $30,000 and
  $14,000.
- **The IP article's notes paragraph** cited a private December 2026
  strategy briefing. That reference was removed; the public article cites
  only public sources.
- **No series numbering** in the text (writer's rule for companion pieces);
  cross-references say "In our article [title]", never "earlier" or "later", so the publication order does not matter (owner decision, 2026-12-18). The Capability Dividend is post-dated to 2026-12-15.

- **Aligned with the v05 commercial model (2026-12-15).** The strategy
  paper "Strategic Value and Commercial Economics v05" splits the fee into
  two levers: a lower price for existing operations and a separately priced
  set of new capabilities. The Capability Dividend now defines the value
  capture premium as the price of new capabilities ($514,000 in the
  example) and calls the $257,000 net increase the net additional
  investment; its Exhibit 2 is the v05 crossover curve. Financing the
  Transformation shows the two levers and the $50,000 internal transition
  cost (five-year managed total $14.185 million). From Human Capital adds
  that fees follow capacity, not firm revenue or provider headcount.
- **Equity removed.** The equity paragraphs in The Capability Dividend and
  Financing the Transformation were cut (equity is off the public site,
  2026-12-08). The MSO structure section in Financing is unchanged pending
  the owner's call.

## Open questions

- Holiday Fridays: 2026-12-25 and 2027-01-01 are Christmas and New Year's
  Day. Keep, or move to the following Monday or Tuesday?
- The exact day for the IP article in the week of 2026-12-21.
- The financing article keeps the draft's MSO structure section. Earlier
  rulings said not to emphasize MSO structure. Keep, trim or cut?
- Bot-blocked source links (ABA, McKinsey, OECD, the QJE and AEJ DOIs)
  return 403 to automated checks and need a click-test in a browser.
