# Backend: dotter (MVP status)

## What exists now

- `server.py` — stdlib-only HTTP server (ThreadingHTTPServer), SQLite in WAL
  mode, schema in `replica/schema.sql` applied on first run, catalogue seeded
  from `static/demo/manifest.json`.
- API (see `replica/architecture.md`): tracks list/search/detail, play/like/
  repost counters (atomic `UPDATE ... SET x=x+1`), comments, uploads
  (base64 JSON, 25 MB decoded cap, extension allow-list, sanitised stored
  filenames, `nosniff` headers, path-traversal-safe static serving), playlists
  CRUD-lite, artist follow toggles, recent plays, stats.
- Audio streaming with `Range`/`206` support + `HEAD`, so seeking and
  buffering behave in browsers.
- No secrets, no `.env` needed for the MVP: `PORT` and `DOTTER_DB` env vars
  only. `.env*` files are not used by the app.

## Security checklist

- [x] secrets only in env vars — none required in MVP; nothing in client code
- [x] input validated on the server on every route (title/artist/file presence, comment length, playlist/track ids, upload size/type)
- [x] uploads: size + type limits, served with `X-Content-Type-Options: nosniff` from a separate path
- [x] no user data in URLs beyond integer ids; parameterized SQL throughout
- [x] zero third-party requests/trackers in the page (verified by grep: no external URLs in shipped frontend)
- [ ] authorisation per user — **not applicable yet**: single local profile, no accounts (see roadmap)
- [ ] rate limits — post-MVP, needed before public hosting of uploads
- [ ] dependencies audited — zero dependencies by design
- [ ] privacy policy listing processors — no processors/embeddings in MVP; write one before any hosted public launch

## Roadmap (post-MVP, in order)

1. **Accounts/auth**: email magic-link or OAuth with the operator's own
   developer apps; http-only session cookies; per-user authorisation check on
   every query (likes/playlists/uploads scoped to owner); account deletion
   that actually deletes rows + files.
2. **Abuse controls**: rate limits on uploads/comments/auth, upload queue
   moderation for public instances, file scanning expectations documented.
3. **Payments/payouts (only if the operator wants them)**: Stripe with the
   operator's own keys, test mode first, webhook-verified; never a paywall for
   core listening without changing the product promise.
4. **Email/jobs**: only when notifications exist; provider on the operator's
   domain with SPF/DKIM/DMARC (see `replica/deploy.md`).
5. **Scale-out**: object storage behind the same `/uploads/` API, FTS5 search,
   then Postgres if a single SQLite file stops being enough.
