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

The tables (`MaStages`, `MaInvestorMaterial`, `MaInvestorChat`) are created by the code on first use, as the other market access tables are.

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

SendGrid sends the site's other mail from `contactus@spaarke.com` (`SENDGRID_FROM_EMAIL`). The share invitation uses `INVESTOR_FROM_EMAIL`. If SendGrid refuses that address (the spaarke.com domain not authenticated for it), the send falls back to `SENDGRID_FROM_EMAIL` with Reply-To set to `INVESTOR_FROM_EMAIL`, and the morning report says so.

## Exporting the welcome video

- H.264 video, AAC audio, MP4.
- 1080p at most; a talking-head video needs no more than about 4 to 5 Mbit/s.
- Move the index to the front so it plays before it has loaded: in HandBrake tick "Web Optimized"; with ffmpeg add `-movflags +faststart`.

Upload with `node scripts/investor-upload.mjs <campaign> video <file>` (task 013).
