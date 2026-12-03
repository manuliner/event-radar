---
name: release
description: >
  Production releases: semver bump, release notes, tag push, Docker Hub image,
  and mockingbird deploy. Use when asked to release, bump version, deploy to
  production, or run release-prod.
---

# Release

One command from **repo root** bumps version, writes release notes, tags, and
(when Docker + SSH are available) publishes Hub + `ghcr.io/manuliner/event-radar` and restarts
the mockingbird container.

## Production release

```bash
bash .agents/skills/release/scripts/release-prod.sh patch   # 0.1.0 → 0.1.1
bash .agents/skills/release/scripts/release-prod.sh minor
bash .agents/skills/release/scripts/release-prod.sh major
```

Or: `npm run release:prod:patch|minor|major`

### Before you run

1. **`change_notes.md`** — real content (not template-only); other work already committed
2. **Clean git** on `main` of **GitHub** `manuliner/event-radar` (`git remote -v` must push there)
3. **Quality gates** — `npm run check` must pass (script runs it)
4. Optional: clone **infrastructure** at `../infrastructure` (or `INFRA_REPO`) to auto-pin
   `machines/mockingbird/environments/event-radar-prod.nix`
5. Optional deploy: Docker logged into Hub (`DOCKER_USERNAME` / `docker login`) and SSH as
   `deploy@mockingbird` (`EVENT_RADAR_DEPLOY_HOST`, default `185.228.137.40`)

Without Docker/SSH the script still bumps, tags, and prints manual recovery steps.

### What the script does

1. Quality gates: `npm ci --ignore-scripts` dry check via lockfile + `npm run check`
2. Converts `change_notes.md` → `docs/release-notes/RELEASE_NOTES_v*.md`, resets template
3. Bumps root `package.json`, commits, pushes, tags `v*.*.*` on **GitHub** (`manuliner/event-radar`). Origin is not the source of truth; GitHub Actions Release CD only sees tags on GitHub.
4. Optionally pins infrastructure Nix `app-image` (non-fatal if repo missing)
5. Builds/pushes Docker image + `event-radar-restart-container prod <tag>` when credentials exist
6. Verifies `https://radar.loco.vision/api/health` (override with `PROD_HEALTH_URL`)

## Manual recovery

```bash
docker build -t ghcr.io/manuliner/event-radar:X.Y.Z --build-arg APP_VERSION=X.Y.Z .
docker push ghcr.io/manuliner/event-radar:X.Y.Z
# Release CD also dual-pushes docker.io/manulinger/event-radar until Hub is retired
ssh deploy@185.228.137.40 'sudo event-radar-restart-container prod X.Y.Z'
curl -s "$PROD_HEALTH_URL" | jq .version
```

## Do not

- Manually bump `package.json` for production (use `release-prod.sh`)
- Force-push tags
- Ship destructive DB migrations without a rollback plan (PGlite data volume)

## Scripts

| Script | Purpose |
|--------|---------|
| [`release-prod.sh`](scripts/release-prod.sh) | Full production release |
| [`release-common.sh`](scripts/release-common.sh) | Shared helpers |
| [`release-quality-gates.sh`](scripts/release-quality-gates.sh) | `npm run check` |
| [`release-ci.sh`](scripts/release-ci.sh) | Docker push, SSH deploy, health |
