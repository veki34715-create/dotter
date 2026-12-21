# Brand: dotter

Working name taken from this repo. One-line idea: **a dot** (one simple home
for sound) plus the maker suffix — short, spellable after hearing it once,
and it says "yours to run" instead of borrowing anyone else's name.

## Name candidates considered

dotter (chosen), wavehaven, openear, loopcommons, sonarpile, frequence,
playcommons, uploadly-no (rejected: "-ly" twin pattern), soniccommons,
ampersand-audio, lofi-libre, hearhere, openstage, wavely (rejected: close to
existing audio brands), ephemera, commonsound, playfree (rejected: reads as a
price claim), stagecraft, auralcommons, notewell.

Shortlist rationale: dotter is the only candidate already attached to the
project/repo, is two syllables, and carries no pun on any existing service.

## Checks (screening only — none of these has been run yet)

| check | where | dotter status |
| --- | --- | --- |
| US trademark | tmsearch.uspto.gov, classes 9 and 42 | **to run** |
| EU trademark | euipo eSearch / TMview | **to run** |
| Canada | ised-isde.canada.ca | **to run** |
| global | WIPO Global Brand Database | **to run** |
| domain | registrar search for dotter.\* | **to run** |
| App Store / Play | exact-name search | **to run** |
| handles | GitHub, X, Instagram | **to run** (GitHub org path is the repo owner's) |
| web | "dotter + music" search | **to run** |

These are screening checks, not legal clearance. A trademark lawyer should do
a proper search before money is spent on the name.

## Palette

Violet primary (`#8F7BFF`) with a cyan secondary (`#3FD9C0`) on near-black
violet-tinted surfaces — a different hue family from the green, orange and
pink/red families associated with the services in the recon. Values live in
`replica/design/tokens.json` and are verified with contrast.py (0 AA failures
at ship time; see `replica/build-log.md`). The originals' brand colours are
listed in `brand.json` so the sweep catches any survivor.

## Logo brief

- Idea: a single dot sitting on three rising equaliser bars — one home for
  sound, made by hand. Symbol + wordmark `dotter` (wordmark all lowercase).
- Must work at 16px (favicon) and as a 1024px app icon.
- Deliverables: SVG mark, 1024x1024 icon (no transparency), favicon set,
  1200x630 social image.
- Must not resemble any existing service's mark: no arcs-in-circle, no cloud,
  no fruit, no sound-wave-in-speech-bubble. Put the other marks next to the
  drafts and check.
- Shipping MVP mark: inline SVG in the app (bars + dot), drawn fresh here.

## Voice

Direct, warm, unimpressed by hype. "Plain, not blunt. Confident, not
salesy. Open-source-proud, not preachy."

Do / don't:
- Do: "No ads. No tracking. Just press play." — Don't: "The ultimate music revolution!!!"
- Do: "Your upload is live." — Don't: "Track successfully uploaded to the cloud platform."
- Do: "Nothing here yet — like a song and it lands here." — Don't: "Your liked songs library is currently empty."
- Do: "Run your own dotter." — Don't: "Enterprise-grade scalable deployment solution."
- Do: "Made by people, kept open." — Don't: claim rankings, counts or awards we cannot show.

Rewritten common strings (fresh words, none borrowed): hero "Hear everything. Upload anything. No ads, ever."; empty liked "Nothing liked yet. Tap the heart on any track."; upload button "Publish track"; errors "That file type does not work here — try MP3, WAV, OGG, M4A or FLAC."; player hint "Space plays and pauses."

## Sweep

`python3 .claude/skills/replica-brand/sweep.py . --config replica/brand.json`
must exit 0 before any launch. Planning files under `replica/` are where the
originals' names legitimately belong (recon), so the sweep skips that folder
by design; everything shipped (app code, README, listing) must be clean.

## Amendment: palette direction changed by user (2026-12-21)

The user directed twice that the UI should replicate a specific leading
music service's interface exactly, superseding the v1/v2 violet palette.
dotter's accent is now the accessible music-app red `#D70015` (with
`#FA243C` reserved for large fills such as progress/equaliser bars), on the
white/grey/black system in `replica/design/tokens.json`. The name, logo
mark, copy and content remain dotter's own; the other services' colours
(and all three names/domains in shipped code) remain on the sweep list.
