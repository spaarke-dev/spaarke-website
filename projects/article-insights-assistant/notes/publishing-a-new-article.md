# Publishing a new article, with the assistant in mind

Short, because most of it is already automatic.

## What happens on its own

`npm run build` runs the corpus manifest build first. So a new MDX file in
`content/blog/` is in the assistant's routing index on the next deploy, and its
full text is available to the `read_article` tool, with its headings, its anchors
and a citation marker printed beside each heading.

Nothing needs indexing. There is no vector store and no embedding step. The model
reads a cached index of every article (slug, title, date, two sentences each),
picks the one to three that answer the question, and reads their full text on
demand. That is spec KD-07, which replaced KD-01's whole-library context.

## The two things that are not automatic

### 1. The routing summary

```
npm run insights:summaries
```

Writes the two-sentence summary the index carries for any article that does not
have one, into `content/insights/article-summaries.json`. Named entities first,
then the core takeaway, 35 to 45 words. Well under a cent an article.

Without it the build warns and the index falls back to the frontmatter
`summary`, which is longer and written for readers rather than for routing. The
article still gets found, less reliably.

Read the summary before committing it. It decides which questions open the
article, so check that it names the things a reader would ask about: the
frameworks, products, figures and named concepts in the piece.

### 2. Entry card questions

```
npm run insights:questions
```

Generates six questions for any article that does not have them and leaves the rest
alone, so it is safe to run whenever. The console shows three of the six, drawn
fresh each page load, with summarize last.

Without it the console opens on that article with no chips. Degraded rather than
broken: the reader can still type a question, and every other article is
unaffected. The corpus build prints a note naming any article that is short.

Read the six before shipping. They are reader-facing copy in the reader's voice and
they occasionally name a competitor, which the prompt then constrains.

## The ceiling

The build prints one line on every run: the article count, the routing index size,
the cached prefix against its 20,000 token ceiling, and the largest article. The
ceiling applies to what is cached on every request (the tool definition, the index
and the instructions), not to the library's text, so a new article adds about 120
tokens rather than 5,000. It warns at 80% and fails above the ceiling. If it ever
warns, shorten the longest summaries before anything else.

It also notes any article over about 25,000 tokens read in full. That still works;
it makes a question that reads it more expensive.

## What the writing itself should do

**Headings should be H2 or H3, with text distinct enough to produce distinct
anchors.** The citation anchors come from the same slugger that runs on the
rendered page, so two headings with the same words produce two anchors that differ
by a numeric suffix, and a citation is then one edit away from pointing at the
wrong one.

**Em dashes in a title will be reproduced.** The assistant quotes a title exactly
when it cites the article. Two published titles contain one and the owner has
decided they keep it; that is a deliberate exception rather than a gap in the dash
repair, which covers prose the model writes.

## After it is live

```
npm run insights:gap
```

Reports what readers asked that the articles did not answer. A question answered
from general knowledge is a subject the library does not cover, which makes this
the brief for the next piece rather than a defect report.

`insights.answer` now also records `readSlugs` and `rounds`, so a new article that
never gets read is visible: either nobody asks about it, or its summary does not
say what it covers.
