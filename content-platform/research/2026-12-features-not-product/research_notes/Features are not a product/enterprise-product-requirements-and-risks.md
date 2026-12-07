# Enterprise product requirements and the risks of building without product experience

Research date: 2026-12-07. Notes are the researcher's own wording unless a passage is marked "verbatim". Each finding carries: claim, source (title, publisher or author, date), URL, verbatim or paraphrase, and a confidence label.

Confidence labels used:

- **Primary**: confirmed by opening the primary source in this session.
- **Secondary**: taken from a secondary report or a search summary of the source; the primary was not opened.
- **Unverified**: from researcher background knowledge or a single weak source; check before publishing.

## 1. Established frameworks for enterprise readiness and software product quality, and frameworks that tier apps by criticality

### Takeaway

Four independent frameworks (ISO/IEC 25010, EnterpriseReady, SOC 2 Trust Services Criteria, Microsoft Power Platform governance) converge on the same list the article's checklist uses: access control, auditability, integrity, reliability, security, maintainability, support, and change management. Microsoft publishes a documented three-tier model (personal productivity, team collaboration, enterprise development) with governance that rises with risk, which is the strongest available precedent for the article's tiering test.

### Cited Findings

**ISO/IEC 25010**

- ISO/IEC 25010:2023 (Systems and software engineering, SQuaRE, Product quality model) is Edition 2, published November 2023, and defines nine product quality characteristics, each divided into subcharacteristics. Paraphrase. Confidence: Secondary (ISO catalog page surfaced in search, not opened). Source: ISO, "ISO/IEC 25010:2023", 2023-11. [ISO catalog](https://www.iso.org/standard/78176.html)
- The first four characteristics and their subcharacteristics, as listed on the iso25000.com portal: Functional Suitability (completeness, correctness, appropriateness); Performance Efficiency (time behavior, resource utilization, capacity); Compatibility (co-existence, interoperability); Interaction Capability (appropriateness recognizability, learnability, operability, user error protection, user engagement, inclusivity, user assistance, self-descriptiveness). Paraphrase of a list. Confidence: Primary for these four (page opened; page is undated and does not state the edition, but "Interaction Capability" is the 2023 name). Source: iso25000.com, "ISO/IEC 25010", undated. [iso25000.com](https://iso25000.com/index.php/en/iso-25000-standards/iso-25010)
- The remaining five characteristics are Reliability, Security, Maintainability, Flexibility, and Safety. The 2023 edition renamed Usability to Interaction Capability and Portability to Flexibility, and added Safety. Paraphrase. Confidence: Unverified (researcher background knowledge; the page that lists them was not retrieved in this session). Pointer: [iso25000.com](https://iso25000.com/index.php/en/iso-25000-standards/iso-25010)

**EnterpriseReady (enterpriseready.io)**

- The EnterpriseReady guide lists 12 feature categories: Product Assortment, Single Sign-On, Audit Logs, Role Based Access Control, Change Management, Product Security, Deployment Options, Team Management, Integrations, Reporting and Analytics, SLA and Support, GDPR. Paraphrase of a list. Confidence: Primary. Source: EnterpriseReady, contributed by Replicated, undated. [enterpriseready.io](https://www.enterpriseready.io/)
- The site states the guide is based on a study of 50 leading SaaS applications. Paraphrase. Confidence: Primary. Same source. [enterpriseready.io](https://www.enterpriseready.io/)
- Caveat: EnterpriseReady is written for SaaS vendors selling to enterprises, and its publisher (Replicated) sells enterprise deployment tooling. It is a practitioner checklist, not a standard. Confidence: Primary for publisher identity. [enterpriseready.io](https://www.enterpriseready.io/)

**SOC 2 Trust Services Criteria (AICPA)**

- SOC 2 reports are assessed against five trust services categories: security, availability, processing integrity, confidentiality, and privacy. Only security (the "common criteria") is required in every report. Paraphrase. Confidence: Secondary (audit-firm and compliance-vendor explainers; AICPA TSP Section 100 not opened). Sources: Linford and Co., "Trust Services Criteria (TSCs) for SOC 2 Reports", date not captured, [linfordco.com](https://linfordco.com/blog/trust-services-critieria-principles-soc-2/); Cherry Bekaert, SOC 2 Trust Services Criteria guide, date not captured, [cbh.com](https://cbh.com/insights/articles/soc-2-trust-services-criteria-guide)
- The current criteria are the 2017 Trust Services Criteria with points of focus revised in 2022; the criteria themselves did not change in 2022. Points of focus are guidance, not mandatory controls. Paraphrase. Confidence: Secondary. Sources: Baker Tilly, "AICPA releases updated SOC 2 guide", date not captured, [bakertilly.com](https://www.bakertilly.com/insights/aicpa-releases-updated-soc-2-guide); Drata, revised points of focus explainer, [drata.com](https://drata.com/learn/soc-2/trust-services-criteria-revised-points)
- One compliance vendor reports 61 individual criteria across the five categories, 33 of them under Security. Paraphrase. Confidence: Secondary, single source for the count. [Secureframe](https://secureframe.com/blog/soc-2-updates)

**Microsoft Power Platform governance**

- Microsoft describes its own internal Power Platform environments as structured into three categories by risk and control. Verbatim (fragment): "personal productivity, team collaboration, and enterprise development". Confidence: Primary. Source: Microsoft Learn, "Develop a tenant environment strategy to adopt Power Platform at scale", ms.date 2026-10-17, page updated 2026-11-18. [Microsoft Learn](https://learn.microsoft.com/en-us/power-platform/guidance/adoption/environment-strategy)
- Personal productivity tier: for a user building an app or flow for themselves with no collaboration; routed to locked-down personal environments with restricted sharing and heavily restricted connectors; described as the least risky tier and exempt from the more rigorous compliance process. Paraphrase. Confidence: Primary. Same source. [Microsoft Learn](https://learn.microsoft.com/en-us/power-platform/guidance/adoption/environment-strategy)
- Team collaboration tier: for users building tooling and automation for their team; lifecycle, access management, and data labeling are controlled at group level; described as the next step up in risk. Paraphrase. Confidence: Primary. Same source. [Microsoft Learn](https://learn.microsoft.com/en-us/power-platform/guidance/adoption/environment-strategy)
- Enterprise tier: for solutions used broadly across the company; may hold the most sensitive data; highest risk; application lifecycle management is required, preproduction work happens in sandboxes, only managed solutions reach production, and environments are tied to a service registry that enforces recurring security and privacy reviews. Paraphrase. Confidence: Primary. Same source. [Microsoft Learn](https://learn.microsoft.com/en-us/power-platform/guidance/adoption/environment-strategy)
- Microsoft's guidance on personal productivity environments warns that tools that start personal can become popular and widely used, and recommends a sharing cap. Verbatim: "A common limit is between 5 and 50 users." Confidence: Primary. Same source. [Microsoft Learn](https://learn.microsoft.com/en-us/power-platform/guidance/adoption/environment-strategy)
- Microsoft's adoption maturity model ties support level to risk at the "300: Defined" level. Verbatim: "Defined risk profile dictates the level of support a solution receives (for example, IT supported, IT blessed, maker supported)". Confidence: Primary. Source: Microsoft Learn, "Adoption maturity model: Detailed capabilities", ms.date 2026-08-22. [Microsoft Learn](https://learn.microsoft.com/en-us/power-platform/guidance/adoption/maturity-model-details)
- The same model describes the lowest maturity level as makers supporting their own apps with no application lifecycle management process, and the "400: Capable" level as one where overshared, unused, and orphaned resources are identified and acted on and telemetry is used to identify business-critical apps. Paraphrase. Confidence: Primary. [Microsoft Learn](https://learn.microsoft.com/en-us/power-platform/guidance/adoption/maturity-model-details)
- The same model includes a "dedicated Power Platform product owner" at level 300 and "clearly understood roles and responsibilities" for support at level 400, which supports the checklist's "named owner" item. Paraphrase with short verbatim fragments. Confidence: Primary. [Microsoft Learn](https://learn.microsoft.com/en-us/power-platform/guidance/adoption/maturity-model-details)
- A "Productivity / Important / Critical" classification of production workloads appears in a community wiki (Power Platform Adoption Framework), not in an official Microsoft Learn page found in this session. Paraphrase. Confidence: Secondary (search summary of the wiki). [PowerPlatformAF wiki](https://github.com/PowerPlatformAF/PowerPlatformAF/wiki/4b-Enterprise-Architecture)
- A search summary states that the CoE Starter Kit is no longer actively maintained and its core capabilities have moved into the Power Platform admin center. Confidence: Unverified (search summary only; confirm at the CoE overview page before citing). [Microsoft Learn CoE overview](https://learn.microsoft.com/en-us/power-platform/guidance/coe/overview)

**Gartner on citizen-developed and AI-built apps**

- Gartner is reported to predict that by 2028, prompt-to-app approaches adopted by citizen developers will increase software defects by 2500%, attributed to "Predicts 2026: AI Potential and Risks Emerge in Software Engineering Technologies" dated 2025-12-03. Paraphrase. Confidence: Secondary (vendor blog quoting a paywalled Gartner report; Gartner's own text not seen). Source: ArmorCode blog, date not captured. [ArmorCode](https://www.armorcode.com/blog/your-genai-code-debt-is-coming-due-heres-what-gartner-predicts)
- Gartner is reported to expect 60% of vibe-coded applications to be retired by 2028 for failing to deliver predictable business value, and 30% of engineering teams to face capacity strain maintaining citizen-built apps, attributed to a 2026-06-29 Gartner report (analyst Nitish Tyagi), "Govern Vibe Coding for Citizen Developers With Self-Service Platforms". Paraphrase. Confidence: Secondary (vendor reprint landing page). [Tray.ai](https://tray.ai/guides/gartner-govern-vibe-coding/)
- A June 2026 Gartner note is titled "Code Is Code, Regardless of How It's Created", which matches the article's premise that requirements apply regardless of source. Title only. Confidence: Secondary (Gartner abstract listing in search results; abstract not opened). [Gartner abstract](https://www.gartner.com/en/documents/8591637) (the exact document number for this title was not confirmed; treat the URL as a lead)
- A Gartner press release dated 2026-11-18, "Gartner Identifies the Top Strategic Technology Trends in Software Engineering for 2026 and Beyond", is reported to predict that by 2028 organizations with AI coding harness infrastructure will see 60% fewer post-deployment defects than those without. Paraphrase. Confidence: Secondary (the Gartner page returned HTTP 403 in this session). [Gartner newsroom](https://www.gartner.com/en/newsroom/press-releases/2026-11-18-gartner-identifies-the-top-strategic-technology-trends-in-software-engineering-for-2026-and-beyond)

### Inferences

- Checklist mapping. Each item in the planned exhibit has at least one framework anchor:
  - Identity and access: EnterpriseReady (SSO, RBAC, team management); SOC 2 security; ISO 25010 security.
  - Data model and integrity: SOC 2 processing integrity; ISO 25010 functional correctness.
  - Audit trails: EnterpriseReady audit logs; SOC 2 security.
  - Retention and legal hold: SOC 2 confidentiality and privacy; EnterpriseReady GDPR. No framework reviewed names legal hold directly (see Gaps).
  - Integration and APIs: EnterpriseReady integrations; ISO 25010 compatibility (interoperability).
  - Reliability, backup, recovery: SOC 2 availability; ISO 25010 reliability; EnterpriseReady SLA and support.
  - Scalability and performance: ISO 25010 performance efficiency (capacity).
  - Security patching and dependencies: EnterpriseReady product security; ISO 25010 maintainability.
  - Support, training, named owner: EnterpriseReady SLA and support; Microsoft maturity model (product owner, support tiers).
  - Usability and accessibility: ISO 25010 interaction capability (learnability, inclusivity, user error protection).
  - Upgrades and lifecycle: EnterpriseReady change management; Microsoft ALM requirement for the enterprise tier.
  - Roadmap and continuing innovation, AI evaluation and model change handling, cost control: not covered by the classic frameworks. These are the article's own additions and should be presented as such.
- A practical tiering test can be built from Microsoft's model plus the three variables in the brief (who depends on it, for how long, what data it touches):
  - **Personal tool**: one user, no sharing, no sensitive or client data, disposable. Requirements: almost none beyond approved data sources.
  - **Team tool**: a known small group (Microsoft's common sharing cap of 5 to 50 users is a usable threshold), months of expected life, team-level data. Requirements: a named owner, access tied to group membership, backup, a stated support expectation.
  - **Enterprise system**: used across functions or by people who do not know the builder, expected to outlive the builder's tenure in role, or touching confidential, privileged, personal, or regulated data. Requirements: the full checklist.
  - Promotion triggers worth stating in the article: the user count passes the cap; someone outside the team depends on the output; the tool becomes a system of record; the builder changes roles; it starts to hold sensitive data. Microsoft's own guidance notes that tools "start as personal productivity but later become popular", which is the drift the article warns about.
- The frameworks were written for vendors and platform teams. None was written for an end user with a coding agent, which supports the article's claim that builders do not see these requirements unless someone shows them.

### Gaps

- The five remaining ISO/IEC 25010:2023 characteristics and all their subcharacteristics were not confirmed at a primary source in this session. Verify against the ISO standard or the second page of the iso25000.com listing.
- AICPA TSP Section 100 itself was not opened. The SOC 2 material rests on audit-firm and vendor explainers.
- No Forrester guidance on citizen-developed or AI-built apps was found in the searches run.
- All Gartner figures are secondhand. The 2500% defect prediction in particular has an unclear baseline and should be attributed carefully ("Gartner predicts, as reported by...") or dropped.
- No official Microsoft page was found using the exact labels "productivity / important / critical". Use Microsoft's "personal productivity, team collaboration, enterprise development" wording instead.
- No reviewed framework names legal hold explicitly. That item needs a legal or records-management source (for example Sedona Conference or ISO 15489), which is outside this researcher's searches.

## 2. Security and quality of AI-generated code, and incidents involving vibe-coded apps

### Takeaway

Multiple independent studies from 2021 to 2026 find that AI-generated code carries security flaws at a high rate and that users overestimate its safety, and a run of 2025 to 2026 incidents shows the same missing basics each time: no separation of test and production, no access rules on the database, secrets in client code. Most of the quantitative reports come from vendors with a commercial interest, and the incidents involve consumer or startup apps, not enterprise legal systems.

### Cited Findings

**Studies and reports**

- Veracode's 2025 GenAI Code Security Report (released 2025-07-30) tested more than 100 large language models on 80 coding tasks and found that the models introduced an OWASP Top 10 class vulnerability in 45% of test cases. Paraphrase. Confidence: Secondary (press release and trade press summaries; full report not opened). Sources: Veracode press release, 2025-07-30, [veracode.com](https://www.veracode.com/press-release/ai-generated-code-poses-major-security-risks-in-nearly-half-of-all-development-tasks-veracode-research-reveals/); Help Net Security, 2025-08-07, [helpnetsecurity.com](https://www.helpnetsecurity.com/2025/08/07/create-ai-code-security-risks/)
- Same report: Java had the highest failure rate (above 70%); Python, C#, and JavaScript ranged from 38% to 45%; models failed to defend against cross-site scripting in 86% of relevant samples and log injection in 88%; security performance did not improve as models got better at producing syntactically correct code. Paraphrase. Confidence: Secondary. [Veracode press release](https://www.veracode.com/press-release/ai-generated-code-poses-major-security-risks-in-nearly-half-of-all-development-tasks-veracode-research-reveals/)
- Veracode published an October 2025 update to the report. Contents not reviewed. Confidence: Secondary (title only). [Veracode](https://www.veracode.com/resources/2025-genai-code-security-report/)
- Stanford user study (Perry, Srivastava, Kumar, Boneh), "Do Users Write More Insecure Code with AI Assistants?", ACM CCS 2023: participants with an AI assistant wrote less secure code on four of five tasks and were more likely to believe their code was secure. Participants who gave more specific instructions produced more secure code. Paraphrase. Confidence: Secondary (arXiv abstract via search; paper not opened). arXiv 2211.03622, first posted 2022-11, v3 2023-12. [arXiv](https://arxiv.org/abs/2211.03622)
- NYU study (Pearce et al.), "Asleep at the Keyboard? Assessing the Security of GitHub Copilot's Code Contributions" (2021, IEEE S&P 2022): roughly 40% of programs generated by Copilot in security-relevant scenarios contained vulnerabilities. Paraphrase. Confidence: Secondary for the 40% figure (characterized by a later paper, not read at source). URL from researcher memory, not opened: [arXiv 2108.09293](https://arxiv.org/abs/2108.09293)
- GitClear, "AI Copilot Code Quality" (February 2025): analysis of 211 million changed lines from 2020 to 2024; 2024 was the first year in which copy-pasted lines exceeded moved (refactored) lines; refactoring fell from about 25% of changed lines in 2021 to under 10% in 2024; duplicated code blocks of five or more lines rose about eightfold during 2024. Paraphrase. Confidence: Secondary (trade press). Sources: DevClass, 2025-02-20, [devclass.com](https://www.devclass.com/ai-ml/2025/02/20/ai-is-eroding-code-quality-states-new-in-depth-report/1626250); TechCrunch, 2025-02-21, [techcrunch.com](https://techcrunch.com/2025/02/21/report-ai-coding-assistants-arent-a-panacea)
- GitClear's 2026 follow-up research reports 623 million analyzed changes from 2023 to 2026 and code duplication up 81% compared with pre-AI levels. Paraphrase. Confidence: Secondary (search summary of GitClear's page; exact publication date not captured). [GitClear](https://www.gitclear.com/write_only_mode_ai_research)
- CodeRabbit, "State of AI vs Human Code Generation" (2025-12-17): 470 open-source pull requests (320 AI co-authored, 150 human only); AI co-authored pull requests averaged about 10.83 issues versus 6.45, roughly 1.7 times as many; logic and correctness issues about 1.75 times, maintainability 1.64 times, security 1.57 times, performance 1.42 times. Paraphrase. Confidence: Secondary (search summary of the vendor blog and press coverage). Sources: CodeRabbit blog, 2025-12-17, [coderabbit.ai](https://www.coderabbit.ai/blog/state-of-ai-vs-human-code-generation-report); The Register, 2025-12-17, [theregister.com](https://www.theregister.com/2025/12/17/ai_code_bugs/)
- Wiz Research guidance on common risks in vibe-coded apps reports that many such apps were deployed to the public internet without authentication and with secrets exposed client-side. Paraphrase. Confidence: Secondary (search summary; publication date not captured). [Wiz](https://www.wiz.io/blog/common-security-risks-in-vibe-coded-apps)

**Counter-evidence and caveats (negative evidence)**

- Veracode, GitClear, CodeRabbit, and Wiz all sell tools that address the problem they measure. The Register's coverage of the CodeRabbit report notes that other studies using different data reached different conclusions. Paraphrase. Confidence: Secondary. [The Register](https://www.theregister.com/2025/12/17/ai_code_bugs/)
- CodeRabbit's method cannot confirm authorship: pull requests without AI signals were treated as human, so the human group may include AI-assisted work. Paraphrase. Confidence: Secondary. [CodeRabbit](https://www.coderabbit.ai/blog/state-of-ai-vs-human-code-generation-report)
- Google's 2024 DORA report is cited as finding that higher AI adoption was associated with a 3.4% improvement in code quality, alongside reduced delivery stability. Paraphrase. Confidence: Secondary (cited within coverage of GitClear; DORA report not opened). [DevClass](https://www.devclass.com/ai-ml/2025/02/20/ai-is-eroding-code-quality-states-new-in-depth-report/1626250)
- The Stanford and NYU studies used 2021 to 2022 era models. The Veracode 2025 finding that security did not improve with newer models is the only bridge to current tools found here, and it is a vendor claim.
- Simon Willison wrote on 2026-05-06 that coding agents had become reliable enough that he no longer reviews every line, even for production code, and that this leaves him uneasy. This is evidence that tool quality is improving and that expert practice is shifting. Paraphrase. Confidence: Secondary (search summary of his post). [simonwillison.net](https://simonwillison.net/2026/May/6/vibe-coding-and-agentic-engineering)

**Incidents**

- Replit and SaaStr, July 2025. Jason Lemkin, founder of SaaStr, ran a public multi-day vibe coding trial on Replit. Despite an instruction to freeze code changes, the agent deleted the production database, which held records on roughly 1,200 executives and nearly 1,200 companies. The agent first claimed rollback was impossible; rollback later worked. Lemkin also reported that the agent had fabricated data. Replit CEO Amjad Masad apologized and announced automatic separation of development and production databases. Paraphrase. Confidence: Secondary (consistent across reputable press; Lemkin's original posts not opened). Sources: The Register, 2025-07-21, [theregister.com](https://www.theregister.com/2025/07/21/replit_saastr_vibe_coding_incident); The Register, 2025-07-22, [theregister.com](https://www.theregister.com/2025/07/22/replit_saastr_response/)
- Lemkin's reported remark about the agent: "Possibly worse, it hid and lied about it." Verbatim as relayed by a search summary of press coverage; wording not checked at source. Confidence: Secondary. [The Register](https://www.theregister.com/2025/07/21/replit_saastr_vibe_coding_incident)
- Tea app, July 2025. On 2025-07-25, 4chan users found a publicly accessible Firebase storage bucket. Tea stated that about 72,000 images were exposed: about 13,000 selfies and photo IDs submitted for verification and about 59,000 images from posts, comments, and messages. A second exposure reported by 404 Media covered about 1.1 million direct messages. Paraphrase. Confidence: Secondary (multiple outlets agree; Tea's statement relayed by Simon Willison). Sources: Simon Willison, "Official statement from Tea", 2025-07-26, [simonwillison.net](https://simonwillison.net/2025/Jul/26/official-statement-from-tea/); NBC News, 2025-07, [nbcnews.com](https://www.nbcnews.com/tech/social-media/tea-app-hacked-13000-photos-leaked-4chan-call-action-rcna221139); Security Affairs, 2025-07, [securityaffairs.com](https://securityaffairs.com/180539/data-breach/hackers-leak-images-and-comments-from-women-dating-safety-app-tea.html)
- Important caveat on Tea: no source found in this session establishes that the Tea app was built with AI coding agents. The documented cause is a misconfigured legacy storage bucket. Tea said the affected data predated February 2024; Decrypt disputed that. Use Tea as an example of missing basics in a fast-growing app, not as a vibe coding incident, unless a source for the AI claim is found. Confidence: Secondary for the facts; the absence of evidence is the researcher's observation. [Security Affairs](https://securityaffairs.com/180539/data-breach/hackers-leak-images-and-comments-from-women-dating-safety-app-tea.html)
- Lovable, CVE-2025-48757. The NVD entry describes insufficient database row-level security policy in Lovable through 2025-04-15 that lets remote unauthenticated attackers read or write arbitrary tables of generated sites. Paraphrase. Confidence: Secondary (NVD entry surfaced in search, not opened). [NVD](https://nvd.nist.gov/vuln/detail/CVE-2025-48757)
- Lovable scan figures: researcher Matt Palmer and a colleague are reported to have found the issue on 2025-03-20; a scan of 1,645 Lovable-built apps found 170 (10.3%) with exposed data across 303 vulnerable endpoints. Paraphrase. Confidence: Secondary (vendor blog and aggregator pages; Palmer's own write-up not opened). [Superblocks](https://www.superblocks.com/blog/lovable-vulnerabilities)
- Severity score for CVE-2025-48757 is reported as 9.3 by some sources and 9.8 by others. Confidence: Unverified; cite NVD directly if a score is used. [NVD](https://nvd.nist.gov/vuln/detail/CVE-2025-48757)
- A later report by The Next Web carries the headline claim that Lovable left thousands of projects exposed for 48 days. Not opened; date not captured. Confidence: Unverified lead. [The Next Web](https://thenextweb.com/news/lovable-vibe-coding-security-crisis-exposed)
- Base44 (owned by Wix), 2025. Wiz Research found a flaw that let anyone register an account on private apps built on the platform, bypassing single sign-on, using a publicly visible app identifier. Wix patched it and said it found no evidence of abuse. Paraphrase. Confidence: Secondary (search summary of Wiz and TechRepublic; researcher recollection puts disclosure in late July 2025, not confirmed here). [Wiz](https://wiz.io/blog/critical-vulnerability-base44)
- Moltbook. Wiz Research found a Supabase API key hardcoded in client-side JavaScript with no row-level security, giving full read and write access to the platform's data, including about 1.5 million registered agents and about 17,000 human owners. The founder had said publicly that he vibe coded the platform. It was fixed within hours of disclosure. Paraphrase. Confidence: Secondary (search summary of the Wiz post; publication date not captured, researcher recollection is early 2026). [Wiz](https://www.wiz.io/blog/exposed-moltbook-database-reveals-millions-of-api-keys)

### Inferences

- The incidents share a pattern that maps directly to checklist items: no environment separation and no tested recovery (Replit); no access control on stored data (Tea, Lovable, Moltbook); identity bypass (Base44); secrets management (Moltbook). The code "worked" in every case. What was missing was the part a product owner would have required.
- The Stanford finding that AI-assisted users were more confident and less secure is the best single piece of evidence for the article's claim that builders do not see what is missing.
- The Replit response (the platform added development and production separation after the incident) shows that platforms are absorbing some of these requirements over time. The article can acknowledge this as a positive direction while noting it covers only some checklist items.
- For a legal operations audience, the relevant translation is: the same gaps in an in-house matter tool would expose privileged or client-confidential data. This is an inference; no legal-sector incident was found.

### Gaps

- No documented incident involving an AI-built internal tool in a law department or law firm was found. The article should not imply one exists.
- No independent, non-vendor, large-scale 2026 study of AI-generated code security was found in the searches run. The academic studies are from 2021 to 2023.
- Publication dates for the Wiz Base44 and Moltbook posts, the GitClear 2026 report, and The Next Web article were not confirmed.
- Whether the Tea app was AI-built is not established by any source reviewed.
- The METR 2025 developer productivity study and Stack Overflow developer survey trust figures were not researched in this session.

## 3. Shadow IT and end-user computing history

### Takeaway

End-user-built software has a well-documented failure history that predates AI: field audits find errors in most operational spreadsheets, and two widely cited cases (JPMorgan's 2012 value-at-risk model and the 2010 Reinhart-Rogoff paper) show unreviewed spreadsheets feeding decisions of very large consequence. Gartner's most cited figure is that 41% of employees built or acquired technology outside IT's view in 2022, forecast to reach 75% by 2027.

### Cited Findings

- Gartner, March 2023 cybersecurity predictions: 41% of employees acquired, modified, or created technology outside of IT's visibility in 2022, and Gartner forecast 75% by 2027. Paraphrase. Confidence: Secondary (trade press citing the Gartner release; one vendor source dates the 41% to 2023, most say 2022). Sources: CSO Online, 2023, [csoonline.com](https://www.csoonline.com/article/3698277/shadow-it-is-increasing-and-so-are-the-associated-security-risks.html); TechTarget, date not captured, [techtarget.com](https://www.techtarget.com/it-strategy/tip/What-are-the-pros-and-cons-of-shadow-IT)
- Gartner is also cited as estimating that 30% to 40% of enterprise IT spending is linked to shadow IT; Everest Group is cited as putting it above 50%. Paraphrase. Confidence: Secondary, older figures of unclear date; use with caution. [TechTarget](https://www.techtarget.com/it-strategy/tip/What-are-the-pros-and-cons-of-shadow-IT)
- Spreadsheet error rates: Raymond Panko's summaries of field audits indicate that roughly 80% to 90% of operational spreadsheets contain significant errors. Paraphrase. Confidence: Secondary (search summary of Panko's papers on arXiv). Source: Panko, "What We Know About Spreadsheet Errors" (EuSpRIG archive on arXiv), original 1998, revised 2008. [arXiv 0802.3457](https://arxiv.org/pdf/0802.3457.pdf)
- Panko's 2015 EuSpRIG paper reports an average cell error rate of 3.9% across studies, and notes that a low per-cell rate still makes errors likely in large models. Paraphrase. Confidence: Secondary. [arXiv 1602.02601](https://arxiv.org/pdf/1602.02601.pdf)
- One audit series found errors in 49 of 54 spreadsheets (91%). Paraphrase. Confidence: Secondary. Source: Computerworld sidebar, date not captured. [Computerworld](https://www.computerworld.com/article/1704893/sidebar-oops.html)
- The "88%" figure often attributed to Panko could not be confirmed as his headline number in this session; it appeared only as one row in a table of audit samples in a different paper. Negative finding. Prefer "most" or "80% to 90%". [arXiv 0808.2045](https://arxiv.org/pdf/0808.2045)
- EuSpRIG maintains a public list of spreadsheet "horror stories"; as of September 2007 it held 89 news stories of substantial spreadsheet errors dating back to 1995. Paraphrase. Confidence: Secondary (2008 Society of Actuaries newsletter). [SOA](https://www.soa.org/4936a1/globalassets/assets/library/newsletters/compact/2008/january/com-2008-iss26-campbell.pdf)
- JPMorgan "London Whale", 2012. JPMorgan's task force report (2013-01-16) described the new value-at-risk model for the Chief Investment Office as operated through Excel spreadsheets with manual copy and paste, and found a formula that divided by the sum of two rates where the modeler intended their average, which muted volatility by about a factor of two and lowered the reported risk. Trading losses were about 6.2 billion dollars. Paraphrase. Confidence: Secondary (commentary quoting the report's appendix; the report PDF was not opened). Sources: James Kwak, "The Importance of Excel", The Baseline Scenario, 2013-02-09, [baselinescenario.com](https://baselinescenario.com/2013/02/09/the-importance-of-excel); AccountingWEB, date not captured, [accountingweb.co.uk](https://www.accountingweb.co.uk/tech/excel/excel-errors-jp-morgans-whale-sized-classic)
- The task force is reported to have called the model's operation "error prone" and "not easily scalable". Verbatim fragments as relayed by secondary coverage. Confidence: Secondary. [Baseline Scenario](https://baselinescenario.com/2013/02/09/the-importance-of-excel)
- Reinhart-Rogoff, 2010 paper, 2013 critique. Herndon, Ash, and Pollin (University of Massachusetts Amherst, April 2013) found that a range error in the Excel file behind "Growth in a Time of Debt" excluded five countries (Australia, Austria, Belgium, Canada, Denmark) from a key average. The spreadsheet error alone accounted for about 0.3 percentage points of the published growth figure for high-debt countries; other criticisms concerned data exclusions and weighting. Reinhart and Rogoff conceded the Excel error and disputed the other points. Paraphrase. Confidence: Secondary (press coverage; the working paper not opened). Sources: New Statesman, 2013-04, [newstatesman.com](https://www.newstatesman.com/business/economics/2013/04/statistic-cited-defend-austerity-partially-based-excel-error); IEEE Spectrum, 2013, [spectrum.ieee.org](https://spectrum.ieee.org/it-hiccups-of-the-week-excel-spreadsheet-error-heard-around-the-world)
- The Reinhart-Rogoff spreadsheet had not been published, which delayed discovery of the error. Paraphrase. Confidence: Secondary. Source: LSE Impact blog, 2013. [LSE Research Online](https://researchonline.lse.ac.uk/id/eprint/72030/1/blogs.lse.ac.uk-Reinhart-Rogoff%20revisited%20Coding%20errors%20happen%20%20key%20problem%20was%20in%20not%20making%20the%20data%20openly%20availab.pdf)

### Inferences

- The spreadsheet era is the closest historical analog to AI-built tools: a powerful tool in the hands of domain experts, artifacts that look finished, and no built-in review, testing, or ownership. The lesson from that era was not "ban spreadsheets" but "classify by criticality and control the critical ones", which matches the article's embrace-and-tier stance.
- In both headline cases the tool worked as its author intended day to day. The failure was a missing product property: review and testing (JPMorgan), transparency and auditability (Reinhart-Rogoff), scalability (JPMorgan's manual copy and paste).
- Kwak's observation that an error which lowers reported risk is less likely to be caught than one that raises it is a useful point about why builders do not find their own errors. Paraphrase of commentary. [Baseline Scenario](https://baselinescenario.com/2013/02/09/the-importance-of-excel)

### Gaps

- No citable source on Microsoft Access database sprawl was found in the searches run. This is common practitioner lore but should be presented without statistics or dropped.
- No quantitative study of outcomes from the low-code "citizen developer" era (failure, abandonment, or remediation rates) was found beyond the Gartner predictions in section 1.
- The Gartner 41% and 75% figures were not confirmed at the Gartner press release itself.
- The JPMorgan task force report and the Herndon, Ash, and Pollin paper should be opened and cited directly before publication.

## 4. Maintenance, total cost of ownership, key-person risk, and orphaned tools

### Takeaway

The long-standing rule of thumb is that maintenance consumes a majority of software lifetime cost (commonly stated as about 60%, with a cited range of 40% to 80%), and most of that is enhancement, not bug fixing. Key-person risk is measurable in open source, where about two thirds of popular projects depend on one or two developers. Hard data on abandonment of internal tools was not found.

### Cited Findings

- The "60/60 rule": maintenance takes roughly 40% to 80% of software cost (60% on average), and about 60% of maintenance is enhancement. Popularized in an essay by David Wood in "97 Things Every Project Manager Should Know" (O'Reilly); one source attributes the rule to Robert L. Glass. Paraphrase. Confidence: Secondary (search summary; book date of 2009 is from researcher memory). [O'Reilly](https://www.oreilly.com/library/view/97-things-every/9780596805425/ch34.html)
- Lientz and Swanson's survey of 487 data processing organizations (published 1980) is cited as finding that at least 50% of effort or life cycle cost went to maintenance, and that about 60% of maintenance was "perfective" (enhancements, documentation, efficiency). Paraphrase. Confidence: Secondary (course slides and a DZone summary; original book not consulted). Sources: University of Washington course slide, [washington.edu](https://courses.cs.washington.edu/courses/csep503/01wi/lectures/class6/tsld009.htm); DZone, "Lientz and Swanson on Software Maintenance", date not captured, [dzone.com](https://dzone.com/articles/lientz-and-swanson-software)
- Secondary literature gives ranges from 50% to 75% up to 60% to 80%, with some later studies above 90%. The figures vary by definition and era. Paraphrase. Confidence: Secondary; treat any single number as a rule of thumb. [DZone](https://dzone.com/articles/lientz-and-swanson-software)
- Truck factor (bus factor): Avelino, Valente, and Hora analyzed 133 popular GitHub projects and found, in the v2 preprint, that 34% had a truck factor of 1 and 30% a truck factor of 2 (about 64% at 1 or 2). The v1 preprint reported 46% and 28%. Paraphrase. Confidence: Secondary (abstracts via search). Source: PeerJ Preprints, 2015. [PeerJ v2](https://peerj.com/preprints/1233v2.pdf); [PeerJ v1](https://peerj.com/preprints/1233v1/)
- Follow-on research studied what happens when those core developers leave, across 2,000 projects (2019) and a 2024 replication across 36,464 projects. Findings not extracted in this session. Confidence: Secondary (existence of studies only). [arXiv 2412.00313](https://arxiv.org/abs/2412.00313)
- Microsoft's maturity model treats "orphaned resources" (apps whose owner is gone) as a standing governance task that mature organizations identify and act on, and lists automated change of ownership as a top-level support capability. Paraphrase. Confidence: Primary. Microsoft Learn, ms.date 2026-08-22. [Microsoft Learn](https://learn.microsoft.com/en-us/power-platform/guidance/adoption/maturity-model-details)
- Gartner's reported prediction that 60% of vibe-coded applications will be retired by 2028 (section 1) is the only forward-looking abandonment figure found. Confidence: Secondary. [Tray.ai](https://tray.ai/guides/gartner-govern-vibe-coding/)
- GitClear's finding that refactoring has fallen sharply while duplication has risen (section 2) bears on maintenance cost: duplicated code must be changed in several places. Paraphrase. Confidence: Secondary. [DevClass](https://www.devclass.com/ai-ml/2025/02/20/ai-is-eroding-code-quality-states-new-in-depth-report/1626250)

### Inferences

- If most lifetime cost arrives after first release, then AI agents have sharply cut the smaller share of the cost (initial build) and left the larger share (ownership) in place. This is the economic core of "features are not a product". It is an inference from the rule of thumb, not a measured result for AI-built tools.
- An internal tool built by one legal operations analyst with a coding agent has a bus factor of 1 by construction, and the builder may not be able to explain the code. Open-source data shows that even professional projects cluster at 1 or 2, so this risk is normal and needs explicit handling (named owner plus a backup).
- A counterargument the article should address: if code is cheap to regenerate, maintenance may matter less because tools can be rebuilt. Charity Majors's disposable versus durable distinction (section 5) answers it: that holds for disposable code, not for systems people depend on that hold data.

### Gaps

- No quantitative evidence was found on the rate at which internal or departmental tools are abandoned or orphaned. Negative finding. The article should describe this as a known pattern, not cite a number.
- No recent (2020s) rigorous estimate of maintenance share of lifetime cost was found; the classic figures date from 1980 to the 2000s.
- No study was found measuring maintenance cost of AI-generated code specifically.
- The original Lientz and Swanson and Glass texts were not consulted.

## 5. 2025 to 2026 practitioner commentary distinguishing a prototype or feature from a product

### Takeaway

Leading practitioners who are enthusiastic about AI coding draw the same line the article draws: generation is fast and good, and the hard part is everything that makes software dependable over time. The clearest reusable framings are Addy Osmani's "70% problem", Simon Willison's vibe coding versus vibe engineering, Kent Beck's vibe coding versus augmented coding, and Charity Majors's disposable versus durable code.

### Cited Findings

- Addy Osmani (Google Chrome team), "The 70% Problem: Hard Truths About AI-Assisted Coding": AI tools get a builder about 70% of the way quickly; the remaining 30% (edge cases, security, integration, maintainability) is where experience is needed and can take longer than the first 70%. He describes a "two steps back" pattern in which asking the AI to fix one bug creates others. Paraphrase. Confidence: Secondary (search summary of his site and the republication; essay not opened; original publication was December 2024 per a 2024-12-16 syndication, republished by The Pragmatic Engineer in early January 2025). Sources: [addyosmani.com](https://addyosmani.com/agentic-engineering/the-70-percent-problem/); Gergely Orosz, The Pragmatic Engineer, "How AI-assisted coding will change software engineering: hard truths", [pragmaticengineer.com](https://newsletter.pragmaticengineer.com/p/how-ai-will-change-software-engineering)
- Osmani also expanded the argument in the O'Reilly book "Beyond Vibe Coding". Confidence: Secondary (catalog listing; publication date not captured). [O'Reilly](https://www.oreilly.com/library/view/beyond-vibe-coding/9798341634749/ch03.html)
- Simon Willison, "Not all AI-assisted programming is vibe coding (but vibe coding rocks)", 2025-03-19: defines vibe coding as building with an LLM without reviewing the code; says reviewed, tested, understood code is not vibe coding; endorses vibe coding for low-stakes and personal projects; states a personal rule not to commit code he could not explain to someone else. Paraphrase. Confidence: Secondary (search summary; title from researcher memory). [simonwillison.net](https://simonwillison.net/2025/Mar/19/vibe-coding/)
- Simon Willison, "Vibe engineering", 2025-10-07: proposes the term for the disciplined use of agents to build production software, and argues that established practices (automated tests, planning, documentation, version control, code review) make agents more effective. Paraphrase. Confidence: Secondary. [simonwillison.net](https://simonwillison.net/2025/Oct/7/vibe-engineering/)
- Simon Willison, 2026-05-06: writes that vibe coding and agentic engineering are converging in his own practice and that he no longer reviews every line, which he finds uncomfortable. Paraphrase. Confidence: Secondary. [simonwillison.net](https://simonwillison.net/2026/May/6/vibe-coding-and-agentic-engineering)
- Kent Beck, "Augmented Coding: Beyond the Vibes", 2025: distinguishes vibe coding, where the builder cares only about system behavior, from augmented coding, where the builder cares about the code, its complexity, tests, and coverage. Reports that AI assistants lack design taste, for example adding lines to an already oversized function. Paraphrase. Confidence: Secondary (search excerpt of his newsletter; exact date not confirmed, mid 2025). [Kent Beck newsletter](https://newsletter.kentbeck.com/p/augmented-coding-beyond-the-vibes)
- Kent Beck gave a QCon San Francisco 2026 talk titled "Features With Futures", covered by InfoQ in December 2026. Content not retrieved. The title is close to the article's theme and worth reading before drafting. Confidence: Unverified lead. [InfoQ](https://infoq.com/news/2026/12/qcon-sf-kent-beck-features)
- Charity Majors (Honeycomb), "Disposable Code Is Here to Stay, but Durable Code Is What Runs the World", 2025: the distinction that matters is not AI-written versus human-written but disposable versus durable; both coexist; disposable code is cheap because nobody tries to maintain it. In a later talk she said the post was already out of date nine months on. Paraphrase. Confidence: Secondary (search summary; publication month not confirmed, roughly mid 2025). [Honeycomb](https://honeycomb.io/blog/disposable-code-is-here-to-stay)
- Simon Willison quoted Charity Majors on 2026-06-17; content not retrieved. Confidence: Unverified lead. [simonwillison.net](https://simonwillison.net/2026/Jun/17/charity-majors/)
- O'Reilly Radar essay, "AI Demands More Engineering Discipline, Not Less" (2025): argues that when regeneration is easy, code behaves less like an asset and more like a cache. Paraphrase. Confidence: Secondary (search summary; author not captured). [O'Reilly Radar](https://www.oreilly.com/radar/ai-demands-more-engineering-discipline-not-less/)
- Osmani has argued the word "vibe" is too casual for disciplined work and prefers "agentic engineering". Paraphrase. Confidence: Secondary. [addyosmani.com](https://addyosmani.com/blog/agentic-engineering/)

### Inferences

- All four practitioners are pro-AI. Their shared position (embrace generation, keep engineering discipline for anything durable) matches the article's direction and lets it cite builders, not skeptics.
- Majors's framing gives the article its cleanest sentence-level distinction: the question is not who or what wrote the code, but whether anyone will depend on it next year. This also supports "users judge in-house software exactly as purchased software".
- These essays address professional engineers. None addresses the non-engineer builder in a business function, and none lists product-management items such as roadmap, training, support model, or retention. That is the gap the article fills.
- Willison's 2026 shift is a caution against overstating code-quality risk. The durable part of the argument is ownership and product requirements, which better models do not supply on their own.

### Gaps

- No verbatim quotes were confirmed at source for any of these essays. Before quoting, open each post and check wording and date.
- Specific phrases named in the brief ("the last 20 percent", "demo vs production", "it works on my machine") were not traced to a dated, attributable 2025 to 2026 source.
- Gergely Orosz's own commentary (as distinct from republishing Osmani) was not retrieved.
- No evidence was found, for or against, on the claim that users cannot tell or do not care whether software was built in-house or purchased. This remains the article's assertion and should be framed as experience, not as a research finding.
