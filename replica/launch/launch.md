# Launch notes: dotter (replica-launch summary)

Store copy lives in `listing.json` (linted with replica-launch/listing.py).
No fake proof anywhere: no invented testimonials, user counts, ratings or
"trusted by" rows — the stats the app shows are read from its own database.

## Landing angle (from replica/fixes.md)

Headline: **"Hear everything. Upload anything. No ads, ever."**
Support line: stream, discover and publish in one open-source app you can run
yourself.

## Pricing

- Core listening + publishing: no paywall, no subscription gate in this MVP.
- No advertising tier exists — deliberately (see recon "out of scope").
- If an operator later wants sustainability revenue, the honest options are
  voluntary support/donations or paid hosting of instances — added only with
  the operator's own accounts, never by dark patterns. Not built in the MVP.

## Listing checks

Run: `python3 .claude/skills/replica-launch/listing.py replica/launch/listing.json`
Expected at ship: 0 errors (warnings only if a field makes a claim the linter
flags — check the deploy preflight transcript).
