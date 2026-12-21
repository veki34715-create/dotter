# Architecture: dotter (a clean-room rebuild of combined streaming/creator features)

## Stack

The Replica default (Next.js + Postgres on a managed host + Stripe) assumes a
commercial, hosted product. The brief here overrides it: **100% open source,
self-hostable, no ads, no proprietary services**. One boring, dependency-free
stack serves that better and anyone can audit and run it:

| layer | choice | why |
| --- | --- | --- |
| web | Python 3.11 stdlib `http.server`, vanilla HTML/CSS/JS | zero dependencies to install or audit; runs anywhere Python does |
| database | SQLite (stdlib `sqlite3`), WAL mode | one file, no server, trivially backup-able; schema in `replica/schema.sql` |
| auth | none in MVP — single-instance local profile | accounts are post-MVP (see backend.md roadmap); keeps the demo deletable and private by default |
| payments | none in MVP | no ads and no paywall is the brief; payouts need the user's own accounts later |
| email/jobs | none in MVP | no notifications to send; play counts update synchronously |
| files | local disk (`uploads/`, git-ignored) + committed demo audio (`static/demo/`) | user owns their files; swap for object storage later behind the same API |
| hosting | `python3 server.py` anywhere (laptop, $5 VPS, Fly/Render) | one command; `PORT` env var for hosts |

## Schema

Tables: 9 (`users` is a single local profile row; see schema.sql).
Access rules: data-layer checks — this MVP is one trusted instance, so there
is one local profile and no cross-user reads to protect. Multi-user auth must
add per-user authorisation checks on every query before any public hosting
(`replica/backend.md`).

```sql
-- see replica/schema.sql (tracks, artists, albums, playlists,
-- playlist_items, likes, comments, play_events, profile)
```

## API

| method path | does | who | input | output | flow |
| --- | --- | --- | --- | --- | --- |
| GET `/` , `/static/*` | app shell + assets | anyone | — | html/css/js/audio | all |
| GET `/api/tracks?q=&genre=` | list/search tracks | anyone | query params | track[] | F01, F02 |
| GET `/api/tracks/:id` | one track + comments | anyone | id | track, comments[] | F06 |
| POST `/api/tracks/:id/play` | record a play | anyone | — | updated counts | F01 |
| POST `/api/tracks/:id/like` | toggle like | local profile | — | liked, counts | F03 |
| POST `/api/tracks/:id/repost` | toggle repost | local profile | — | counts | F07 |
| POST `/api/tracks/:id/comments` | add comment | local profile | {body, at_sec?} | comment | F06 |
| POST `/api/tracks` | upload + publish a track | anyone on instance | JSON {title, artist, genre, description, tags, audioData(b64), filename} | created track | F05 |
| GET `/api/playlists` | list playlists | local profile | — | playlist[] | F04 |
| POST `/api/playlists` | create playlist | local profile | {name, description?} | playlist | F04 |
| POST `/api/playlists/:id/items` | add track to playlist | local profile | {track_id} | items[] | F04 |
| DELETE `/api/playlists/:id/items/:trackId` | remove track | local profile | — | items[] | F04 |
| GET `/api/artists` | list artists + follower counts | anyone | — | artist[] | F07 |
| POST `/api/artists/:id/follow` | toggle follow | local profile | — | follower counts | F07 |
| GET `/api/stats` | totals for the header/hero | anyone | — | counts | S01 |
| GET `/api/albums` | list albums with track counts | anyone | — | album[] | S05 |
| GET `/api/artists/:id` | one artist | anyone | id | artist | S06 |
| GET `/api/recent` | recently played track ids | local profile | — | track_ids[] | S08 |
| DELETE `/api/playlists/:id/items/:trackId` | remove track from playlist | local profile | ids | track_ids[] | F04 |
| HEAD / Range GET on audio files | metadata + partial-content streaming for seeking | anyone | Range header | 200/206 file bytes | S10 |

Webhooks in/out: none. Jobs: none.

## The parts that bite

- file size limits: uploads capped at 25 MB decoded (validated server-side);
  extension allow-list (mp3/wav/ogg/m4a/flac), sanitised filenames, served
  from `/uploads/` with `nosniff`.
- races: play/like counts are single `UPDATE ... SET x = x + 1` statements;
  SQLite WAL + a write lock serialise writers. No read-modify-write in Python.
- search: `LIKE` on title/artist/tags is fine at MVP scale; FTS5 is the
  documented upgrade path.
- offline: web-only responsive MVP; mobile apps are a `could` in features.csv.
- privacy by design: no analytics, no trackers, no third-party requests at
  all — the page loads zero external resources.

## Build order

1. Vertical slice: server + SQLite + player playing a seeded track (S01/S10, F01).
2. Must-haves: search, charts, likes, playlists, upload/publish, artist pages, comments, stats.
3. Should-haves: albums, queue drawer, lyrics, genre radio, repost, recent, download, genre browse.
4. Fixes from the brief (entrepreneur step): no ads/trackers anywhere, open-source self-host story front and centre.
