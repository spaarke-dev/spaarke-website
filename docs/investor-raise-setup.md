# Investor raise: setup

Azure pieces for the investor page (`projects/investor-raise/`). Everything here was created on 2026-12-05 (task 002). Nothing about the round, the investors or the material goes in this repository, which is public.

## What exists

| Piece | Where | Purpose |
|---|---|---|
| Container `private-investor` | Storage account `stspaarkewebsite`, public access off | The deck (`<campaign>/deck.pdf`) and the video (`<campaign>/video.mp4`), served by short-lived read links |
| Secret `investor-session-secret` | Key Vault `sprk-demo-kv` | Signs the investor session cookie |
| `INVESTOR_SESSION_SECRET` | SWA app settings, `swa-spaarke-website` | The same value, for the site |
| `INVESTOR_FROM_EMAIL` | SWA app settings | Sender and reply-to of the share invitation (Ralph's spaarke.com address) |
| `INVESTOR_ALERT_TO` | SWA app settings | Where the immediate investor alerts go (Ralph's spaarke.com address) |

The tables (`MaStages`, `MaInvestorMaterial`, `MaInvestorChat`, `MaInvestorAlerts`, `MaAccessRequests`) are created by the code on first use, as the other market access tables are.

Optional settings, off or at their defaults until set:

| Setting | Default | Purpose |
|---|---|---|
| `INVESTOR_CHAT_ENABLED` | on | The assistant on the investor page is on by default (owner decision, 2026-12-08; the privacy section is live). Set `false` to switch it off. It answers only when the assistant's model settings are present. |
| `INVESTOR_MEET_WINDOW_DAYS` | 60 | How far ahead a signed-in investor can book a call (1 to 90). `/meet` keeps `MEET_WINDOW_DAYS`. |
| `MCP_TOOL_CALLS_PER_KEY_HOUR`, `MCP_TOOL_CALLS_PER_KEY_DAY` | 200, 1000 | Limits on one personal connector address. |

## Alerts and the investor report

The five events that need a reply (a booked call, a fit answer of Yes or Possibly, a more-information request, a share, "not right now") email `INVESTOR_ALERT_TO` at once, at most once per investor, event and hour. The daily report job also mails an investor report, with names, to the same address; the shared daily report to `CONTACT_EMAIL_TO` carries counts only. On Mondays the investor report lists the week's chat questions the assistant handed to Ralph. The job also deletes chat transcripts 12 months after their campaign closes.

## Commands, for a rebuild

```bash
az storage container create --name private-investor --account-name stspaarkewebsite \
  --auth-mode key --public-access off

SECRET=$(python -c "import secrets;print(secrets.token_urlsafe(32))")
az keyvault secret set --vault-name sprk-demo-kv --name investor-session-secret --value "$SECRET"
az staticwebapp appsettings set --name swa-spaarke-website -g rg-spaarke-website \
  --setting-names "INVESTOR_SESSION_SECRET=$SECRET" \
  "INVESTOR_FROM_EMAIL=<sender>" "INVESTOR_ALERT_TO=<recipient>"
unset SECRET
```

## Rotating the session secret

Setting a new value signs everyone out: each investor's next visit shows the email-and-code form, or they open their invitation link again. Nothing else changes. Set the same new value in Key Vault and in the SWA settings.

## The sender

SendGrid sends the site's other mail from `contactus@spaarke.com` (`SENDGRID_FROM_EMAIL`). The share invitation uses `INVESTOR_FROM_EMAIL`. If SendGrid refuses that address (the spaarke.com domain not authenticated for it), the send falls back to `SENDGRID_FROM_EMAIL` with Reply-To set to `INVESTOR_FROM_EMAIL`, and the investor report says so.

## Exporting the welcome video

- H.264 video, AAC audio, MP4.
- 1080p at most; a talking-head video needs no more than about 4 to 5 Mbit/s.
- Move the index to the front so it plays before it has loaded: in HandBrake tick "Web Optimized"; with ffmpeg add `-movflags +faststart`.

Upload with `node scripts/investor-upload.mjs <campaign> video <file>` (task 013).

## The deck

The page shows the deck as slides, with a larger view, full screen and the PDF download (task 055). Both come from the deck session's export folder, which stays out of git:

- `slides-1-14/`: one PNG per slide, 1920 x 1080, named `01-cover.png` and so on, plus `slides.json` with a `version` (a date, such as `2026-12-08`) and, per slide, its `file` and `alt` (the slide's headline, read by screen readers).
- The PDF of the same slides.

Upload both, with `STORAGE_ACCOUNT_CONNECTION` set in the shell:

```
node scripts/investor-upload.mjs <campaign> slides <folder>/slides-1-14
node scripts/investor-upload.mjs <campaign> deck <folder>/spaarke-investor-deck-1-14.pdf
```

The slides command converts the PNGs to WebP, uploads them under a new version, and switches the page to it last, so a half-finished upload never shows. The page picks up a new version within five minutes. Give each re-export a new `version`; older versions stay in the container and can be deleted by hand.
