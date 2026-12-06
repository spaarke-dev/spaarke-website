# Lessons learned

Text MEET went from brief (2026-11-13) to live (2026-12-03) in three weeks.
Most of that time was outside approvals, not build. These are the points
worth carrying into the next project that touches texting, a regulated
provider, or an outside review.

## Approvals set the calendar

- **Ship dark, then switch on.** The route answered 404 until `SMS_MODE` was
  set, so the code merged and deployed on 2026-11-22 while the verification,
  the paid account, and counsel were still open. Go-live was a settings
  change and a phone test, not a deploy.
- **Check the provider's market before designing.** Azure Communication
  Services no longer sells SMS numbers to new customers, which the spec
  found on day one by checking current docs rather than assuming.
- **A trial account cannot finish verification.** Twilio's toll-free
  verification needs a paid account; upgrading first would have saved a
  round of waiting.
- **Verification reviewers read the public pages.** The first submission
  was rejected (30513) because the opt-in was unclear. What passed: an
  explicit consent statement, a picture of the opt-in, the /sms page as the
  terms URL, and the Customer Care category instead of Marketing.

## One source for every promise

- **All program wording lives in `messages.ts`.** The /sms page, the
  consent statement, the opt-in image, and the replies read from one file,
  and the check script holds them to the verification's sample messages.
  That made the counsel review and the resubmission quick.
- **The terms limit the product.** The owner later asked for booking and
  cancellation texts. The promise of one reply per text, the stored-number
  rule, counsel's approval, and the verification all stood in the way, and
  the owner decided the emails were enough. A new kind of message is a
  compliance change before it is a code change.

## Provider details that cost time

- **Advanced Opt-Out is one-way.** Only Twilio support can turn it off;
  decide before switching it on.
- **Signatures use the auth token and the exact URL.** Twilio signs with
  the account auth token, never an API key, and over the URL it was given,
  so `SMS_WEBHOOK_URL` must match the Console character for character.
- **The Twilio Console works only in the owner's own Chrome.** Sign-in
  fails in the built-in browser pane.

## Site and tooling

- **Two merges close together cancel a deploy.** The production workflow's
  concurrency group cancels the earlier run; rerun it with `gh run rerun`.
- **Pass `--offset` to App Insights queries,** or anything older than an
  hour looks missing. Keep queries simple and format JSON output, since
  renamed columns in a complex query returned `BadArgumentError`.
- **Fetching fonts at build time failed builds.** The site now bundles its
  fonts instead of fetching them from Google.

## Privacy by default held up

The site never stored a readable number: a keyed hash for the sender, a
signed link for the conversation. The go-live search of the tables, the
logs, and the team email found no phone digits, and nothing in the build
needed the number.
