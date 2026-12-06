# Studio setup: twitter-x-manager

Sets up twitter-x-manager on the studio from scratch, with an empty database. No data is copied: run the X
calls (timeline sync, posts) afterwards to fill it.

Do the Code Control rollout first ([studio-rollout-2026-12-06.md](./studio-rollout-2026-12-06.md), steps 1–4).

## Repos and ports

| Repo | Role | Port |
|---|---|---|
| `Luckee-Core/twitterx-manager-storage-express-server` | storage | 3117 |
| `Luckee-Core/twitterx-manager-express-server` | API | 3118 |
| `Luckee-Core/twitterx-manager-web` | web | 3119 |
| `Luckee-Core/twitterx-manager-express-dispatcher-server` | dispatcher (empty until the Dispatcher delivery) | 3120 |
| `Luckee-Core/twitterx-manager-dispatcher-web` | dispatcher web (empty until the Dispatcher delivery) | 3121 |

Database: `twitter_x_manager`. Code Control software system id: `f9666df8-1959-4858-a4cb-d5698ae79e53`.

## 1. Clone

In the hub, run **Setup** on **twitter-x-manager**. Or clone by hand:

```bash
mkdir -p "$STUDIO_REPOS_ROOT/twitter-x-manager" && cd "$STUDIO_REPOS_ROOT/twitter-x-manager"
for repo in twitterx-manager-storage-express-server twitterx-manager-express-server twitterx-manager-web \
            twitterx-manager-express-dispatcher-server twitterx-manager-dispatcher-web; do
  git clone "https://github.com/Luckee-Core/$repo.git"
done
for repo in twitterx-manager-storage-express-server twitterx-manager-express-server twitterx-manager-web; do
  (cd "$repo" && npm install)
done
```

## 2. Database and migrations

```bash
createdb twitter_x_manager
cd twitterx-manager-storage-express-server
cp .env.example .env    # fill it in (step 3) before the next line
npm run db:apply-migrations
```

| # | What it creates |
|---|---|
| 001 | Extensions |
| 002 | `dispatcher_exposed_endpoints` |
| 003 | `x_posted_tweet` |
| 004 | `post_queue` |
| 005 | Rewrite-text AI ledger (requests, responses, exchanges) |

Check: `psql twitter_x_manager -c '\dt'` lists the tables above.

## 3. `.env` files

Copy `.env.example` to `.env` in each of the three repos, then set:

**Storage** (`twitterx-manager-storage-express-server/.env`)

```env
PORT=3117
NODE_ENV=development
STORAGE_BIND_HOST=127.0.0.1
DATABASE_URL=postgresql://<user>@127.0.0.1:5432/twitter_x_manager
STORAGE_DISPATCHER_SECRET=<openssl rand -hex 32>
STORAGE_SERVICE_NAME=twitterx-manager-storage
```

**API** (`twitterx-manager-express-server/.env`)

```env
PORT=3118
NODE_ENV=development
CANONICAL_DATA_ACCESS_MODE=direct
STORAGE_URL=http://127.0.0.1:3117
STORAGE_SECRET=<same value as STORAGE_DISPATCHER_SECRET>
LOCAL_USER_KEY=default

# X app (OAuth 2): required for posting and timeline sync (token needs tweet.read + users.read)
CONSUMER_X_APP_CLIENT_ID=
CONSUMER_X_APP_CLIENT_SECRET=
CONSUMER_X_ACCESS_TOKEN=
CONSUMER_X_REFRESH_TOKEN=
X_OAUTH2_PERSIST_TOKENS_TO_ENV=true

# Shared with the web .env
LOCAL_X_POST_API_SECRET=<openssl rand -hex 32>

# AI rewrite through integration-manager (optional for posting)
INTEGRATION_MANAGER_EXPRESS_URL=http://127.0.0.1:3099
INTEGRATIONS_SERVICES_API_KEY=<same as make-it-sound-like-me-express-server>
```

**Web** (`twitterx-manager-web/.env`)

```env
PORT=3119
TWITTERX_EXPRESS_URL=http://127.0.0.1:3118
LOCAL_X_POST_API_SECRET=<same value as the API>
```

## 4. Start and check

Start each one (`npm run dev` in each repo, or Start in the hub), storage first:

```bash
curl -s http://127.0.0.1:3117/api/storage/health   # "database":"ok"
curl -s http://127.0.0.1:3118/api/health
open http://127.0.0.1:3119
```

Then fill the database through the app, or sync the timeline from the API. The header carries the API's
`LOCAL_X_POST_API_SECRET`; `startTime` and `endTime` are required ISO times, at most 31 days apart
(`X_SYNC_MAX_RANGE_DAYS`), so sync longer history in several windows:

```bash
curl -s -X POST http://127.0.0.1:3118/api/x/posts/sync \
  -H "Content-Type: application/json" -H "x-local-api-secret: <LOCAL_X_POST_API_SECRET>" \
  -d '{"startTime":"2026-11-06T00:00:00Z","endTime":"2026-12-06T00:00:00Z"}'
```

## 5. Code Control: data model change

twitter-x-manager's data model was imported (v1, hand-written CRUD). The pending change renames tables
(`post_queue` → `post_queue_items`, `x_posted_tweet` → `x_posted_tweets`) and fixes the convention findings.

1. Code Control → twitter-x-manager → **Data model**: **Revise** (the "Fix the N convention findings" box is on),
   then **Approve**.
2. **Changes → Create PRs**. Open each run and check the AI calls (`edit · batch N`) and the edits.
3. The API tab shows each repo as **Hand-written (imported)**: nothing to do there.
4. **Approve and open PR** per repo, merge all three, then pull them on the studio.
5. Run the new storage migration:

   ```bash
   cd twitterx-manager-storage-express-server && git pull && npm run db:apply-migrations -- 006
   ```

6. Restart storage, API and web.

## 6. Later (optional)

- **Dispatcher:** Code Control → **Dispatcher** tab → deliver. It fills the two dispatcher repos and assigns new 32xx
  ports. Re-run hub **Setup** afterwards: twitter moves to those ports, so update the `PORT`, `STORAGE_URL` and
  `TWITTERX_EXPRESS_URL` values to match.
- **Hub cleanup:** delete the stale `twitterx-manager` entry (ports 3081/3082) from the hub registry; the real
  entry is `twitter-x-manager`.

## Troubleshooting

| Symptom | Likely cause |
|---|---|
| Storage health says `"database":"error"` | `DATABASE_URL` wrong or `twitter_x_manager` not created |
| API data calls fail | `STORAGE_URL` / `STORAGE_SECRET` missing, or the secret doesn't match storage's |
| Web can't post | `LOCAL_X_POST_API_SECRET` differs between web and API |
| X calls return 401 | Expired tokens: refresh in the X developer portal, or set `X_OAUTH2_PERSIST_TOKENS_TO_ENV=true` |
