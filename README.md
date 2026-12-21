# dotter

Project-local install of the [Replica skill pack](https://github.com/Jakeschincariol/replica-skill):
eleven Claude skills that clone any app, clean-room style. They rebuild what
an app does (features and flows), never what it owns (its code, logo, copy
or content).

Installed 2026-12-21 from https://github.com/Jakeschincariol/replica-skill
at commit `77c9436fb3d18c3d58169efb8caf4fe906b0dc51` (v1.0.0), as plain
project-local folders under `.claude/skills/` per the upstream README, so
they are invoked as `/replica-recon` etc. rather than the plugin-namespaced
`/replica-skill:replica-recon`. The upstream MIT license is preserved at
`.claude/skills/replica-skill-LICENSE` (Copyright (c) 2026 Jake Schincariol).

## The eleven skills

Run them in order. Each reads what the last one wrote, in a `replica/`
folder in this project:

```
recon -> architect -> design -> build -> backend -> test -> diff -> entrepreneur -> brand -> launch -> deploy
```

| command | what it does |
| --- | --- |
| `/replica-recon` | Reverse-engineers any app: screens, flows, components, data model. |
| `/replica-architect` | Plans the stack, database schema and API for your clone. |
| `/replica-design` | Rebuilds the design system as tokens, with your own assets. |
| `/replica-build` | Rebuilds the app screen by screen from the recon map. |
| `/replica-backend` | Auth, database, payments and integrations. |
| `/replica-test` | Clicks through every flow and tests it for bugs. |
| `/replica-diff` | Compares your clone against the original: parity score + missing list. |
| `/replica-entrepreneur` | Reads what the app's users hate in real reviews and turns it into fixes + a positioning angle. |
| `/replica-brand` | Names and rebrands your version so it is yours. |
| `/replica-launch` | Landing page, pricing and App Store listing. |
| `/replica-deploy` | Ships it live on your own domain. |

Any one of them can also be run on its own.

## How to use

Open this repo in Claude Code; the skills in `.claude/skills/` are picked up
automatically. Start with:

```
/replica-recon <url of the app you want to clone>
```

then follow the pipeline above. No Claude Code? Paste any single
`SKILL.md` at the top of a chat and it runs as a mode (minus the Python
tools).

The bundled tools are standard-library Python 3.8+; nothing to pip install:

```bash
python3 .claude/skills/replica-diff/parity.py replica/features.csv
python3 .claude/skills/replica-diff/imgdiff.py original.png clone.png --out diff.png
python3 .claude/skills/replica-entrepreneur/reviews.py replica/reviews.csv
python3 .claude/skills/replica-design/contrast.py replica/design/tokens.json
python3 .claude/skills/replica-brand/sweep.py . --avoid "Original App"
python3 .claude/skills/replica-launch/listing.py replica/launch/listing.json
```

## Alternatives and updates

- As a Claude Code plugin instead (namespaced as
  `/replica-skill:replica-recon` etc.):

  ```
  /plugin marketplace add Jakeschincariol/replica-skill
  /plugin install replica-skill@replica-skill
  ```

- To update this project-local copy, re-clone upstream and replace the
  folders:

  ```bash
  git clone https://github.com/Jakeschincariol/replica-skill.git
  cp -r replica-skill/replica-* .claude/skills/
  ```
