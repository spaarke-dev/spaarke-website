# Lessons

From building the investor raise, 2026-12-05.

- **Route files export handlers and config only.** A helper or type exported from `route.ts` breaks the Next build. Shared pieces go in `src/lib/`, which also lets the checks import them without a request scope.
- **Checks that call a route need what the route needs.** Route handlers that call `headers()` fail outside a request; the opt-out route was checked in the browser instead. The MCP routes take a plain `Request`, so the MCP client can drive them offline.
- **Reuse the stage logic everywhere.** The investor's rail and Ralph's pipeline both run `stageProgress`, so they cannot disagree. The pipeline only decides "first stage not done".
- **A promise in a policy needs code behind it.** Writing "deleting your contact record deletes them too" showed that a contact delete did not touch the chat transcripts. Both delete and merge handle them now.
- **The shared inbox is not Ralph's inbox.** The daily report has never named an investor, and alerts go to Ralph's own address. The investor part of the morning report became its own email rather than a section that would leak names to the team inbox.
- **Application Insights 3.x has no telemetry processors.** Redaction is an OpenTelemetry span processor passed through `setAzureMonitorOptions`. Keys also travel in outgoing Table Storage URLs (a lookup by row key), not only in incoming page URLs.
- **Show the buttons that apply.** Offering every markable stage gave five buttons a row; showing the intro call, an open request and the next closing stage keeps it to one to three.
- **Codes need unique prefixes in checks.** Two check blocks with the same code prefix collided on the second run; pick a letter per block.
- **The Functions package has a 100 MB limit.** Twenty new routes took the SWA Functions zip past it, and the deploy failed with only "Failed to deploy the Azure Functions". The build step now deletes the server source maps (about half of `.next/server`) along with the SWC binaries and the build cache.
- **Azure drops page headers.** On SWA, route headers in `staticwebapp.config.json` and headers set by middleware do not reach Next pages; `next.config` `headers()` broke the deploy. Put robots and referrer rules in page metadata, and set headers in route handlers.
