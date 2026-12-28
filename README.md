# Archive

Archive is a wardrobe app. You add your clothes, and it suggests outfits from what you own. The live version is at [archive-ai-site.onrender.com](https://archive-ai-site.onrender.com).

- **Wardrobe:** add clothes by photo, product search, shop link or a pasted list. AI fills in details such as category, color and fabric.
- **Outfits:** describe the weather, occasion or mood and get outfits to like or save. You need at least a top, a bottom and a pair of shoes, and you can generate 10 times a day.
- **Explore:** suggestions for things to add to your wardrobe.

The frontend is React and Vite. The backend is Express and TypeScript, with PostgreSQL for data and OpenAI for the AI features. In production, Supabase provides the database, sign-in and photo storage, and Render hosts the app.

## Run it locally

You need Node.js 24. An [OpenAI API key](https://platform.openai.com/api-keys) is only needed for the AI features. You don't need Supabase or a database.

Create `backend/.env`:

```env
AUTH_MODE=local
OPENAI_API_KEY=your_key
```

Start the backend:

```bash
cd backend
npm install
npm run dev
```

In a second terminal, start the frontend:

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:3000 and sign in with any name. There is no password in local mode, and using the same name again opens the same wardrobe.

Your data is kept in `backend/data/postgres/` and your photos in `backend/uploads/`. The database is [PGlite](https://pglite.dev), which is PostgreSQL running inside the backend. Only one process can use it at a time, so stop the backend before you run a database script. To start over, stop the backend and delete `backend/data/postgres/`.

## Settings

These go in `backend/.env`, or in the backend service's environment on Render.

| Setting | What it does |
| --- | --- |
| `OPENAI_API_KEY` | Turns on the AI features and product search |
| `AUTH_MODE=local` | Sign-in by name only. Refused in production, on Render, when `DATABASE_URL` is set, and from other computers |
| `DATABASE_URL` | PostgreSQL connection string. Without it, the backend uses PGlite |
| `SUPABASE_URL` | Your Supabase project's address |
| `SUPABASE_ANON_KEY` | The publishable key, used for sign-in. It is sent to the browser, so never put a secret key here |
| `SUPABASE_SERVICE_ROLE_KEY` | The secret key, used to store photos. Without it, photos are saved in `backend/uploads/` |
| `SUPABASE_STORAGE_BUCKET` | Public bucket for example pictures. Default: `wardrobe-images` |
| `SERPAPI_KEY` | Product search through SerpAPI, tried before OpenAI |
| `ETSY_API_KEY` | Product search on Etsy, tried after OpenAI |
| `PEXELS_API_KEY` | Pictures for Explore suggestions |
| `SENTRY_DSN` | Sends errors to this [Sentry](https://sentry.io) project |
| `PORT` | Default: 3001 |

These limits keep costs down. All are optional:

| Setting | Default | Limits |
| --- | --- | --- |
| `PAID_CALLS_PER_DAY` | 500 | AI and web search requests for the whole app, per UTC day |
| `LISTING_SEARCHES_PER_DAY` | 20 | Items that the server looks up in shops by itself, per UTC day |
| `AI_RATE_LIMIT_PER_HOUR` | 30 | Outfits, Explore, pasted lists and shop links, per user |
| `ITEM_RATE_LIMIT_PER_HOUR` | 120 | Items added one at a time, per user |
| `FOUND_ITEMS_RATE_LIMIT_PER_HOUR` | 80 | Photos, links and lists read for items, per user |
| `SEARCH_RATE_LIMIT_PER_HOUR` | 80 | Product searches, per user |
| `PICTURE_RATE_LIMIT_PER_HOUR` | 60 | Pictures of outfits opened or made, per user |
| `OUTFIT_PICTURES_PER_DAY` | 10 | New pictures of outfits, per user and UTC day. `pictures_per_day` in the `user_data` table replaces it for one person |
| `EXAMPLE_PHOTOS_PER_DAY` | 80 | Pictures made for clothes without a photo |

The frontend has two settings, which are read when it is built:

| Setting | What it does |
| --- | --- |
| `VITE_API_URL` | The backend's address. Default: `http://localhost:3001` |
| `VITE_SENTRY_DSN` | Sends errors to this Sentry project. The backend can use the same one |

### What the AI costs

In December 2026, most AI requests cost a fraction of a cent. A product search through OpenAI costs 1 to 2 cents, an example picture about 4 cents, and a picture of an outfit 3 to 4 cents, plus up to 1 cent for each item photo sent with it. Model names are in `backend/src/aiConfig.ts`, and current prices are on [OpenAI's pricing page](https://developers.openai.com/api/docs/pricing).

## Tests

Run these in `backend/` or `frontend/`:

```bash
npm run build
npm test
```

Tests never call OpenAI, so they need no API keys. Backend tests use an in-memory database unless `DATABASE_URL` is set, including in `backend/.env`. They write to that database, so only point it at one you can throw away.

The browser tests click through the built app. Build both folders first, and stop anything using ports 3000 to 3002.

```bash
cd frontend
npx playwright install chromium   # first time only
npm run test:browser
```

GitHub runs all of these on every pull request. See [AGENTS.md](AGENTS.md) for how the code is organized and the conventions to follow.

## Set up Supabase

1. Create a project at [supabase.com](https://supabase.com) and copy its connection string and API keys into the settings above.
2. Create a public storage bucket named `wardrobe-images`. The backend creates the private bucket for people's own photos.
3. Under **Authentication → URL Configuration**, set the Site URL to the frontend's address. Add that address and `http://localhost:3000` to the redirect URLs.
4. Under **Authentication → Sign In / Providers → Email**, keep email sign-in and "Confirm email" on, and set the minimum password length to 8.
5. Under **Authentication → Emails → SMTP Settings**, add your own email provider. The built-in one only sends to members of your Supabase organization, and only a couple of messages an hour.
6. To keep the app private, turn off new sign-ups once everyone has an account.

Run `npm run verify-supabase` in `backend/` to check the storage connection.

The backend creates its tables when it starts, and turns on row level security so that the publishable key can't read them. It has to connect as the role that owns the tables, which it does if it created them.

## Deploy

Every merge to `master` goes live once the tests pass. GitHub Actions asks Render to deploy the commit, waits for both services to be running it, then signs in to the live app and adds, edits and deletes an item. If a step fails, GitHub emails whoever merged. A failed live check doesn't undo the deploy, so use **Rollback** on the service's page in Render.

To set this up from scratch, create two Render web services from this repository and turn off auto-deploy on both:

| | Backend | Frontend |
| --- | --- | --- |
| Root directory | `backend` | `frontend` |
| Build command | `npm install && npm run build` | `npm install && npm run build` |
| Start command | `npm start` | `npm start` |
| Health check path | `/api/health` | `/health` |
| Environment | The settings above, and `NODE_ENV=production` | `VITE_API_URL`, `VITE_SENTRY_DSN` |

Then add these secrets in GitHub under **Settings → Secrets and variables → Actions**:

| Secret | Value |
| --- | --- |
| `RENDER_BACKEND_DEPLOY_HOOK`, `RENDER_SITE_DEPLOY_HOOK` | Each Render service's **Settings → Deploy Hook** address |
| `LIVE_CHECK_EMAIL`, `LIVE_CHECK_PASSWORD` | A Supabase user made only for the live check |

If you deploy your own copy, change the two addresses in `.github/workflows/ci.yml` to yours.

## Maintenance scripts

Run these in `backend/`. They use the database and Supabase project in `backend/.env`.

**Link an old wardrobe to an account.** Wardrobes from before the app had accounts can't be opened until you link them. Ask the person to sign up and confirm their email first.

```bash
npm run link-user                                     # list users and their ids
npm run link-user -- --user <user-id> --email <email>
```

**Make old photos private.** New photos are always private. This finds the ones uploaded before that.

```bash
npm run make-photos-private              # count them
npm run make-photos-private -- --apply   # make them private
```

**See how long the app takes.** This reads the live server's logs and lists the typical and slowest times for each request and AI feature. It needs `RENDER_API_KEY` in `backend/.env`, which you create in Render under **Account Settings → API Keys** with Read permission for Services and Monitoring. It can't go further back than Render keeps logs. The live check after each deploy also adds an item, so those requests are counted too.

```bash
npm run latency-report               # the last 7 days
npm run latency-report -- --days 1   # the last day
```

## If something goes wrong

- **The sign-in page says "Could not connect to sign-in":** check that the backend is running. If it is, set `AUTH_MODE=local`, or both `SUPABASE_URL` and `SUPABASE_ANON_KEY`, and restart the backend.
- **The local database won't open:** check that no other backend or script is running, and that `backend/data/` is writable.
- **Render can't reach the database:** use Supabase's pooler connection string for `DATABASE_URL`. Render can't connect over IPv6.
- **The database connection fails with a certificate error:** the backend only trusts Supabase's own certificate, in `backend/src/database/supabaseCertificate.ts`. It runs out in April 2031 and then needs replacing.
- **AI features fail:** check `OPENAI_API_KEY`, your OpenAI credit and the daily limit. Adding a single item still works, with details guessed from its title.
