import type { Metadata } from "next";
import { PageHeader, Shell, Slab } from "@/components/primitives";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description:
    "Spaarke privacy policy — how we collect, process, and protect data across our website and our Microsoft-native SaaS platform.",
};

export default function Privacy() {
  return (
    <Slab tone="dark">
      <Shell>
        <PageHeader
          eyebrow="Legal"
          title="Privacy Policy"
          lede="How we collect, use, and protect data — both on this website and across the Spaarke platform."
        />

        <div className="text-fg-mid mt-12 max-w-2xl space-y-6 text-base leading-relaxed">
          <p className="text-fg-low text-sm">Last updated: 2026-12-09</p>

          <p>
            This policy covers two related but distinct contexts: (1) the
            information we collect when you visit{" "}
            <strong className="text-fg font-medium">spaarke.com</strong> or
            interact with our forms, and (2) how we handle your{" "}
            <strong className="text-fg font-medium">customer data</strong> when
            you use the Spaarke platform as a paying customer or early-access
            partner. Our{" "}
            <a href="/terms" className="text-cta-blue-light underline">
              Terms of Service
            </a>{" "}
            also apply to platform use.
          </p>

          {/* ============================================================ */}
          {/*  Part 1 — The website                                         */}
          {/* ============================================================ */}

          <h2 className="text-fg font-display text-2xl font-medium tracking-tight">
            Part 1 — This website
          </h2>

          <h3 className="text-fg font-display text-lg font-medium">
            What we don&rsquo;t do
          </h3>
          <p>
            We do not run advertising trackers on this site, build cross-site
            behavioral profiles, or sell visitor data. We set no analytics or
            advertising cookies, which is why the site has no cookie banner. The
            only cookies are the ones described under{" "}
            <a href="#cookies" className="text-cta-blue-light underline">
              Cookies
            </a>
            , which the site needs to work.
          </p>

          <h3 className="text-fg font-display text-lg font-medium">
            What we do use
          </h3>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="border-line border-b">
                  <th className="text-fg py-2 pr-4 text-left font-medium">
                    Tool
                  </th>
                  <th className="text-fg py-2 pr-4 text-left font-medium">
                    What it sees
                  </th>
                  <th className="text-fg py-2 pr-4 text-left font-medium">
                    Cookies?
                  </th>
                  <th className="text-fg py-2 text-left font-medium">Policy</th>
                </tr>
              </thead>
              <tbody className="text-fg-mid">
                <tr className="border-line border-b">
                  <td className="py-2 pr-4">Plausible Analytics</td>
                  <td className="py-2 pr-4">
                    Pageviews, referrer, country, device, browser
                  </td>
                  <td className="py-2 pr-4">No</td>
                  <td className="py-2">
                    <a
                      href="https://plausible.io/data-policy"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-cta-blue-light underline"
                    >
                      Link
                    </a>
                  </td>
                </tr>
                <tr className="border-line border-b">
                  <td className="py-2 pr-4">Microsoft Clarity</td>
                  <td className="py-2 pr-4">
                    Heatmaps and anonymous page recordings (form fields masked)
                  </td>
                  <td className="py-2 pr-4">No</td>
                  <td className="py-2">
                    <a
                      href="https://learn.microsoft.com/en-us/clarity/setup-and-installation/cookie-consent"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-cta-blue-light underline"
                    >
                      Link
                    </a>
                  </td>
                </tr>
                <tr className="border-line border-b">
                  <td className="py-2 pr-4">Azure Application Insights</td>
                  <td className="py-2 pr-4">
                    Server-side error and performance telemetry
                  </td>
                  <td className="py-2 pr-4">No</td>
                  <td className="py-2">
                    <a
                      href="https://learn.microsoft.com/en-us/azure/azure-monitor/app/data-retention-privacy"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-cta-blue-light underline"
                    >
                      Link
                    </a>
                  </td>
                </tr>
                <tr className="border-line border-b">
                  <td className="py-2 pr-4">Google reCAPTCHA</td>
                  <td className="py-2 pr-4">
                    Risk score for bot detection on form submissions
                  </td>
                  <td className="py-2 pr-4">Yes</td>
                  <td className="py-2">
                    <a
                      href="https://policies.google.com/privacy"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-cta-blue-light underline"
                    >
                      Link
                    </a>
                  </td>
                </tr>
                <tr className="border-line border-b">
                  <td className="py-2 pr-4">Twilio</td>
                  <td className="py-2 pr-4">
                    Your phone number and message, only if you text our booking
                    number
                  </td>
                  <td className="py-2 pr-4">No</td>
                  <td className="py-2">
                    <a
                      href="https://www.twilio.com/en-us/legal/privacy"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-cta-blue-light underline"
                    >
                      Link
                    </a>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <h3 className="text-fg font-display text-lg font-medium">
            Plausible Analytics
          </h3>
          <p>
            Plausible is a privacy-first analytics tool that records pageviews
            without setting cookies and without storing personal data. It tells
            us which pages get traffic, where visitors arrive from, and rough
            geographic and device categories. Plausible is GDPR, CCPA, and
            ePrivacy compliant by design.
          </p>

          <h3 className="text-fg font-display text-lg font-medium">
            Microsoft Clarity
          </h3>
          <p>
            Clarity shows us how visitors use each page, through heatmaps and
            anonymous recordings of single page views, so we can see where
            visitors get stuck or confused. We run it with cookies turned off,
            so it does not connect one page view to the next or recognize a
            returning visitor. Text typed into form fields is automatically
            masked before recording, so we never see the names, emails, or
            messages people type. Clarity data is not used for advertising.
          </p>

          <h3
            id="cookies"
            className="text-fg font-display scroll-mt-32 text-lg font-medium"
          >
            Cookies
          </h3>
          <p>The site sets these cookies, all needed for it to work:</p>
          <ul className="list-disc space-y-2 pl-6">
            <li>
              <strong className="text-fg font-medium">_GRECAPTCHA</strong>, set
              by Google reCAPTCHA on pages with a form, to tell people from
              automated abuse. It lasts up to six months.
            </li>
            <li>
              <strong className="text-fg font-medium">ARRAffinity</strong> and{" "}
              <strong className="text-fg font-medium">
                ARRAffinitySameSite
              </strong>
              , set by Microsoft Azure, which hosts the site, to send your
              requests to the same server. They expire when you close your
              browser.
            </li>
            <li>
              <strong className="text-fg font-medium">inv_s</strong>,{" "}
              <strong className="text-fg font-medium">inv_c</strong> and{" "}
              <strong className="text-fg font-medium">inv_d</strong>, set only
              on the private investor pages described below.{" "}
              <strong className="text-fg font-medium">inv_s</strong> keeps you
              signed in for up to 90 days;{" "}
              <strong className="text-fg font-medium">inv_c</strong> holds a
              sign-in that is waiting for your name, for up to two hours; and{" "}
              <strong className="text-fg font-medium">inv_d</strong> is a random
              device identifier, kept for up to a year, that helps us notice
              when one personal link is passed around.
            </li>
          </ul>

          <h3 className="text-fg font-display text-lg font-medium">
            First-party attribution storage
          </h3>
          <p>
            When you first arrive at the site, your browser stores a small JSON
            snapshot under the localStorage key{" "}
            <code className="bg-surface text-fg rounded px-1 py-0.5 text-xs">
              spk_attribution_v1
            </code>
            . It contains your entry referrer (e.g., &ldquo;google.com&rdquo;),
            the first page you landed on, the timestamp of your first visit, and
            any UTM parameters from the URL. It contains no personal information
            and no device identifiers. It expires after 90 days and is used only
            to attribute your own form submissions to their original referrer
            when you submit a form on this site. You can clear it any time using
            your browser&rsquo;s &ldquo;Clear site data&rdquo; tool.
          </p>

          <h3 className="text-fg font-display text-lg font-medium">
            Forms on this site
          </h3>
          <p>
            The forms on this site are the contact form, the evaluation access
            request, the product tour sign-up, the Design Partner Program
            application, and the investor overview download, which asks only
            for your email address and emails you a link to the file. When you
            submit one, we store what you entered (for
            example your name, work email, organization, role, and message) with
            the attribution snapshot above and a one-way hash of your IP
            address, which we use to limit repeated submissions. The data is
            stored in Azure Table Storage in our tenant, and a copy is emailed
            to our team through SendGrid so that someone can reply. An
            evaluation access request is also passed to the Spaarke platform to
            set up the evaluation you asked for.
          </p>

          <h3 className="text-fg font-display text-lg font-medium">
            Meeting bookings
          </h3>
          <p>
            The booking page at /meet adds your meeting directly to a Spaarke
            team member&rsquo;s calendar in our Microsoft 365 tenant and sends
            you a calendar invitation with a Microsoft Teams link. What you
            enter (your name, work email, organization, role, and what you
            would like to cover) appears in the invitation. As with the forms
            above, we also store your entries with the meeting time, your time
            zone, the attribution snapshot, and a one-way hash of your IP
            address in Azure Table Storage, and email a copy to our team
            through SendGrid. The invitation includes a private link that lets
            you reschedule or cancel the meeting.
          </p>
          <p>
            We also email you a confirmation and reminders the day before and
            an hour before the meeting, through SendGrid. If you invite
            colleagues, we store their email addresses with the booking, add
            them to the calendar invitation, and send them the reminders. We
            use their addresses only for that meeting.
          </p>
          <p>
            At times the page may show a Microsoft Bookings page from our
            Microsoft 365 tenant instead. Bookings keeps what you enter there
            with the appointment in Microsoft 365; we do not copy it to Azure
            Table Storage or send it through SendGrid.
          </p>

          <h3
            id="text-messages"
            className="text-fg font-display scroll-mt-32 text-lg font-medium"
          >
            Text messages
          </h3>
          <p>
            If you text MEET to our booking number (see{" "}
            <a href="/sms" className="text-cta-blue-light underline">
              Text MEET to book a meeting
            </a>
            ), our messaging provider, Twilio, receives your phone number and
            your message and passes them to us so that we can reply with a link
            to book a meeting. We send one reply to each text you send, and we
            do not text you otherwise. We do not store your phone number in
            readable form: we keep a one-way, keyed code derived from it, which
            we use to honor STOP requests, to limit repeated replies, and to
            connect a meeting you book through the link to your text. We do not
            keep the text of your messages. Twilio keeps its own records of the
            messages it carries, under the{" "}
            <a
              href="https://www.twilio.com/en-us/legal/privacy"
              target="_blank"
              rel="noopener noreferrer"
              className="text-cta-blue-light underline"
            >
              Twilio Privacy Notice
            </a>
            . We do not use your phone number for marketing. Reply STOP at any
            time to stop receiving replies.
          </p>

          <h3 className="text-fg font-display text-lg font-medium">
            LinkedIn lead forms
          </h3>
          <p>
            When you submit a lead form in a Spaarke ad on LinkedIn, LinkedIn
            shares with us the information shown on that form: your name, email
            address, job title, and company from your LinkedIn profile, and your
            answers to any questions on the form. LinkedIn&rsquo;s own handling
            of your data is governed by the{" "}
            <a
              href="https://www.linkedin.com/legal/privacy-policy"
              target="_blank"
              rel="noopener noreferrer"
              className="text-cta-blue-light underline"
            >
              LinkedIn Privacy Policy
            </a>
            . We use what we receive in the same way as a form on this site.
          </p>

          <h3 className="text-fg font-display text-lg font-medium">
            How we use form data
          </h3>
          <p>
            We use form data to respond to your request: to reply to you, to set
            up an evaluation you asked for, or to consider your application to
            the Design Partner Program. We do so because you asked us to, and on
            the basis of our legitimate interest in responding to business
            inquiries. We do not sell form data, share it for cross-context
            behavioral advertising, or share it with third parties for their own
            marketing. All the above categories exclude text messaging
            originator opt-in data and consent; this information won&rsquo;t
            be shared with any third parties.
          </p>
          <p>
            A form submission does not add you to marketing email on its own.
            Some forms, including our LinkedIn lead forms, offer an optional box
            to receive occasional updates from Spaarke. If you tick it, we will
            send you email about Spaarke&rsquo;s products, events, and
            publications. Every such email includes a link to unsubscribe, and
            you can also opt out by writing to{" "}
            <a
              href="mailto:privacy@spaarke.com"
              className="text-cta-blue-light underline"
            >
              privacy@spaarke.com
            </a>
            .
          </p>

          <h3 className="text-fg font-display text-lg font-medium">
            How long we keep form data, and how we protect it
          </h3>
          <p>
            We keep form data for as long as we need it to respond to you and to
            manage any relationship that follows, and we delete it when you ask
            us to. Form data travels over HTTPS and is encrypted at rest in
            Azure Storage, and access to it is limited to the Spaarke team
            members who respond to requests.
          </p>

          <h3
            id="contact-records"
            className="text-fg font-display scroll-mt-32 text-lg font-medium"
          >
            Contact and activity records
          </h3>
          <p>
            To keep track of our business relationships, we keep a record for
            each person we deal with: who you are, what we have discussed, and
            what we have agreed to follow up on. The record holds your name,
            work email, organization, and, where you gave them to us or they
            appear on your public profile, your title, LinkedIn profile, and
            phone number. A list of dated entries sits alongside it, each with a
            short summary.
          </p>
          <p>The entries come from these sources:</p>
          <ul className="list-disc space-y-2 pl-6">
            <li>
              The forms and meeting bookings on this site, and LinkedIn lead
              forms, as described above.
            </li>
            <li>
              Email between you and the Spaarke team mailboxes we connect to the
              record. For each message we keep the subject, the sender and
              recipients, the time, and a link to the message in our own
              mailbox. We never copy the body of an email or its attachments.
              Mail to a shared team inbox from someone we have no record of
              waits for a team member to accept it before a record is created.
            </li>
            <li>
              Meetings, whether booked through this site or held in person, for
              example at an event.
            </li>
            <li>
              Links in emails we send you. Some of our emails carry a personal
              link to a private brief or to an &ldquo;Ask your AI&rdquo; button.
              When you open one, we note that it was opened and when. Mail
              security systems often open every link in an email as it arrives,
              so we leave those automated visits out.
            </li>
            <li>
              Notes our team adds, such as the context of a conversation or a
              follow-up to do.
            </li>
          </ul>
          <p>
            The records are stored in Azure Table Storage in our tenant, in a
            United States region, and only Spaarke team members with
            administrative access can see them. We use them to manage our
            relationship with you. We do not sell them, use them for
            advertising, or use them to make automated decisions about you.
          </p>
          <p>
            We keep a contact record until you ask us to delete it, or until we
            no longer need it. We keep the dated entries for no more than three
            years.
          </p>
          <p>
            To have your record deleted, email{" "}
            <a
              href="mailto:privacy@spaarke.com"
              className="text-cta-blue-light underline"
            >
              privacy@spaarke.com
            </a>
            . We delete the record, every entry on it, its place in any
            outreach list, and any follow-ups. We keep only a one-way hash of
            your email address, which cannot be turned back into the address.
            It exists only to stop a later email or list from adding you back.
          </p>

          <h3 className="text-fg font-display text-lg font-medium">
            Azure Application Insights
          </h3>
          <p>
            Application Insights collects server-side telemetry: HTTP request
            timing, exceptions, and aggregate logs we use to keep the site
            running. It does not set client cookies and does not capture form
            content. We use it for engineering operations, not behavioral
            profiling.
          </p>

          <h3 className="text-fg font-display text-lg font-medium">
            AI crawler logging
          </h3>
          <p>
            When AI crawlers (e.g., GPTBot, ClaudeBot, PerplexityBot,
            Google-Extended) visit the site, we log the bot name and the path it
            requested via Application Insights. This tells us how the site is
            being indexed for AI citations. No personal data is captured — just
            the bot identifier and the public path it visited.
          </p>

          <h3 className="text-fg font-display text-lg font-medium">
            Article assistant
          </h3>
          <p>
            Some articles offer an AI assistant that answers questions about the
            article and the rest of our published library. It is available
            without signing in and we do not ask who you are in order to use it.
          </p>
          <p>
            What you type is sent to Anthropic&rsquo;s Claude models running in
            Microsoft Foundry on Azure infrastructure in a United States data
            region, inside our own tenant. Your questions are not used to train
            foundation models.
          </p>
          <p>
            We keep the questions asked, the article they were asked about, and
            whether the answer came from our own articles or from the
            model&rsquo;s general knowledge. We do this to find out which
            subjects our writing does not yet cover, so we know what to write
            next. Question text is retained for 90 days, after which we keep
            only aggregated counts. We do not link questions to your name or
            email, and we do not use them to build a profile of you or to target
            advertising.
          </p>
          <p>
            Please do not type confidential information, client details, or
            anything covered by privilege into the assistant. It is a way to
            explore published articles, not a secure channel, and its answers
            are general information rather than legal advice.
          </p>

          <h3
            id="investor-pages"
            className="text-fg font-display scroll-mt-32 text-lg font-medium"
          >
            Investor pages
          </h3>
          <p>
            We invite some people to consider an investment in Spaarke. Each
            invited investor gets a personal link to a private page with our
            investor material. The page is not public, and search engines are
            asked not to index it.
          </p>
          <p>
            The page is linked to your contact record, described above. When
            you use it, we add entries to that record: that you visited (at
            most once a day), whether you watched the video, read the overview
            or opened the deck, the answers you choose on the page, such as
            whether the round fits you, and any meeting you book. If you add the
            personal connector address to your own AI assistant, we note once a
            day that it was used; what you ask your own assistant stays with
            that assistant. Ralph Schroeder, our founder, and Spaarke team
            members with administrative access can see these entries. We use
            them to follow up with you and to learn which material is useful,
            not for advertising.
          </p>
          <p>
            If you share the page with a colleague, we keep the name and email
            you give us so we can send them their own invitation, and we note
            that it came from you. Every invitation carries a link to stop
            further email from us.
          </p>
          <p>
            If an invitation reached you through an inbox your firm shares, the
            page asks for your name and work email so we can send you your own
            link. If you ask for access on the investor sign-in page, we ask
            for your name and email, and you may add your firm and a note. We
            keep either request, and whether we approved it, for 90 days. If
            we approve it, you get a contact record like any other invitee.
          </p>
          <p>
            When you ask the sign-in page to email you a link, we send a
            message to the address you give. If it has no access, we keep only
            a scrambled form of the address (a hash) for two days, so we do not
            email it more than once a day.
          </p>
          <p>
            People from the same firm share one workspace. Each of you sees
            who else from the firm has access, by name or initials, and
            anything a colleague chooses to share with you there. Nothing you
            do on your own, such as your fit answers or your working scenario,
            is shown to your colleagues.
          </p>
          <p>
            <strong className="text-fg font-medium">Fit questions.</strong> If
            you answer the fit questions (how close Spaarke is to your thesis,
            the stage and range you usually invest in, your comfort with the
            model, your timing, what you would want from the relationship, and
            any comments), we save each answer as you give it, with the score
            and fit they produce, on your contact record. Ralph and Spaarke
            team members with administrative access can see them. The score is
            a guide for both sides: it never opens or closes anything on your
            page. The investment range is for context only and is not an offer
            of securities.
          </p>
          <p>
            <strong className="text-fg font-medium">Scenario Lab.</strong> The
            assumptions you set in the Scenario Lab are saved to our storage as
            you change them, so your scenario is there on any device. Only you
            see your working scenario: it is not shown to your colleagues, to
            Ralph, or in our administrative tools. If you choose{" "}
            <em>Share with colleagues</em>, we save a fixed copy, with its
            results, your name and the time, which everyone in your workspace
            can open. Downloads of your assumptions stay in your browser.
          </p>
          <p>
            <strong className="text-fg font-medium">
              Protecting your link.
            </strong>{" "}
            So that a personal link is used only by the person it was made
            for, each browser that opens it gets the{" "}
            <strong className="text-fg font-medium">inv_d</strong> cookie. We
            store a scrambled form (a hash) of that identifier, with the
            country Azure reports for the visit, against a scrambled form of
            your link&rsquo;s key, never the key itself. We delete these
            entries after seven days without use. If one link is used on more
            than three devices, or from two countries, within a week, Ralph is
            alerted and may send you a new link, which ends the old one. The
            code that opens your page on your phone works once and for ten
            minutes, and we store only a scrambled form of it, deleted within
            a day.
          </p>
          <p>
            <strong className="text-fg font-medium">Diligence.</strong> When
            Spaarke opens diligence for your firm, we record who opened it,
            when and why, and we note each time someone opens the diligence
            materials, so we know they were received.
          </p>
          <p>
            These entries are kept like the rest of your contact record: no
            more than three years, or until you ask us to delete them.
          </p>

          <h3
            id="investor-assistant"
            className="text-fg font-display scroll-mt-32 text-lg font-medium"
          >
            Investor assistant
          </h3>
          <p>
            The investor page offers an AI assistant that answers questions
            from our investor material. It differs from the article assistant
            above in one important way: it is linked to you, and the page says
            so above the box where you type.
          </p>
          <p>
            What you type is sent to Anthropic&rsquo;s Claude models running in
            Microsoft Foundry on Azure infrastructure in a United States data
            region, inside our own tenant. Your questions are not used to train
            foundation models.
          </p>
          <p>
            With each question, the assistant is told which part of your page
            you are on, such as the deck slide or the Scenario Lab view, so it
            can point you to the right place. It is never sent the assumptions
            or results of your scenario.
          </p>
          <p>
            We keep each question you ask and the answer you were given, with
            the sources it cited and whether the assistant passed the question
            to Ralph, on your contact record. Ralph and Spaarke team members
            with administrative access can see them. We use them to answer what
            the assistant could not, and to improve the material. They are
            stored in Azure Table Storage in our tenant, in a United States
            region, apart from the article assistant&rsquo;s records.
          </p>
          <p>
            We delete the questions and answers 12 months after the funding
            round they belong to closes. To have them deleted sooner, email{" "}
            <a
              href="mailto:privacy@spaarke.com"
              className="text-cta-blue underline"
            >
              privacy@spaarke.com
            </a>
            . Deleting your contact record deletes them too.
          </p>
          <p>
            The assistant answers from our own material. Its answers are not
            investment, legal, or tax advice, and questions about valuation,
            returns, terms, or whether the investment suits you go to Ralph.
          </p>

          {/* ============================================================ */}
          {/*  Part 2 — The Spaarke platform                                */}
          {/* ============================================================ */}

          <h2 className="text-fg font-display text-2xl font-medium tracking-tight">
            Part 2 — The Spaarke platform
          </h2>

          <h3 className="text-fg font-display text-lg font-medium">
            Customer data lives in your tenant
          </h3>
          <p>
            Spaarke is a Microsoft ISV solution. Customer Data — your matters,
            documents, communications, and operational records — is stored
            inside{" "}
            <strong className="text-fg font-medium">
              your own Microsoft 365 tenant
            </strong>
            , primarily in Microsoft Dataverse and SharePoint Embedded.
            Microsoft is the data processor for that tenant under your existing
            agreements with Microsoft (the Microsoft Online Services Terms,
            Product Terms, and Data Protection Addendum). Spaarke acts at the
            application layer above your tenant, accessing your data only as
            needed to provide the Service.
          </p>

          <h3 className="text-fg font-display text-lg font-medium">
            What this means in practice
          </h3>
          <ul className="list-disc space-y-2 pl-6">
            <li>
              Your data is not pooled with other customers&rsquo; data — it
              stays in your tenant boundary.
            </li>
            <li>
              You can revoke Spaarke&rsquo;s access at any time through your
              tenant&rsquo;s admin controls; doing so terminates our processing
              of your data.
            </li>
            <li>
              Microsoft&rsquo;s region commitments, encryption defaults, and
              compliance certifications (ISO 27001, SOC 2, HIPAA, FedRAMP where
              applicable) apply to the underlying storage.
            </li>
            <li>
              Spaarke does not sell customer data, does not use it for
              advertising, and does not use it to train foundation AI models.
            </li>
          </ul>

          <h3 className="text-fg font-display text-lg font-medium">
            AI features
          </h3>
          <p>
            Spaarke&rsquo;s AI features (Foundry IQ, Microsoft Agent Framework
            agents, and approved enterprise model integrations, surfaced through
            Microsoft Power Platform and Microsoft 365) are grounded in your
            Customer Data via retrieval rather than training. Prompts and
            grounding content sent to underlying model providers are processed
            under enterprise data protection terms — including the Azure OpenAI
            Service data handling commitments and Microsoft Copilot enterprise
            data protection — that prohibit training on customer inputs and
            limit retention to what is needed to return a response. Where your
            plan supports it, you may select the model and constrain processing
            to a region or tenant-bound endpoint.
          </p>

          <h3 className="text-fg font-display text-lg font-medium">
            Personal data and lawful basis
          </h3>
          <p>
            When you use the platform, we may process personal data of your
            employees and end users — names, work email addresses, role
            information, and the activity records the platform generates. We
            process that data on the lawful bases of (a) performance of our
            agreement with you, and (b) legitimate interest in operating and
            securing the Service. Where your customers or matter participants
            are themselves data subjects under GDPR or CCPA, you act as the
            controller and we as a processor. Customers subject to GDPR-class
            regimes can request our standard Data Processing Addendum at{" "}
            <a
              href="mailto:privacy@spaarke.com"
              className="text-cta-blue-light underline"
            >
              privacy@spaarke.com
            </a>
            .
          </p>

          <h3 className="text-fg font-display text-lg font-medium">
            Subprocessors
          </h3>
          <p>
            We use a small number of subprocessors to operate the Service, all
            of which are contracted under data protection terms at least as
            protective as our commitments to you. The current list includes
            Microsoft (Azure, Microsoft 365, Entra ID), SendGrid (transactional
            email), and Google reCAPTCHA (form bot detection). We will provide
            advance notice of material changes to our subprocessor list to
            customers under a Data Processing Addendum.
          </p>

          <h3 className="text-fg font-display text-lg font-medium">
            Retention
          </h3>
          <p>
            Customer Data persists for as long as you use the Service. After
            termination, your data remains in your Microsoft tenant under your
            control; we deactivate Spaarke-managed access on request.
            Operational telemetry (logs, metrics) generated by Spaarke is
            retained for up to 90 days, and longer where required for security,
            audit, or legal purposes.
          </p>

          <h3 className="text-fg font-display text-lg font-medium">
            International transfers
          </h3>
          <p>
            For website telemetry and form storage, data is processed in
            Microsoft Azure regions in the United States. For platform customer
            data, the storage region is governed by your Microsoft tenant
            settings. Where data is transferred from the European Economic Area,
            the United Kingdom, or Switzerland to a country without an adequacy
            decision, transfers are made under Standard Contractual Clauses or
            equivalent transfer mechanisms.
          </p>

          {/* ============================================================ */}
          {/*  Your rights / contact                                        */}
          {/* ============================================================ */}

          <h2 className="text-fg font-display text-2xl font-medium tracking-tight">
            Your rights
          </h2>
          <p>
            Depending on where you live, you may have the right to access,
            correct, delete, port, or object to processing of personal data we
            hold about you, and the right not to be subject to solely automated
            decisions with significant effects. To exercise any of these rights,
            or to ask any privacy question:
          </p>
          <ul className="list-disc space-y-2 pl-6">
            <li>
              Clear &ldquo;Cookies and other site data&rdquo; in your browser to
              remove the{" "}
              <code className="bg-surface text-fg rounded px-1 py-0.5 text-xs">
                spk_attribution_v1
              </code>{" "}
              snapshot and the cookies listed above.
            </li>
            <li>
              Use a tracking-protection extension or browser-level setting —
              both Plausible and Clarity respect standard opt-outs.
            </li>
            <li>
              Email{" "}
              <a
                href="mailto:privacy@spaarke.com"
                className="text-cta-blue-light underline"
              >
                privacy@spaarke.com
              </a>{" "}
              for data deletion requests (see{" "}
              <a href="#contact-records" className="text-cta-blue-light underline">
                Contact and activity records
              </a>
              ), DPA requests, or any privacy questions, or use our{" "}
              <a href="/contact" className="text-cta-blue-light underline">
                contact form
              </a>
              .
            </li>
          </ul>
          <p>
            We will not treat you differently for exercising any of these
            rights.
          </p>

          <h2 className="text-fg font-display text-2xl font-medium tracking-tight">
            Children
          </h2>
          <p>
            This website and the Spaarke platform are for business use and are
            not directed to children under 16. We do not knowingly collect
            personal data from them.
          </p>

          <h2 className="text-fg font-display text-2xl font-medium tracking-tight">
            Changes to this policy
          </h2>
          <p>
            We may update this policy as the Service evolves. Material changes
            will be announced via the website and, where you have an account, by
            email or in-product notice. The &ldquo;Last updated&rdquo; date at
            the top of the page reflects the latest revision.
          </p>
        </div>
      </Shell>
    </Slab>
  );
}
