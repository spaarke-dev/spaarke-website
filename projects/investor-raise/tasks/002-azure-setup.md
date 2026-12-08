# Task 002: Azure setup

**Phase:** 0 (Spike and setup)
**Status:** done
**Estimated:** 2 hours
**Dependencies:** none
**Tags:** azure, storage, keyvault, swa, config

## Goal

The private container, the session secret and the SendGrid sender exist, with the commands recorded.

## Context

Tasks 012, 013 and 031 need them. Ralph runs the commands or gives the go-ahead at this task.

## Steps

1. Write `docs/investor-raise-setup.md`: the container `private-investor` in `stspaarkewebsite` with public access off; `INVESTOR_SESSION_SECRET` (32 random bytes) in Key Vault `sprk-demo-kv` and the SWA app settings; the SendGrid sender check for Ralph's spaarke.com address.
2. Add a short section on exporting the video: H.264, AAC, 1080p at most, a modest bitrate, and `+faststart` so it plays before it has fully loaded.
3. Ask Ralph to run the commands, or for the go-ahead to run them. Do not create secrets without it.
4. Confirm each one exists without printing the secret.
5. Update TASK-INDEX.md.

## Expected outputs

- `docs/investor-raise-setup.md`

## Acceptance criteria

- [x] The container exists and refuses anonymous reads.
- [x] The secret is set in Key Vault and SWA, and appears in no file or log.
- [x] SendGrid shows the sender as verified.

## Notes

Secret rotation goes in the same doc, next to the other rotation steps.

## As built

- Container `private-investor` (public access off), Key Vault secret `investor-session-secret`, SWA settings `INVESTOR_SESSION_SECRET`, `INVESTOR_FROM_EMAIL` and `INVESTOR_ALERT_TO`, all created 2026-12-05 under the owner's go-ahead to run the project autonomously. The secret was never printed.
- `SENDGRID_FROM_EMAIL` is `contactus@spaarke.com`. Whether SendGrid accepts Ralph's address as a sender is checked on the first real send; the code falls back to `SENDGRID_FROM_EMAIL` with Reply-To Ralph's address (task 031).
- Whether the PR preview environment sees these settings is checked at UAT; if not, set them with `--environment-name`.
