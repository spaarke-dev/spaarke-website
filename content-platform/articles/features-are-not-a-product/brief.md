---
slug: features-are-not-a-product
type: blog-post
publish_date: 2026-12-07
channels: [website, linkedin]
status: published
priority: normal
audience: legal-ops-director           # secondary: corporate-counsel, legal-tech-cio, firm-operations-leader
length_target: open                    # house calibration 4,300 to 5,500 words, 8 to 11 sections
byline: ralph-schroeder
campaign: none                         # writer ruling 2026-12-07: standalone
related: [microsoft-is-now-the-platform-for-legal-ai]   # ontology link dropped (writer, 2026-12-07)
github_issue: 268   # https://github.com/spaarke-dev/spaarke-website/issues/268 (created by content-pipeline, 2026-12-07)

# --- MDX frontmatter shape (per src/lib/blog.ts). Used when the draft is moved into content/blog/. ---
title: "Features Are Not a Product"
published_slug: features-are-not-a-product   # /why-spaarke/features-are-not-a-product
description: "Legal teams can now build their own tools with AI. Built inside the enterprise platform, those features can become products the organization relies on."
summary: "Legal teams often feel that vendors are not delivering the features and capabilities they need, and the frontier AI providers have given them the means to build those tools themselves. As self-built tools multiply, organizations risk losing sight of what a software product provides that a feature or a tool does not. This article sets out the advantages and the traps of building legal tools with AI, and a framework that balances the team's drive to create what it needs with the organization's requirements for enterprise products: build features and tools inside the enterprise platform."
date: 2026-12-07
author: "Ralph Schroeder"
tags:
  organization: [corporate-legal, law-firm]
  function: [operations, executive, it]
  topic: [ai-copilot, workflow, compliance]
  theme: [platform, ai-strategy, buyer-enablement]
heroImage: /articles/features-are-not-a-product/hero.svg
heroImagePosition: center
draft: true
keyTakeaways:
  - "Legal teams often feel that vendors are not delivering the features and capabilities they need, and coding agents and AI app builders now let them build those tools themselves."
  - "What a legal tool builder produces is usually a set of features. An organization that relies on it also needs security, data integrity, audit, retention, support, training, and an owner who keeps it current."
  - "Left unmanaged, AI-directed building turns an in-house team into the feature factory John Cutler described, measuring progress by what it ships."
  - "Users judge software built in-house by the same standard as software they buy, and most cannot tell which is which."
  - "The record platforms and the frontier AI providers now supply most of the parts of a product, and they increasingly connect to each other."
  - "The better answer is for legal tool builders to build their features and tools inside the enterprise platform: a chosen system of record and AI platform, standardized under enterprise agreements."
featured: false
---

# Topic

Legal teams, like the rest of the enterprise, can now build their own tools
with coding agents (Claude Code, GitHub Copilot, OpenAI Codex, Google's agents)
and AI app builders such as Lovable. The article sets out the advantages and
the traps of AI-directed tool building, and a framework that balances the
team's drive to create what it needs with the organization's requirements for
enterprise products. Its recommendation is that legal tool builders build
their features and tools inside the enterprise platform. It does not advocate
one-off building outside it (writer ruling 2026-12-07).

The piece is the expanded treatment that the plan for
`legal-operations-ontology` promised, on legal departments building their own
solutions.

# Angle / Point of view

**The writer's draft of the opening** (2026-12-07; the ideas and their order
are settled, and the draft puts them into house voice):

> Legal teams are frustrated that their needs are not being met, and excited
> by the potential that the frontier AI providers have opened for building the
> solutions they think they need. The challenge is that as these user-built
> tools proliferate and organizations make decisions about how best to support
> their users' and the business's needs, there is the loss of perspective of
> what a true software product provides as compared to a built feature or
> tool. In essence the AI-directed coding revolution has allowed John Cutler's
> "feature factory" and Melissa Perri's "build trap" to become how in-house
> teams are approaching their software needs. This article discusses the
> advantages and the traps of in-house AI-directed tool development, and a
> framework approach for how to balance the innovation and motivation of legal
> teams and users to create what they need and the organization's
> requirements for enterprise capable products.

Two wording notes for the draft: "revolution" is on the do-not-say list
(`vocabulary.md`, section 2), so the draft names the change plainly; and the
frustration is stated as the team's view of its vendors ("Legal teams often
feel that vendors are unable to deliver, or are not delivering, the features
and capabilities they need").

The argument behind it. The impulse to build is good, and it continues the
low-code and citizen developer movement: software exists to let people do
things and solve problems, and the people closest to the problem now have the
means to solve it. What a legal tool builder produces is usually a set of
features. Builders believe they are building products, modules, or tools, and
what they build is useful, but an enterprise product also needs components
that builders without software product experience do not see, and that
internal development teams sometimes miss as well. Users hold the result to
the same standard as anything they buy. Without a framework, an in-house team
becomes a feature factory: it measures progress by what it ships.

The framework has three parts, and the article delivers them in this order:
a test that places each tool by who depends on it, for how long, and what data
it touches; the components every enterprise product needs, whoever builds it;
and the enterprise platform as the place to build, because the platforms now
supply most of those components. The record platforms (Salesforce, Microsoft)
and the frontier AI providers (Anthropic, OpenAI, Google) approached the
problem from opposite sides and are converging. The recommendation is that
legal tool builders build their features and tools inside the enterprise
platform: a chosen system of record and AI platform, standardized under
enterprise agreements.

**Thesis, for the opening** (wording for the writer to settle): "Legal tool
builders should build the features and tools their teams need, and build them
inside the enterprise platform, which supplies what turns a feature into a
product."

**The phrase to repeat** at the opening, the heading of the section that
proves the claim, and the close (proposal): "inside the enterprise platform".

# What has changed

Coding agents and AI app builders have put software building within reach of
the people who know the problem. Over 2025 and 2026 the tools moved from
developers' editors into the hands of business users, and the platform
vendors opened their runtimes to them; Microsoft, for example, now lets apps
built in Lovable authenticate with Entra ID (**TBD — confirm**). That is the
main cause, and the thesis names it.

Two developments follow from it and stay subordinate to it in the prose. The
market read it as a threat to bought software: the "SaaSpocalypse" of early
2026, when software and legal information stocks fell after Anthropic released
its Cowork plugins, including a legal plugin. And the same tools have made it
easy to start software companies, which has multiplied the products a legal
team is asked to evaluate. The SaaSpocalypse is context in one paragraph, not
the anchor of the piece; no single release date anchors it.

# The direction legal teams are taking

**This is the core premise and it opens the article** (writer ruling
2026-12-07). Legal teams often feel that vendors are unable to deliver, or are
not delivering, the features and capabilities they need, at the pace they
need, or with the flexibility they need, and a team that can now build for
itself does. The motive is fit, speed, control, and creativity far more than
cost; in practice an in-house product build rarely costs less, and often costs
more. The direction the article endorses is building inside the enterprise
platform, not one-off building outside it.

The same premise is the case for platforms. Purpose-built legal systems and
legal AI tools bring domain expertise and product packaging, but they have to
keep pace with platform providers that are innovating horizontally and, in
2026, vertically into legal. A team that builds on a platform gets the
platform's pace and adds its own fit.

The shortfall the article names plainly, with the team as the subject: a team
that keeps building can drift into running an internal software product
business without the disciplines a product needs. Personal tools and
short-lived tools are good and should be encouraged where they are safe; the
risk begins when other people depend on a tool for longer than its builder
planned. The remedy sits in the same section: a tiering test and the
checklist.

# What we assert from practice

The writer's claims, quoted or close to his words. They carry no citation and
are stated flat, with the mechanism.

- "Legal teams often feel that vendors are unable to deliver, or are not
  delivering, the features and capabilities they need, at the pace they need,
  or with the flexibility they need."
- "As user-built tools proliferate, organizations lose perspective on what a
  true software product provides as compared to a built feature or tool."
- "Most users have no idea whether a product is built in-house or licensed,
  and they do not care. A company should not expect in-house software to be
  judged any differently from purchased software."
- "Cost is a less common motive for building, particularly for in-house
  product builds, where there is recognition that the cost will not be lower
  and is often higher."
- "End-user builders, and sometimes internal development teams, do not
  understand the essential components of a product."
- "Purpose-built legal vendors have to keep up with platform providers that
  are innovating both horizontally and vertically into legal."
- "The primitives of an AI platform (skills, tools, MCP) are relatively
  standard or readily reproducible across AI platforms."
- "Standardizing on one enterprise AI agreement matters for cost, through
  enterprise pricing, and for user training, support, and development skills."
- "Microsoft is not, strictly, a frontier model provider, and that is what lets
  it offer customers their choice of model."

# Where the reader starts

The close carries these as imperatives, addressed to legal operations leaders:

- Take stock of what the team has already built, and place each tool by who
  depends on it, for how long, and what data it touches.
- Encourage personal tools, and agree in advance what moves a tool to the team
  or enterprise tier.
- Hold every enterprise-tier tool to the checklist, and name its owner.
- Choose the system of record that holds the legal record and its obligations,
  and the AI platform that will be the governed default, and put both under
  enterprise agreements.
- Build new features on those platforms as skills, tools, and MCP connections,
  so they keep their value if the model or the provider changes, and set an
  interval for reviewing the choice.

# Why now

Building has moved from a few innovation teams to anyone with a coding agent,
and legal teams are doing it: law firm lawyers building their own utilities,
communities such as vibecode.law running build events, and 2026 legal
launches from the frontier providers that invite teams to configure and
extend. At the same time, legal departments are being asked to evaluate a
large number of new AI products. In our earlier ontology article we noted that
departments want the ability to build their own solutions and said a fuller
treatment would follow; this is it.

# Must include

Section order follows the argument. Eight to ten H2 sections; headings render
verdicts (`style-guide.md`, section 4).

- **The opening.** Follows the writer's draft above, in its order: legal
  teams' frustration with vendors and excitement about what the frontier AI
  providers have opened; the loss of perspective on what a product provides
  as self-built tools multiply; the feature factory and the build trap as how
  in-house teams now approach their software needs; and one sentence saying
  the article covers the advantages, the traps, and a framework. Thesis by
  word 250. One cross-link in the first person to
  [The Legal Operations Intelligence Ontology](/why-spaarke/legal-operations-ontology)
  ("In our earlier article ... we noted that departments want to build their
  own solutions").
- **Terminology, in one paragraph.** "Vibe coding" was Andrej Karpathy's 2025
  description of throwaway building, and his newer term is "agentic
  engineering" (**TBD — confirm** wording and date, about 2026-02-04). Use
  "agentic engineering" or plain "building with AI" from then on. Note that
  Addy Osmani and Simon Willison define agentic engineering as a human owning
  quality and correctness; the article adopts that as the standard a builder
  has to reach, or get from a platform.
- **The impulse to build is right, and it belongs inside the enterprise
  platform.** The value of software is letting people do things and solve
  problems. Endorse the builders and the impulse; do not endorse one-off
  building outside the enterprise platform. Place it in the lineage of
  low-code and the citizen developer (Microsoft Power Platform as the
  reference). Name the tools: Claude Code, GitHub Copilot, OpenAI Codex,
  Google's agents, Lovable and other AI app builders. Microsoft opening its
  runtime, including Entra ID for apps built in Lovable (**TBD — confirm**).
  Law firm examples used lightly: Debevoise lawyers building their own small
  tools, which Avi Gesser describes as "one-off problem-solving" (Law360,
  2026-02-19).
- **Why teams build.** Fit, speed, control, and creativity, ahead of cost.
  Optional support: Retool's 2026 survey of builders outside IT, where "faster
  than IT" and "existing software does not fit" lead and cost does not appear
  (use the direction, not the vendor's percentages, unless the writer wants
  them). State the cost point from practice.
- **Features and products.** Respectful of builders. What a builder makes is
  useful and is a set of features. The three tiers, with Microsoft's own
  Power Platform guidance as the precedent ("personal productivity, team
  collaboration, and enterprise development"; Microsoft Learn): the test is
  who depends on the tool, for how long, and what data it touches. Personal
  and short-lived tools are encouraged. The risk is drifting into an internal
  product competency. Users judge in-house and bought software the same way.
  Vibecode.law's organizers make the same point about their own events ("The
  aim was not production-ready software on day one").
- **Feature factories, in-house and in the market.** Introduced in the
  opening and developed here, after the tiers and before the checklist. John
  Cutler's "12 Signs You're Working in a Feature Factory" (2016) and Melissa
  Perri's *Escaping the Build Trap* (2018): output mistaken for outcome. Drew
  Houston's account of Steve Jobs calling Dropbox "a feature, not a product"
  may open the section, attributed as Houston's recollection. Two sides of
  one pattern:
  - In-house: AI-directed building lets a legal team ship tools faster than it
    can support them, and the count of tools becomes the measure of progress.
    This is the side the opening names, and it gets the larger share.
  - In the market: AI lets experienced domain experts without software
    product experience start companies, abundant capital funds them, and the
    pressure to ship pushes feature count ahead of product design and the
    other parts of a product. Shorter. Criticize the measure and the culture;
    name no startups and no investors. It matters because legal departments
    buy from this industry, and the checklist applies to what they buy as much
    as to what they build.
- **What an enterprise product requires, whoever builds it** (Exhibit 1, the
  checklist as a call-out in McKinsey exhibit style). The section that proves
  the thesis; its heading repeats the phrase. Not a claim that in-house cannot
  meet it or that vendors do. Grouped so the reader can hold it:
  - Security and control: identity and access; audit trails; security
    patching and dependencies.
  - Data and records: data model and integrity; retention and legal hold;
    integration and APIs; backup and recovery.
  - Operations: reliability; scalability and performance; cost control.
  - People: usability and accessibility; user training; a support model; a
    named owner.
  - Lifecycle: upgrades; freshness and a roadmap; AI evaluation and handling
    model changes.
  One or two pieces of support at most: the spreadsheet era as the closest
  precedent (Panko's audits finding errors in most spreadsheets), and one
  figure on AI-generated code security (Veracode, 2025: flaws in 45% of test
  cases). Retention and legal hold get a sentence of their own, because no
  general framework names them and a legal reader will look for them.
- **Platforms supply the product** (Exhibit 2: the two starting points and
  where they meet). Salesforce pioneered the model (AppExchange 2005,
  Force.com 2007 to 2008); Microsoft followed with Power Platform and
  Dataverse. Both start from the database and the record. Anthropic, OpenAI,
  and Google start from the AI. The convergence, in each side's own words:
  Salesforce's Headless 360 ("Everything on Salesforce is now an API, MCP
  tool, or CLI command"), Microsoft's Dataverse team calling it an agent data
  platform; OpenAI Frontier's business-context layer, Anthropic's legal
  connectors and managed agent memory. The precise framing (accepted
  2026-12-07): the AI providers govern the agent (its identity, memory, and
  activity), the record platforms govern the record, and each now connects to
  the other. One sentence on Google, which owns both models and databases.
- **Microsoft's position.** A lead in the enterprise system of record and
  data, an AI platform built to integrate, and a choice of models, which its
  position outside the frontier model race makes possible (writer's view;
  Microsoft is releasing its own models too). Positive where the evidence
  supports it (`stance.md`, rule 10). Link
  [Microsoft Is Now the Platform for Legal AI](/why-spaarke/microsoft-is-now-the-platform-for-legal-ai)
  in the first person.
- **How to choose and why to standardize.** The recommendation, stated as the
  better answer (`stance.md`, rule 8). Three questions a general counsel can
  answer: which system holds the record and its obligations; which AI
  platform is the governed default; and how often that choice is reviewed.
  Why standardize: enterprise pricing, and concentrated training, support,
  and development skills. Why the lock-in risk is smaller than it looks:
  skills, tools, and MCP are portable or reproducible across platforms. Answer
  the single-provider caution (Allens, Verdantix) with that portability and
  the review interval. Place specialist legal applications: they add domain
  depth and packaging, and the test is whether they keep pace with the
  platforms and connect to them.
- **Both of our positions on AI** (`stance.md`, rule 9), in the article's own
  terms: building with AI is changing who makes software for legal teams;
  AI-generated code carries known limits, and the governed components a
  platform supplies are the deterministic answer to them. Link
  [Legal AI Is Not Deterministic](/why-spaarke/probabilistic-vs-deterministic)
  in the first person if it fits.
- **Counterarguments, each in a sentence or two where it arises:** code is
  cheap to regenerate (true for disposable tools, not for systems people
  depend on and that hold data); models keep improving (they do not supply
  ownership, support, or retention); Nadella's view that once logic moves to
  the AI tier the back ends get replaced (the durable layer is the record's
  permissions, workflow, and compliance, which is the product layer); no
  incident traced to a self-built legal tool has been reported (argue from
  the spreadsheet record and from duties that already apply); tiering read
  as gatekeeping (keep the personal tier nearly free of requirements).
- **The close**, under a heading that reuses "product": a short synthesis; the
  thesis in the opening's words and the sentence that discharges the title;
  the imperatives from "Where the reader starts"; then one line saying that
  Spaarke agrees with this approach and builds on it (writer ruling
  2026-12-07: close line only). Closing contact line per `voice/bylines.md`,
  section 6.

# Must NOT include

- "Vibe coding" as the working term after the terminology paragraph.
- Anything dismissive of builders or of building. The piece is for building
  inside the enterprise platform.
- Any sentence that reads as advocating one-off building outside the
  enterprise platform ("they should build", unqualified).
- A vendor-versus-in-house argument. The checklist applies to both.
- Named startups or investors in the feature-factory section, or criticism of
  founders as people.
- Spaarke near the opening, a disclosure paragraph, or a pitch. Spaarke
  appears once, at the close.
- A research-paper apparatus. This is our viewpoint: cite where a figure, a
  quote, or a named event needs it, and state our views as views (writer
  ruling 2026-12-07). No sentence about evidence the research could not find.
- The Tea app breach as an example of AI-built software; the evidence does
  not show it was.
- Salesforce described as a platform from its 2000 launch.
- A counted list of drivers, "AI is the force", or a single launch date as the
  anchor (`stance.md`, rule 3).
- Numbering or series language tying the piece to the Copilot companion
  pieces.
- Em dashes; the constructions in `voice/examples/ai-tells.md`; the words in
  `voice/vocabulary.md`, section 2.

# References

**Our earlier articles** (first person):

- [The Legal Operations Intelligence Ontology](/why-spaarke/legal-operations-ontology): dropped (writer, 2026-12-07); the building point was not a main takeaway of that article.
- [Microsoft Is Now the Platform for Legal AI](/why-spaarke/microsoft-is-now-the-platform-for-legal-ai), required.
- [Legal AI Is Not Deterministic](/why-spaarke/probabilistic-vs-deterministic), optional.
- [How to Build the Legal Operations Intelligence Platform](/why-spaarke/building-the-legal-operations-intelligence-platform), optional.
- The Copilot companion pieces, only if published before this one.

**External.** The research is in
`content-platform/research/2026-12-features-not-product/`: start with
`reports/Features are not a product.md`, whose section (a) lists what to check
at source. Use the sources that carry the argument; the writer does not want
every point referenced. The ones the plan is likely to use:

- Karpathy on vibe coding (2025-02-02) and agentic engineering (about 2026-02-04); Osmani and Willison on agentic engineering.
- Microsoft Learn, Power Platform governance and its three tiers of app development.
- Retool's 2026 builder survey (direction only).
- The SaaSpocalypse: Anthropic's Cowork plugins (2026-01-30) and the sell-off of 2026-02-03.
- Law360 on Debevoise (2026-02-19); vibecode.law organizers' statements.
- Panko on spreadsheet errors; Veracode GenAI code security report (2025).
- Cutler (2016), Perri (2018), Houston's account of Jobs (Forbes, 2011).
- Salesforce's timeline and Headless 360 (2026-04-15); Microsoft's Dataverse and Dynamics posts (2025 to 2026); OpenAI Frontier (2026-02-05); Anthropic's legal connectors (2026-05-12); Google's Gemini Enterprise Agent Platform (2026-04-22).
- Nadella on BG2 (December 2024), for the counterargument.
- Allens and Verdantix on single-provider commitment, for the counterargument.
- Microsoft and Lovable on Entra ID integration (**TBD — confirm**; not in the research yet).

**LinkedIn syndication.** Likely; the checklist exhibit makes a good excerpt.
Decided at content-pipeline.

# Voice notes

- **Register.** A founder and operator writing to peers, in the
  McKinsey Quarterly and HBR register. The arguing "we" carries the views. The
  piece is warmer toward builders than toward the feature-factory culture, and
  says so plainly in both directions.
- **Referencing.** Light. Research supports the discussion; it does not
  structure it. Attribute figures and quotes in the sentence that carries
  them, and leave our own views unhedged (`stance.md`, rule 1; writer ruling
  2026-12-07).
- **Terms.** "Legal tool builders" for the people who build with AI ("builders"
  for short after first use), and "tools" for what they build, kept
  throughout (writer ruling 2026-12-07).
  "Features" and "product" used exactly as the title uses them; a change of
  term reads as a change of meaning. "System of record" and "AI platform" for
  the two choices. "Legal team" for the users. "Agentic engineering" after the
  terminology paragraph.
- **Byline.** `author: "Ralph Schroeder"`, with the closing contact line from
  `voice/bylines.md`, section 6.
- **Exhibits.** Exhibit 1 (the checklist) is the centerpiece visual, styled as
  a consulting exhibit: a title that states the finding as a full sentence,
  five labeled groups, no icons. Exhibit 2 shows the two starting points and
  where they meet. A tier table may be a third exhibit if the plan needs it.

# Hero graphic

**Decided (writer, 2026-12-07):** the website's own diagram style with a
little added color (`voice/visual-identity.md`, section 0). The hero is
drawn and in place at `public/articles/features-are-not-a-product/hero.svg`,
generated by `hero-gen.py` in this folder.

**Composition:** on the left, six loose white pills for small legal tools
(intake form, clause checker, NDA bot, matter tracker, spend report,
deadline alerts), each with a colored dot from the brand spectrum. On the
right, the same tools inside a white "Enterprise platform" card, with chips
for identity, audit, retention, support, training, and owner, and a primary
"Product" pill beneath. Orange splash glow behind the card, with cyan and
lime glows at the left.

**Aspect ratio**: 16:9.

**Alt text**: "Loose labels for small legal tools on the left, and the same
tools arranged inside an enterprise platform card on the right, with
identity, audit, retention, support, training, and owner around them and a
Product label beneath."

# Unresolved

1. **Thesis and the phrase to repeat.** Proposals above; the writer settles
   them before the outline.
2. **Lovable and Entra ID.** The writer's statement; confirm what Microsoft
   and Lovable announced and when, and whether other app builders have the
   same integration.
3. **Karpathy's "agentic engineering" wording and date.** Seen only in
   secondary copies.
4. **Claims from practice.** Confirm, reword, or cut any of the eight.
5. **Exhibit count.** Two required; a tier table optional.
6. **Primary-source checks** for the quotes the plan keeps, from section (a) of
   the research report. Only the ones the draft actually uses need checking.
