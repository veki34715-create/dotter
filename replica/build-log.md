# Build log: dotter

One line per screen (replica-build). Screenshots for replica-diff were not
captured in this session (no browser/screenshot tooling available to the
agent), so the visual half of replica-diff was skipped and only the feature
parity tool was run — see `replica/deploy.md`.

| ID | date | status | notes |
| --- | --- | --- | --- |
| S01 Home/discover | 2026-12-21 | done | hero, genre chips, quick picks, trending cards, new releases, fresh list, community uploads, playlist cards |
| S02 Charts | 2026-12-21 | done | ranked by plays; liked-most called out |
| S03 Search | 2026-12-21 | done | tracks/artists/playlists grouped; no-results empty state with upload CTA |
| S04 Track page | 2026-12-21 | done | stats, like/repost/radio/playlist/download, lyrics block, comments with position chips, similar tracks |
| S05 Album page | 2026-12-21 | done | ordered tracklist, play album |
| S06 Artist page | 2026-12-21 | done | followers, follow toggle, top tracks, releases |
| S07 Playlist page | 2026-12-21 | done | play/shuffle, remove tracks, empty state; create/add flows via modal |
| S08 Library | 2026-12-21 | done | Liked / Playlists / Recently played tabs with empty states |
| S09 Upload | 2026-12-21 | done | dropzone + picker, preview player, metadata form, client+server validation, publishes instantly |
| S10 Player/queue/lyrics | 2026-12-21 | done | transport, seek/volume (range+keyboard), shuffle, repeat modes, queue drawer, lyrics panel, Space toggles, Range-streamed audio |

Must-haves done: 14 of 14 (parity.py: 92.2/100 overall; the misses are
post-MVP `could` rows — accounts, mobile/offline, spatial encoding, ML
recommendations — listed honestly in features.csv, not faked in the UI).

Harder than expected: getting browser audio seeking right needed HTTP Range
support (206) in a stdlib-only server; upload handling needed a size cap and
extension allow-list validated on the server, not just the client.

## UI overhaul (2026-12-21, second pass)

User feedback: the first UI read as a generic landing page, not a streaming
app. Rebuilt the frontend to streaming-app patterns (still clean-room and
still dotter's own brand/palette): black shell with two sidebar panels
(nav + Your Library with artwork thumbnails), translucent topbar with
back/forward and pill search, time-based greeting with wide recent cards,
horizontal shelves with scroll arrows (Made For You mixes, trending, new
releases, playlists), "Top result + Songs" search layout, genre browse
tiles, big gradient entity headers for artist/album/playlist/track,
full-height queue rail, full-screen lyrics with line highlighting and a
white-accent player bar. Cover art is now generated abstract SVG per item
(no letter tiles, no external images). Verified with a jsdom DOM run
(injected fetch): home/search/charts/library/track/artist rendering,
play -> queue -> player, lyrics and queue drawer all pass with zero JS
errors. Tokens updated to the black/charcoal system (contrast: 13 pairs,
0 AA failures).

## UI overhaul v3 (2026-12-21, user-directed exact replication)

User rejected the v2 dark shell and directed an exact replication of the
leading music service's interface. Frontend rebuilt light: grey sidebar
(dotter badge, sidebar search, Listen Now / Browse / Radio, Library
sections Recently Added / Artists / Albums / Songs / Liked Songs,
Playlists), editorial hero cards on Listen Now, artwork-thumbnail song
rows, circular artist cards, plain artwork-left album/playlist/song
headers with red Play + grey Shuffle pills, banner artist header,
two-column Top Songs, white mini-player with red progress hairline,
light queue rail and full-screen lyrics. Accent changed to accessible
music-app red #D70015 (see brand.md amendment); name/logo/copy/content
remain dotter's own. jsdom DOM test: editorial cards, shelves, play ->
queue, lyrics, track/artist/album pages, Browse, Radio stations and
Library tabs (incl. sidebar highlighting) all render/interact, zero JS
errors.

## Cleaner pass (2026-12-21, v4)

Feedback: v3 still looked machine-generated and elements overlapped at
preview widths. Fixes: (1) cover art is now one calm tonal system — a
single-hue gradient, one soft ring, small-caps title text — replacing the
multi-hue generative patterns; (2) genre tiles are flat solid colour (no
rotated peek-art), and tiles now live only on Browse, not Listen Now or
search; track headers use Play/Shuffle pills plus quiet icon buttons
instead of four competing pills; the fake "verified" badge is gone;
empty Fresh Uploads block removed from home. (3) Overlap fixes:
`overflow-x:clip` on the page, sidebar height excludes the player band,
the mobile sidebar is a floating panel that ends above the player
(z-index below it), entity artwork is `min(268px,52vw)` with aspect-ratio
and stacks under 860px, editorial cards are width-relative, the player
drops only its volume slider at <=1000px (queue/lyrics stay reachable,
smaller transport at <=560px), row actions are always visible on touch.
jsdom re-test: home, play/queue, track header, Browse — zero JS errors.
