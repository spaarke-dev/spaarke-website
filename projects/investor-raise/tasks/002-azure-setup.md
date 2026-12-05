# Task 002: Azure setup

**Phase:** 0 (Spike and setup)
**Status:** not-started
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

- [ ] The container exists and refuses anonymous reads.
- [ ] The secret is set in Key Vault and SWA, and appears in no file or log.
- [ ] SendGrid shows the sender as verified.

## Notes

Secret rotation goes in the same doc, next to the other rotation steps.
