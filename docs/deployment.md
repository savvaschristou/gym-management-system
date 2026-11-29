# Deployment Guide

How the Gym Management System is packaged into containers, and how to run it on a production-like server.

## How the containers are built

The project has two images, defined by two Dockerfiles and run together by `docker-compose.yml`.

**Web image (`Dockerfile`, repository root).** A multi-stage build:

1. A `node:24-alpine` stage copies `package.json` and `package-lock.json` first and runs `npm ci`. Because dependencies are copied before the source code, Docker reuses this layer when only the code changes, which makes rebuilds fast.
2. It then copies `tsconfig.json`, `public/` and `src/` and runs `npm run build`, producing static HTML, JavaScript and CSS in `build/`.
3. A second `nginx:1.27-alpine` stage copies only `build/` and `docker/nginx.conf`. Node and `node_modules` stay behind in the first stage, so the final image is small and has no build tools in it.

`docker/nginx.conf` sends every unknown path to `index.html` so React Router can show `/login`, `/dashboard` and `/admin`. It caches the hashed files in `/static/` for a year but never caches `index.html`, so users get a new release on their next page load. It also adds basic security headers, logs each request as one JSON line, and answers `/healthz` for health checks. The image's `HEALTHCHECK` calls `/healthz` every 10 seconds.

**Database image (`server/Dockerfile`).** A `node:24-slim` image (glibc, which the `sqlite3` package's prebuilt binary needs) with the server dependencies installed. Its command is `npm run db:setup`: run any new migrations, then add demo data only if the database is empty. The SQLite file is written to `/data/gym.sqlite`, and `/data` is a volume.

**`.dockerignore` files** keep `node_modules`, `build`, `coverage`, `.git` and local database files out of the build context, so builds are fast and never pick up stale local files.

**`docker-compose.yml`** runs both images. `web` publishes port 80 on the host's `WEB_PORT`, restarts unless stopped, and rotates its logs at 10 MB (3 files kept). `db` runs once and exits; its data lives in the named volume `db-data`.

**CI** builds both images on every pull request, starts them, waits for the web container to report healthy, requests `/healthz`, `/` and `/admin`, and runs `npm run db:check` against the database the container created.

## Target environment

A single small Linux server is enough for one gym.

| Item | Recommendation |
| --- | --- |
| Server | 1 vCPU, 1 GB RAM, 20 GB disk; Ubuntu 24.04 LTS (any cloud VM) |
| Software | Docker Engine 25 or newer with the Compose plugin; Git |
| Domain | A DNS A record such as `gym.example.com` pointing at the server's IP |
| HTTPS | Caddy as a reverse proxy, which gets and renews a Let's Encrypt certificate automatically |
| Firewall | Allow 22 (SSH, your IP only), 80 and 443; block everything else, including 8080 |

## Environment variables

Set these in a `.env` file next to `docker-compose.yml` (copy `.env.example`). The `.env` file is not committed.

| Variable | Production value | Purpose |
| --- | --- | --- |
| `WEB_PORT` | `8080` | Host port for the web container. Only Caddy should reach it. |
| `IMAGE_TAG` | the release, e.g. `v1.0.0` | Tags the built images so an older release can be restarted. |
| `SEED_DEMO_DATA` | `false` | Keeps demo users and test data out of the production database. |

The database container also reads `DB_STORAGE` (set to `/data/gym.sqlite` in `docker-compose.yml`). The React app needs no variables: it is static files.

## First deployment

1. **Prepare the server.** Install Docker (`curl -fsSL https://get.docker.com | sh`) and Caddy (`sudo apt install caddy`), then turn on the firewall (`sudo ufw allow OpenSSH && sudo ufw allow 80 && sudo ufw allow 443 && sudo ufw enable`).
2. **Get the code** at a release tag. Releases are tags on main, created after CI passes (`git tag v1.0.0 && git push origin v1.0.0`).
   ```bash
   git clone https://github.com/savvaschristou/gym-management-system.git /opt/gym
   cd /opt/gym && git checkout v1.0.0
   cp .env.example .env    # then set IMAGE_TAG=v1.0.0 and SEED_DEMO_DATA=false
   ```
3. **Build and start:**
   ```bash
   docker compose up --build -d
   docker compose ps                  # web should show "healthy"; db shows "exited (0)"
   docker compose logs db             # migrations ran, demo data skipped
   curl -fsS http://localhost:8080/healthz
   ```
4. **Add HTTPS.** Put this in `/etc/caddy/Caddyfile`, then run `sudo systemctl reload caddy`:
   ```
   gym.example.com {
       reverse_proxy localhost:8080
   }
   ```
5. **Check** https://gym.example.com in a browser and sign in.

## Database setup

- The `db` container creates the database and runs every migration in `server/migrations` the first time it starts. On later starts it runs only new migrations, so upgrades are safe to repeat.
- With `SEED_DEMO_DATA=false` the database starts empty. With `true` (for demos and testing) it gets the demo users and 20+ rows per table, but only if it has no users yet.
- To check the database: `docker compose run --rm db npm run db:check` (this expects the demo data, so use it on test servers).
- **Backups:** copy the file out of the volume nightly with cron, and keep at least 7 days:
  ```bash
  docker run --rm -v gym_db-data:/data -v /opt/backups:/backup alpine \
    cp /data/gym.sqlite /backup/gym-$(date +%F).sqlite
  ```
  (The volume name is the project folder name plus `_db-data`; `docker volume ls` shows it.)
- **Restore:** stop the stack, copy a backup over `/data/gym.sqlite` the same way, and start it again.

Today the React app still keeps its data in each browser (ADR-002), so this database is prepared for the planned API rather than used by users yet. Once the app reads from it, back it up before every release.

## Releasing an update

```bash
cd /opt/gym
git fetch --tags && git checkout v1.1.0
sed -i 's/^IMAGE_TAG=.*/IMAGE_TAG=v1.1.0/' .env
docker compose up --build -d
docker compose ps && curl -fsS http://localhost:8080/healthz
```

Only merge to main and tag a release when CI is green; the Docker job has already built and smoke-tested the same images.

## Rolling back

Each release's images stay on the server under their tag. To go back:

```bash
git checkout v1.0.0
sed -i 's/^IMAGE_TAG=.*/IMAGE_TAG=v1.0.0/' .env
docker compose up -d        # no --build: reuses the v1.0.0 images
```

If a release ran a database migration, restore the backup taken before it as well. Remove old images now and then with `docker image prune`.
