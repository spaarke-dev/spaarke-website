# Launch gates

What has to be true before the first invitation goes out (task 090). The build is done; these are Ralph's.

## Before merging to main

1. **UAT on the preview** of the investor raise PR, using a test campaign and test members at addresses you own: the steps in `verification.md`, "Still to do at UAT".
2. **Preview settings** on the PR's environment: `INVESTOR_ALERT_TO`, `INVESTOR_FROM_EMAIL`, and the Foundry settings (already shared with the article assistant). Set `INVESTOR_CHAT_ENABLED=true` on the preview only, for the chat test.
3. **The sender.** Confirm SendGrid accepts `INVESTOR_FROM_EMAIL`. If it does not, invitations go from the site sender with Reply-To set to your address, and the investor report says so.

## Before the first invitation

4. **The material.** Overview and raise memo written in the admin area at minimum; bio, Q&A and deck text for the chat; the deck and video uploaded with `scripts/investor-upload.mjs`.
5. **Counsel.** The disclaimer written and reviewed, with the raise memo and the share invitation text. Counsel may want to read the privacy section too.
6. **The privacy section.** Draft PR 260 (`feat/investor-privacy`) merged together with the investor raise PR. It describes the investor pages and the assistant, so it must not go live before them, nor after.
7. **The chat in production.** Turn on `INVESTOR_CHAT_ENABLED` in production only after PR 260 is merged and the eval passes on the real material.
8. **A real test.** Send yourself an invitation from the production campaign, open it on a phone, book a call, answer the fit question, and check the alerts and the next morning's investor report.

## After launch

9. **The connector.** After the first few weeks, look at `investor.connector` entries and the `mcp.tool_call` events with `route=mcp-investor`, and decide whether to keep offering it.
10. **Telemetry.** Search a day of Application Insights for a test key and confirm it only appears as `[key]`.
