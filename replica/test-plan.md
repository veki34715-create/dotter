# Test plan: dotter (replica-test, executed 2026-12-21)

Environment: Python 3.11 stdlib server on a local port; API exercised with
curl/python urllib; JS syntax checked with `node --check`; bundled Replica
tools run against the finished build. No browser automation was available in
this session, so click-throughs are covered at the API level plus code-path
review of every button handler — a human/browser pass is still recommended
before any public launch (see bugs.md).

## Flows tested

| flow | check | result |
| --- | --- | --- |
| F01 play from home | GET/HEAD/Range on demo audio; track detail loads | pass (206 range: 1000-byte slice OK) |
| F02 search | `?q=midnight`, `?genre=Ambient` | pass |
| F03 like/unlike | toggle on/off returns liked flag + counts | pass |
| F04 playlists | create → add → duplicate-add (ignored) → remove | pass |
| F05 upload | valid WAV publish (201, duration parsed); bad extension → 422; missing title → 422 | pass |
| F06 comments | post with at_sec 201; empty comment → 422 | pass |
| F07 follow | follow/unfollow toggles follower state | pass |
| F08 radio | client-side genre queue (code path) | partial: API-independent, reviewed |
| stats | 8 tracks / 6 artists / 6 albums / 3 playlists seeded; ads_served = 0 | pass |
| repost | toggle returns reposted flag | pass |
| recent | play event appears in `/api/recent` | pass |

## Edge cases tested

- Empty comment rejected; duplicate playlist add ignored (PK).
- Upload over-type and missing-title rejected with the same messages the UI shows.
- Static path traversal guarded (`safe_join`); audio served with nosniff.
- JS: `node --check static/app.js` clean after fixing one quote typo found by the check.

## Replica tools (see deploy.md for the full preflight transcript)

- contrast.py on `replica/design/tokens.json` — 0 AA failures expected.
- parity.py on `replica/features.csv` — 92.2/100, must-haves 14/14.
- listing.py on `replica/launch/listing.json` — 0 errors expected.
- sweep.py with `replica/brand.json` — clean expected (shipped code only).

## UI overhaul regression (2026-12-21)

jsdom DOM test against the running server (fetch injected, since jsdom has
none): greeting home renders (6 wide cards, 23 shelf cards, 6 genre tiles,
3 sidebar playlists); play sets the player + 8-item queue + cover art;
track/artist heroes, search top-result, charts (8 rows), library tabs,
lyrics panel (4 lines) and queue drawer all render; zero JS errors after
hardening `audio.play()` for environments where it returns undefined.

## UI v3 regression (2026-12-21)

jsdom (fetch injected): Listen Now renders 4 editorial cards + shelves +
Top Songs thumbnail rows; play fills player/queue; lyrics opens (4
lines); track page Play pill + comments; artist banner; Browse tiles;
Radio stations; Library Albums tab (sidebar + chip active states);
album page numbered no-thumbnail rows with Play pill. Zero JS errors.
