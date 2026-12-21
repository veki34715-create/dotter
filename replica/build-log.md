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
