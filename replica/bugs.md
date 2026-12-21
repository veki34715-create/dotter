# Bugs: dotter

## Open S1/S2 bugs

None known at ship time. The flows in `replica/test-plan.md` were executed
against the running server on 2026-12-21 and passed.

## Fixed during the build

- JS syntax error (mismatched quote in the hero stats markup) — caught by
  `node --check`, fixed before launch.
- SQLite connections leaked per request (`with conn` does not close) —
  switched to `contextlib.closing(connect())` and restarted clean.
- Audio seeking stalled without Range support — added `206` partial content
  and a `HEAD` handler.

## Known limitations (not bugs — documented scope, see features.csv)

- No accounts: one local profile per instance. Likes/playlists/uploads are
  instance-wide until the auth roadmap lands.
- No mobile apps/offline mode; the web app is responsive instead.
- Radio is genre-based, not ML-personalised. No spatial-audio encoding.
- Upload durations for non-WAV files show after the browser loads metadata
  (server cannot parse every codec with the stdlib alone).
- Screenshot/visual diff not captured in this session (no browser tooling);
  recommend a human click-through at desktop + 390px before public hosting.
