# Deploy / preflight: dotter

Status: **not deployed to a public domain.** This build was verified running
locally (sandbox preview on port 8000). Putting an instance on the user's own
domain is the user's step (they buy/sign in; the agent never enters passwords,
cards or live keys) — exact records for that are in Step 3 below.

## Step 1: preflight (executed 2026-12-21)

| check | command | result |
| --- | --- | --- |
| design contrast | `python3 .claude/skills/replica-design/contrast.py replica/design/tokens.json` | **pass** — 13 pairs, 0 failing AA |
| feature parity | `python3 .claude/skills/replica-diff/parity.py replica/features.csv` | **92.2/100**, must-haves 14/14 done |
| rebrand sweep | `python3 .claude/skills/replica-brand/sweep.py . --config replica/brand.json` | **clean** (exit 0) |
| store listing | `python3 .claude/skills/replica-launch/listing.py replica/launch/listing.json` | **0 errors, 0 warnings** |
| API flows | curl/urllib against the running server (test plan in `replica/test-plan.md`) | **pass** (play/like/repost/comment/follow/playlists/upload/validation/range/HEAD) |
| JS syntax | `node --check static/app.js` | **pass** |
| Python compile | `python3 -m py_compile server.py` | **pass** |
| open bugs | `replica/bugs.md` | none S1/S2 known |

By hand, before a public launch: a human browser click-through at desktop and
390px widths (no browser tooling in the build session), and write the privacy
page (there are no processors/trackers in the MVP to list — see backend.md).

## Step 2: self-hosting (the intended production path)

dotter is one dependency-free Python process:

```bash
git clone <this repo> && cd dotter
python3 server.py            # PORT=8080 python3 server.py to change port
```

- Data: `data/dotter.db` (SQLite). Backups = copy that file plus `uploads/`.
- Put it behind any reverse proxy/host that runs Python (a small VPS, Fly,
  Render, a home server). Terminate HTTPS at the proxy/host.
- Before exposing uploads publicly: add the auth + rate-limit roadmap items
  in `replica/backend.md`. Single-instance local use needs none of that.

## Step 3: domain DNS (when the user buys a domain)

| record | name | value |
| --- | --- | --- |
| A | @ | the host's apex IP (shown in the host's domain settings) |
| CNAME | www | the host's target (e.g. `cname.vercel-dns.com` on Vercel-style hosts) |
| TXT | @ | the host's verification value, if asked |

Pick one canonical host (apex or www) and redirect the other. Email DNS
(SPF/DKIM/DMARC) is only needed if email features land later.

## Step 4: watch it

Uptime-check `/api/stats` on the home page host, keep the DB backed up, and
watch disk use under `uploads/` (the 25 MB per-file cap bounds abuse, but a
public instance still needs the rate limits from the roadmap).

## Step 5: mobile

No native apps in the MVP (responsive web instead — `could` row in
features.csv). The listing in `replica/launch/listing.json` is ready for the
day a wrapper/app ships; store submission needs the user's own developer
accounts.
