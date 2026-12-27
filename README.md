# Wardrobe App

A full-stack wardrobe management application with AI-powered categorization and outfit generation. Built with React (frontend) and Express/TypeScript (backend).

## Features

- 📸 **Photo Upload**: Take photos or upload images of wardrobe items
- 🤖 **AI Categorization**: Automatically categorizes items using OpenAI's vision model
- 👔 **Outfit Generation**: Generates outfit combinations using AI (limited to 10 clicks per day)
- 📱 **Responsive Design**: Works on desktop and mobile devices
- 🎨 **Modern UI**: Clean and intuitive user interface
- 👥 **Multi-User Support**: Support for multiple users with separate wardrobes
- 💾 **Cloud Storage**: Images stored in Supabase Storage
- 🗄️ **PostgreSQL Database**: Scalable database, with PostgreSQL built into the backend (PGlite) for local development

## Tech Stack

- **Frontend**: React, TypeScript
- **Backend**: Express, TypeScript
- **Database**: PostgreSQL (Supabase), and [PGlite](https://pglite.dev) for local development
- **Image Storage**: Supabase Storage, or local files without Supabase
- **AI**: OpenAI GPT-6 Luna (text, image input and web search). Model names live in `backend/src/aiConfig.ts`
- **File Upload**: Multer

## Setup Instructions

### Prerequisites

- Node.js 24 (set in the `engines` field of both `package.json` files)
- npm or yarn
- OpenAI API key
- Supabase account (for production) - optional for local development

### 1. Configure API Keys

#### OpenAI API Key

1. Go to [OpenAI Platform](https://platform.openai.com/)
2. Sign up or log in
3. Navigate to API Keys section
4. Create a new API key
5. Copy the API key

#### Pexels API Key (Optional but Recommended)

1. Go to [Pexels API](https://www.pexels.com/api/)
2. Sign up for a free account
3. Navigate to the API section
4. Copy your API key

**Note**: Pexels API is free and provides 200 requests per hour. If you don't provide a key, the app will fall back to Unsplash Source API (which may have limited functionality).

#### Supabase Setup (Optional - for Production)

For production deployment, you'll need Supabase for:
- PostgreSQL database
- Image storage

1. Go to [Supabase](https://supabase.com/)
2. Create a new project
3. Get your connection string from **Settings** → **Database** → **Connection string** (URI format)
4. Get your API keys from **Settings** → **API**
5. Create a public storage bucket named `wardrobe-images` (or set `SUPABASE_STORAGE_BUCKET`) for the example pictures. The backend makes a private one, `wardrobe-photos`, for people's own photos
6. Set up sign-in as described in [Sign-in](#sign-in)

### 2. Backend Setup

```bash
cd backend
npm install
```

Create a `.env` file in the `backend` directory:

```env
# Required
OPENAI_API_KEY=your_openai_api_key_here
PORT=3001

# Optional but recommended
PEXELS_API_KEY=your_pexels_api_key_here

# Optional product search providers (product search uses OPENAI_API_KEY by default)
SERPAPI_KEY=your_serpapi_key_here   # tried first when set
ETSY_API_KEY=your_etsy_key_here     # tried last

# Production (PostgreSQL + Supabase Storage)
DATABASE_URL=postgresql://postgres:password@host:5432/postgres
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key
SUPABASE_STORAGE_BUCKET=wardrobe-images

# Sign-in: use one of these two
SUPABASE_ANON_KEY=your_publishable_key   # real accounts, together with SUPABASE_URL
AUTH_MODE=local                          # local development only, no passwords

# Optional hourly limits per user (defaults shown)
AI_RATE_LIMIT_PER_HOUR=30
ITEM_RATE_LIMIT_PER_HOUR=120
SEARCH_RATE_LIMIT_PER_HOUR=30
ADMIN_AI_RATE_LIMIT_PER_HOUR=30          # shared by everyone using the admin portal
ADMIN_PASSWORD_ATTEMPTS=10               # wrong admin passwords allowed in 15 minutes
PAID_CALLS_PER_DAY=500                   # AI and web search requests for the whole app, per UTC day
EXAMPLE_PHOTOS_PER_DAY=80                # pictures made for clothes without a photo, about 4 cents each
```

**Database Configuration:**
- If `DATABASE_URL` is set: Uses PostgreSQL (Supabase). A Supabase database has to prove who it is with the certificate in `backend/src/database/supabaseCertificate.ts`, which runs out in April 2031
- If `DATABASE_URL` is not set: Uses PGlite, which is PostgreSQL running inside the backend. It keeps its data in `backend/data/postgres/`. Only one process can use that folder, so stop the backend before you run a database script

**Image Storage Configuration:**
- If `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are set: Uses Supabase Storage. People's own photos are private: each time the app loads, it gets links to them that work for 24 hours
- If not set: Uses local file system (`backend/uploads/`)

Start the backend server:

```bash
npm run dev
```

The backend will run on `http://localhost:3001`

### 3. Frontend Setup

```bash
cd frontend
npm install
```

Create a `.env` file in the `frontend` directory (optional, defaults to localhost:3001):

```env
VITE_API_URL=http://localhost:3001
```

Start the frontend development server:

```bash
npm start
```

The frontend will run on `http://localhost:3000`

## Sign-in

Every API route except `/api/health` and `/api/auth/*` needs a login. The admin portal keeps its own password. The backend tells the frontend which sign-in to use, so the frontend needs no extra settings.

### Real accounts (Supabase Auth)

Used when `SUPABASE_URL` and `SUPABASE_ANON_KEY` are set. It works with either database. `SUPABASE_ANON_KEY` is sent to the browser, so it must be the publishable (`sb_publishable_...`) or legacy `anon` key, never a secret key.

In the Supabase dashboard:

1. **Authentication → URL Configuration**: set the Site URL to the frontend's address, and add it (and `http://localhost:3000` for development) to the redirect URLs.
2. **Authentication → Sign In / Providers → Email**: keep email sign-in and "Confirm email" on, and set the minimum password length to 8.
3. **Authentication → Emails → SMTP Settings**: add your own email provider. Supabase's built-in one only delivers to members of your Supabase organization, and only a couple of messages an hour.
4. To keep the app private, turn off new sign-ups once everyone has an account.

On startup the backend turns on row level security for its PostgreSQL tables, with no policies. That closes Supabase's public data API, which the publishable key could otherwise use to read them. The backend must connect as the role that owns the tables, which it does if it created them.

### Moving existing users to real accounts

Users from before sign-in existed keep their data, but nobody can open it until you link it to a login. Ask the person to sign up and confirm their email, then:

```bash
cd backend
npm run link-user                                          # list users and their ids
npm run link-user -- --user <user-id> --email <their email>
```

### Local development without Supabase

Set `AUTH_MODE=local` to sign in with only a name. An existing name opens that user's wardrobe. It is refused in production, on Render, with PostgreSQL, and from other computers.

## Database Migration

### Migrating Images to Supabase Storage

If you have existing local images and want to migrate to Supabase Storage:

1. Set `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, and `SUPABASE_STORAGE_BUCKET` in your `.env` file
2. Run the migration script:

```bash
cd backend
npm run migrate-supabase
```

This will:
- Upload all local images to Supabase Storage
- Update image URLs in the database
- Show a summary of migrated images

## API Endpoints

- `GET /api/health` - Health check
- `GET /api/auth/config` - How to sign in
- `POST /api/auth/local` - Sign in by name (only with `AUTH_MODE=local`)
- `GET /api/me` - Get the signed-in user
- `GET /api/items` - Get all wardrobe items
- `GET /api/items/by-category` - Get items grouped by category
- `POST /api/items` - Create a new item (requires photo and title)
- `PUT /api/items/:id` - Update an item
- `DELETE /api/items/:id` - Delete an item
- `POST /api/outfits/generate` - Generate outfit combinations (limited to 10 clicks per day)
- `GET /api/outfits/status` - Get outfit generation status
- `GET /api/outfits/saved` - Get saved outfits
- `POST /api/outfits/save` - Save an outfit
- `GET /api/outfits/feedback` - Get outfit feedback
- `POST /api/outfits/feedback` - Submit outfit feedback
- `GET /api/user/profile` - Get user profile
- `POST /api/user/profile` - Update user profile
- `GET /api/explore/suggestions` - Get explore suggestions
- `POST /api/explore/generate` - Generate explore suggestions

**Note**: All endpoints except `/api/health` and `/api/auth/*` need an `Authorization: Bearer <access token>` header, and return 401 without one. Endpoints that cost money return 429 when a user goes over the hourly limit.

## Cost Considerations

Text features use **GPT-6 Luna** ($0.10 per million input tokens and $0.50 per million output tokens in December 2026), so each call costs a fraction of a cent.

**Product search** uses your SerpAPI quota when `SERPAPI_KEY` is set. Without that key, or when SerpAPI fails, it uses OpenAI's web search tool at $10 per 1,000 searches plus tokens. One product search runs at most 2 web searches, so it costs about 1 to 2 cents. Adding an item from a link runs 1 web search only when the shop's page has no readable photo.

Check current prices at https://developers.openai.com/api/docs/pricing.

### When the AI is unavailable

Outfits, explore suggestions, quick entry and product search return an error that the app shows. Adding a single item still saves it, with a notice that its details came from keyword matching only.

### Alternative LLM Options (if you want to switch)

1. **Google Gemini Pro**: 
   - Similar cost, sometimes cheaper
   - Update `backend/src/llmService.ts` to use Gemini API
   - Requires `@google/generative-ai` package

2. **Anthropic Claude**:
   - Slightly more expensive but very capable
   - Update `backend/src/llmService.ts` to use Anthropic API
   - Requires `@anthropic-ai/sdk` package

3. **Local Models** (free but requires setup):
   - Ollama with Llama 3.1 Vision
   - Requires running Ollama locally
   - Update `backend/src/llmService.ts` to call local API

## Project Structure

```
wardrobe-app/
├── backend/
│   ├── src/
│   │   ├── index.ts              # Starts the server
│   │   ├── app.ts                # Express app and list of routes
│   │   ├── routes/               # One file per API resource
│   │   ├── services/             # What the app does with items, outfits and so on
│   │   ├── database/             # Tables, and all SQL, in one file per kind of data
│   │   ├── domain/               # Types and rules about clothes and outfits
│   │   ├── http/                 # Error handling, uploads, request log
│   │   ├── aiConfig.ts           # AI model names and limits
│   │   ├── aiClient.ts           # OpenAI client and error handling
│   │   ├── llmService.ts         # AI features
│   │   ├── supabaseStorage.ts    # Supabase Storage integration
│   │   └── scripts/              # Migration and utility scripts
│   ├── data/                     # Local database
│   ├── uploads/                  # Local image storage (fallback)
│   ├── package.json
│   └── tsconfig.json
├── frontend/
│   ├── src/
│   │   ├── App.tsx
│   │   ├── components/
│   │   ├── pages/
│   │   ├── contexts/
│   │   └── utils/
│   └── package.json
└── README.md
```

## Usage

1. **Sign In**: 
   - On first visit, create an account and confirm your email
   - You stay signed in on that browser until you sign out

2. **Add Items**: 
   - Enter a title for your item
   - Take a photo or upload an image
   - Click "Add Item"
   - The AI will automatically categorize it

3. **View Items**:
   - View all items or filter by category
   - Edit or delete items you no longer want

4. **Generate Outfits**:
   - Click "Generate Outfit Combinations"
   - Requires at least 2 items in 2 different categories
   - Limited to 10 clicks per day to control API costs
   - Save outfits you like for future reference

5. **Explore**:
   - Get AI-generated suggestions for new items to add
   - Suggestions are generated daily based on your wardrobe and style preferences

## Production Deployment

### How a merge goes live

Render's auto-deploy is off. After a merge to `master`, `ci.yml` runs all the tests, asks Render to deploy the commit, waits until both services report that commit, and then signs in to the live app and adds, edits and deletes an item. If a step fails, GitHub emails whoever merged. A failed live check does not undo the deploy: use **Rollback** on the service's page in Render.

It needs these repository secrets (**Settings → Secrets and variables → Actions**):

| Secret | Value |
| --- | --- |
| `RENDER_BACKEND_DEPLOY_HOOK`, `RENDER_SITE_DEPLOY_HOOK` | Each Render service's **Settings → Deploy Hook** address |
| `LIVE_CHECK_EMAIL`, `LIVE_CHECK_PASSWORD` | A Supabase user made only for this check |

In Render, set each service's **Health Check Path**: `/api/health` for the backend and `/health` for the frontend. Render then keeps the old version running until the new one answers.

### Deploy Backend to Render

1. **Create a Render Web Service**:
   - Connect your GitHub repository
   - Set root directory to `backend`
   - Build command: `npm install && npm run build`
   - Start command: `npm start`

2. **Set Environment Variables**:
   - `NODE_ENV=production`
   - `PORT` (auto-set by Render)
   - `OPENAI_API_KEY`
   - `PEXELS_API_KEY` (optional)
   - `DATABASE_URL` (PostgreSQL connection string from Supabase)
   - `SUPABASE_URL`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `SUPABASE_STORAGE_BUCKET`
   - `SUPABASE_ANON_KEY` (see [Sign-in](#sign-in))

3. **Important Notes**:
   - No persistent disk needed when using PostgreSQL
   - Make sure `DATABASE_URL` is set for PostgreSQL
   - Images will be stored in Supabase Storage (set Supabase env vars)

### Deploy Frontend

1. **Build the frontend**:
   ```bash
   cd frontend
   npm run build
   ```

2. **Deploy to any static hosting**:
   - Vercel
   - Netlify
   - GitHub Pages
   - Or any static hosting service

3. **Set Environment Variable**:
   - `VITE_API_URL` - Your backend API URL (e.g., `https://your-backend.onrender.com`)

## Development

Conventions for writing code here, by hand or with AI tools, are in [AGENTS.md](AGENTS.md).

### Running Tests

The backend includes comprehensive integration tests that verify all API endpoints work correctly.

#### Run All Tests

```bash
cd backend
npm test
```

This will:
- Create a test user with unique ID
- Seed test data (3 items, profile, 1 saved outfit)
- Run all integration tests
- Clean up test user and data after tests complete

#### Run Tests in Watch Mode

```bash
cd backend
npm run test:watch
```

This will watch for file changes and automatically re-run tests.

#### Test Coverage

The test suite covers:
- ✅ Health check endpoint
- ✅ Sign-in, separation between users, rate limits and blocked URLs
- ✅ Item CRUD operations (create, read, update, delete)
- ✅ Items grouped by category
- ✅ User profile (get, update)
- ✅ Saved outfits (get, save)
- ✅ Outfit feedback (get, submit)
- ✅ Outfit generation status
- ✅ Explore suggestions

**Note**: Tests use a separate test user and clean up their data afterwards. Without `DATABASE_URL` they run on an in-memory PGlite database. If `DATABASE_URL` is set, including in `backend/.env`, they run against that PostgreSQL database, so point it at a throwaway one. OpenAI is always replaced by a fake (`src/__tests__/fakeOpenAI.ts`), so no API keys are needed or used.

#### Frontend Tests

```bash
cd frontend
npm test
```

#### Continuous Integration

`.github/workflows/ci.yml` builds the backend and frontend and runs all tests on every pull request, with the backend tests on both PostgreSQL and PGlite. It also runs the browser tests.

#### Browser Tests

These click through the real app in Chromium, against a local backend with a throwaway database and a fake AI service. Build both folders first, and stop anything that is using ports 3000 to 3002.

```bash
cd frontend
npx playwright install chromium   # once
npm run test:browser
```

The test tagged `@live` also runs against the live app after each deploy. Keep paid AI calls out of it.

#### Manual API Testing

For manual API testing with a running server:

```bash
# Start backend server
cd backend
npm run dev  # In one terminal

# Run integration tests (in another terminal)
npm test
```

### Database Scripts

```bash
# Migrate images to Supabase Storage
npm run migrate-supabase

# Count photos uploaded before photos were private. Add -- --apply to make them private
npm run make-photos-private

# Verify Supabase setup
npm run verify-supabase
```

## Troubleshooting

### Frontend Not Showing Items

1. Check browser console for errors
2. Sign out and in again
3. Check Network tab to see if the `Authorization` header is being sent
4. Verify backend is running and accessible
5. Check backend logs for user ID being used

### Database Connection Issues

1. **PostgreSQL**: Verify `DATABASE_URL` is correct and accessible
2. **Local database**: Check that `backend/data/` is writable and that no other backend is running. To start again with an empty one, delete `backend/data/postgres/`
3. Check backend logs for connection errors

### Image Upload Issues

1. **Supabase Storage**: Verify `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, and `SUPABASE_STORAGE_BUCKET` are set
2. **Local Storage**: Check that `backend/uploads/` directory exists and is writable
3. Check backend logs for upload errors

## License

ISC
