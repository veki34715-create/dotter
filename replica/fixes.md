# Fixes & positioning angle (replica-entrepreneur step, brief-driven)

Method honesty: no review dataset was collected for this build (no scraping,
no invented quotes, counts or ratings — per the skill's rules). The angle
below comes from the user's own brief, which names the gaps directly:
"no ads", "100% open source", "combined" (streaming + uploads + premium
listening in one place), "better than anything else" (read as: fix the known
annoyances, don't just copy).

## The gaps we fix, concretely

1. **Ads interrupt listening.** Fix: zero advertising anywhere — no audio ads,
   no sponsored rows, no sponsored search results, no promotional popups.
   There is no ad code path in the app at all.
2. **Listening and creating live in different products.** Fix: one app —
   stream/discover, like, playlist, *and* upload/publish your own tracks from
   the same sidebar. An upload appears in home/new releases immediately.
3. **Closed and rented.** Fix: 100% MIT-licensed code, zero dependencies,
   zero third-party services or trackers; anyone can run their own instance
   with `python3 server.py`. Demo audio is generated in-code (see
   `scripts/generate_demo_audio.py`), so the repo ships nothing it does not
   have the right to.
4. **Paywalled basics.** Fix: core loop (play, search, like, playlists,
   upload, charts) has no account wall and no subscription gate in this MVP.
5. **Premium-listening polish is locked to one ecosystem.** Fix: lossless
   originals stay lossless (uploads stored and served as-is), album pages,
   lyrics view and a proper queue are built into the open web app.

## Positioning angle

> **"Every sound. No ads. Fully open."**
> dotter is the music platform you can read, run and remix: stream and
> discover tracks, publish your own in the same place, keep your library in
> playlists — with no ads, no tracking and no account needed just to listen.

## Fix plan status

Tracked as features in `replica/features.csv` (the three `original=no` trust
rows) and built in the app; see `replica/build-log.md` for what shipped.
