# Features Are Not a Product

Working title. Writer's idea, 2026-12-07, refined in session the same day.
Research: `content-platform/research/2026-12-features-not-product/`.

## Topic in one sentence

Organizations can now build their own software with coding agents (Claude
Code, GitHub Copilot, OpenAI Codex, Google's agents) and AI app builders
(Lovable and others), and they should; but
what most of them build is a collection of features, and a product that a
business can rely on needs essential components that builders without
software product experience do not see.

## Why now

- Agentic engineering has made building real and widespread. Business users
  and legal teams are building tools themselves.
- The "SaaSpocalypse" (early 2026): markets priced in the idea that AI-built
  software will replace bought software. Quote the term.
- The same dynamic has produced hundreds of AI startups, and legal
  departments are now evaluating products that came out of that industry.

## Audience

Legal teams: legal operations directors, general counsel, law-firm operations
leaders. General enterprise argument, legal examples. This is the expanded
piece promised in the `legal-operations-ontology` plan (legal departments
building their own solutions).

Discussion piece, not marketing. Spaarke can appear, at most to say that we
agree with the approach the article recommends.

This is our viewpoint, not a research paper. Use the research to support the
points we make, but do not over-reference or cross-check every statement.
Nobody reads this as a peer-reviewed journal article. Cite where a claim
needs it (a figure, a quote, a named event); state our views as our views.

## Core premise (open the article with it)

A prime motivation for in-house builders is that vendors are not building
what they need, at the pace they need, or with the flexibility they need.
This is a core premise of the article and the basis for advocating platform
solutions, so it belongs at the beginning, ahead of the terminology.

Purpose-built legal systems of record and legal AI tools do provide domain
expertise and product wrapping. Their challenge is keeping up with the
platform providers, who are innovating both horizontally and vertically,
including specifically into legal. (This also answers the "what about
specialist legal vendors" counterargument.)

## Writer's additions, 2026-12-07 (after the research)

- **Portability of AI platform primitives.** Standardizing on one AI
  enterprise platform carries less lock-in than it seems, because the
  primitives are portable: skills, tools, and MCP servers are relatively
  standard or readily reproducible across AI platforms. (This answers the
  Allens and Verdantix single-provider warning.)
- **Microsoft's position.** Microsoft already has a large lead in enterprise
  system of record and data, and it is building its AI platform to be
  integrated and flexible, with the customer's choice of model. Microsoft is
  not, strictly, a frontier model provider (though it is releasing its own
  models), and that is what lets it offer model choice.
- **Why standardize on one enterprise AI agreement.** Cost (an enterprise
  pricing agreement) and the organizational side: user training, support,
  development skills.
- **Name the AI build tools.** Include Lovable and other AI app builders
  alongside the coding agents. Microsoft is opening its runtime to them,
  including Entra integration; for example, Lovable can now push to
  Microsoft using Entra ID. (Writer's statement; confirm the specifics.)

## The argument, in order

1. **What changed.** Call it agentic engineering, not vibe coding. "Vibe
   coding" is a 2025 term, and Andrej Karpathy did not mean it to become a
   movement; his newer and more accurate term is "agentic engineering". One
   paragraph on terminology, then move on.
2. **Building is real, significant, and should be embraced.** The value of
   software is letting people do things and solve problems. This is the same
   lane as Microsoft's (and others') low-code and no-code movement and the
   citizen developer.
3. **Why organizations build.** Accessibility, creativity, and the wish to
   meet specific, tailored, personal or organization-specific requirements
   that vendors often cannot match. Cost is a less common motive,
   particularly for in-house product builds, where there is recognition that
   the cost will not be lower and is often higher.
4. **Features and products.** Do not be dismissive. Builders believe they are
   building products, modules, or tools. The point is that what they build is
   a collection of features, not yet a product, because a product has
   essential components that end-user builders (and sometimes internal
   development teams) do not understand.
   - Single-user tools and limited-purpose or limited-duration tools are good
     and should be encouraged, where safe.
   - The organizational risk is drifting into building an internal software
     product competency.
   - The test for where a tool sits: who depends on it, for how long, and what
     data it touches. Three tiers: personal tool, team tool, enterprise system.
5. **What an enterprise product requires, regardless of source.** Not a claim
   that in-house products cannot meet these, or that vendor products are
   better. Users do not evaluate in-house software differently from purchased
   software; most do not know which one they are using and do not care.
   Present as a checklist call-out or visual (McKinsey exhibit style).
   - Identity and access
   - Data model and integrity
   - Audit trails
   - Retention and legal hold
   - Integration and APIs
   - Reliability, backup, and recovery
   - Scalability and performance
   - Security patching and dependencies
   - Support model, user training, and a named owner
   - Usability, user experience, and accessibility
   - Upgrades and lifecycle
   - Freshness and continuing innovation (a roadmap, product management)
   - AI evaluation and handling of model changes
   - Cost control
6. **Feature factories.** A corollary to the in-house builder and a smaller
   section. Term coined by John Cutler (2016), expanded by Melissa Perri
   (Escaping the Build Trap). AI lets smart, experienced domain experts with
   no software product experience start companies. Abundant capital funds
   them, and they are then pushed to ship features without regard to product
   design and the other parts of an enterprise product. Feature accumulation
   becomes the gauge of success. Criticize the measure and the culture it has
   created, not the founders or investors, and name no vendors. It matters
   because legal departments are buying products from this industry.
7. **Platforms.** The new model for software is the platform. Salesforce
   pioneered it (sforce, Force.com); Microsoft followed with Power Platform
   and Dataverse. The frontier AI providers are now rolling out platforms.
   - Salesforce and Microsoft start from a database, system-of-record
     foundation. Anthropic, OpenAI, and Google start from the AI.
   - The convergence: the database platforms (Microsoft especially) are
     reorienting around the AI user experience, while the frontier AI
     providers are adding database-style capabilities to meet system-of-record
     requirements. Make this the centerpiece.
   - A platform supplies the product components, so builders supply only the
     features.
8. **How to decide.** An organization now needs both a system of record and
   AI. Both approaches can work. The database platforms let you build
   system-of-record applications with enterprise requirements included out of
   the box; the frontier AI providers supply the AI capabilities but leave you
   to build the system of record and the enterprise requirements. Set out what
   to weigh. The answer may be to select a system of record and a frontier AI
   provider and standardize on both.
   - Research reframing (accepted 2026-12-07): the AI providers govern the
     agent (identity, memory, activity); the record platforms govern the
     record; each now connects to the other. The decision becomes: which
     system holds the record and its obligations, which AI platform is the
     governed default, and how often that choice is reviewed.
   - Google owns both frontier models and databases; one sentence on it.
   - Microsoft's model choice, the portability of primitives, and the
     enterprise-agreement case belong here (see the writer's additions).

## Close

Spaarke may say it agrees with the approach (one line, not a pitch).

## What this should not become

- Dismissive of people who build. Building is good.
- A vendor-versus-in-house argument. The requirements apply to both.
- An attack on founders or investors, or a piece that names startups.
- A Spaarke pitch.
- "Vibe coding" used as the working term.

## Format

Long-form blog post (`length_target: open`). Founder byline. Checklist as a
call-out or exhibit.
