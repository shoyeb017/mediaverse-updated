<div align="center">
  <a href="https://media-verse.vercel.app">
    <img src="docs/images/mediaverse-logo.png" alt="MediaVerse" width="360">
  </a>

  <h1>MediaVerse</h1>
  <p><strong>Discover. Collect. Discuss.</strong></p>
  <p>A unified platform for movies, series, anime, music, and the communities around them.</p>

  <p>
    <a href="https://media-verse.vercel.app"><strong>Explore the website</strong></a>
    &nbsp;·&nbsp;
    <a href="#screenshots">Screenshots</a>
    &nbsp;·&nbsp;
    <a href="#getting-started">Get started</a>
  </p>

  <p>
    <img src="https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=white" alt="React 18">
    <img src="https://img.shields.io/badge/Node.js-22-339933?logo=nodedotjs&logoColor=white" alt="Node.js 22">
    <img src="https://img.shields.io/badge/Express-4-222222?logo=express&logoColor=white" alt="Express 4">
    <img src="https://img.shields.io/badge/Supabase-PostgreSQL-3ECF8E?logo=supabase&logoColor=white" alt="Supabase PostgreSQL">
    <img src="https://img.shields.io/badge/Deployment-Vercel-111111?logo=vercel&logoColor=white" alt="Vercel deployment">
  </p>
</div>

![MediaVerse discovery page with featured media and the desktop navigation](docs/images/discovery.png)

## Overview

MediaVerse brings entertainment discovery, personal collections, community discussions, and merchandise into one application. Explore a shared catalog of movies, series, anime, and music; find something new through genre and favorite-performer recommendations; and keep track of what you want to watch next.

The platform has three account experiences: **users** discover and interact with content, **companies** publish and manage media through a studio workspace, and **administrators** oversee accounts, catalog roles, and platform activity. Responsive layouts and shared navigation support phones, tablets, and desktop screens.

**Website:** [media-verse.vercel.app](https://media-verse.vercel.app)

<details>
<summary>Contents</summary>

- [Features](#features)
- [Screenshots](#screenshots)
- [Technology stack](#technology-stack)
- [Architecture](#architecture)
- [Getting started](#getting-started)
- [Environment variables](#environment-variables)
- [Sample data](#sample-data)
- [Deployment](#deployment)
- [Project structure](#project-structure)
- [Development and testing](#development-and-testing)
- [Contributing](#contributing)
- [Troubleshooting](#troubleshooting)

</details>

## Features

### Discover and organize

- Browse movies, series, and anime by genre, popularity, release date, or title.
- View media details, trailers, cast and crew, reviews, news, and available viewing options.
- Receive recommendations based on preferred genres and favorite performers.
- Maintain **Plan to Watch**, **Watched**, and **Favorite** collections, plus favorite performers.
- Explore music, search tracks, view track information, and listen through Spotify embeds where available.

### Join the community

- Create discussions around media and reply to other viewers.
- Publish ratings and reviews for media, music, and purchased products.
- Read company updates and in-app notifications about relevant media.
- Browse related merchandise, manage a cart, and place or cancel inventory-backed orders.

### Publish and manage

| Account | Capabilities |
| --- | --- |
| **User** | Discover media and music, manage collections, participate in discussions, submit reviews, and order merchandise. |
| **Company / Studio** | Publish media, upload images, manage cast and crew associations, share updates, review audience feedback, view engagement statistics, and access merchandise collaborations. |
| **Administrator** | View platform statistics and activity, manage account lists, and add or browse cast and crew records. |

The interface includes active navigation states, touch-friendly controls, expandable mobile menus, keyboard dismissal, and layouts that adapt to smaller screens.

> Merchandise orders track quantities and inventory; payment processing is not included. Merchandiser records can be managed in Supabase, but there is no separate merchandiser sign-in interface. Music playback depends on Spotify availability.

## Screenshots

These screenshots show the current application running locally with the included sample data. They are stored in this repository and may differ from the deployed version.

### Media details

![Media details page with a poster, ratings, trailer, cast, and community content](docs/images/media-details.png)

<details>
<summary><strong>Studio and administration dashboards</strong></summary>

**Studio workspace** — published media, audience engagement, and recent activity.

![Company studio dashboard with media statistics and an engagement chart](docs/images/studio-dashboard.png)

**Administration** — account statistics, media categories, and catalog roles.

![Administrator dashboard with user statistics and catalog charts](docs/images/admin-dashboard.png)

</details>

### Mobile experience

<p align="center">
  <img src="docs/images/mobile-discovery.png" alt="MediaVerse discovery page on a phone" width="280">
  &nbsp;&nbsp;
  <img src="docs/images/mobile-navigation.png" alt="Expanded mobile navigation with profile and account controls" width="280">
</p>

<details>
<summary><strong>Landing page</strong></summary>

![MediaVerse landing page introducing the platform and account registration](docs/images/landing.png)

</details>

## Technology stack

| Layer | Technologies |
| --- | --- |
| Frontend | React 18, Vite, React Router, CSS, React Icons |
| Interface and visualization | Framer Motion, Swiper, React Slick, Chart.js, Recharts |
| API | Node.js 22, Express 4 |
| Database | PostgreSQL hosted on Supabase, accessed with `pg` |
| Image storage | Supabase Storage |
| Authentication | Temporary plaintext password storage and revocable database sessions |
| Music | Supabase music catalog, Spotify embeds, optional server-side Spotify discovery |
| Hosting | Separate Vercel projects for the frontend and API |
| Tests | Node.js test runner, PGlite, headless Chrome / Chromium |

Supabase provides the database and storage. Authentication is handled by the Express application rather than Supabase Auth. The project does not require Firebase or a Python runtime.

## Architecture

```mermaid
flowchart LR
    Visitor[Browser]
    subgraph Vercel
        Frontend[React + Vite frontend]
        API[Express API]
    end
    subgraph Supabase
        Database[(PostgreSQL)]
        Storage[Image storage]
    end
    Spotify[Spotify]

    Visitor --> Frontend
    Frontend -->|Authenticated JSON requests| API
    API -->|SQL queries| Database
    API -->|Image uploads| Storage
    Storage -->|Public image URLs| Frontend
    API -. Optional discovery .-> Spotify
    Frontend -->|Track embeds| Spotify
```

The browser communicates with the API. Database credentials and the Supabase service role key stay on the backend. The API enforces account roles and ownership before reading or changing protected data.

## Getting started

### Prerequisites

- **Node.js 22** and npm; the expected Node version is recorded in [`.nvmrc`](.nvmrc).
- A **Supabase project** with its database connection string, project URL, and service role key.
- **Vercel access** if you want to deploy your own instance.

### 1. Install dependencies

Clone this repository, open its root directory, and run:

```bash
npm run setup
```

This installs both the backend and frontend dependencies.

### 2. Configure the environment

Copy the environment templates:

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

<details>
<summary>Windows PowerShell</summary>

```powershell
Copy-Item backend/.env.example backend/.env
Copy-Item frontend/.env.example frontend/.env
```

</details>

Fill in the variables described in [Environment variables](#environment-variables). For local development, use:

```dotenv
# backend/.env
FRONTEND_URL=http://localhost:5173
PORT=5000

# frontend/.env
VITE_API_URL=http://localhost:5000
```

Keep `.env` files out of version control. The database password and service role key belong only in backend configuration.

### 3. Initialize Supabase

In the Supabase SQL Editor, run these files **in order**:

1. [`supabase/schema.sql`](supabase/schema.sql) — application tables, relationships, indexes, and views.
2. [`supabase/storage.sql`](supabase/storage.sql) — the image storage bucket.
3. [`supabase/seed.sql`](supabase/seed.sql) — sample accounts, catalog entries, and relationships.

Alternatively, after configuring `backend/.env`, initialize the schema and storage through the provided scripts:

```bash
npm run db:setup --prefix backend
npm run db:seed --prefix backend
```

Use either the SQL Editor workflow or the scripts. See [Sample data](#sample-data) for the imported content and account activation instructions.

### 4. Create an administrator

```bash
npm run admin:create --prefix backend
```

Enter a username and a password when prompted. Passwords must contain 4–128 characters. Users and companies can register through the application; administrators are created through this command.

### 5. Start the application

Run the backend and frontend in separate terminals from the repository root:

```bash
# Terminal 1
npm run dev:backend
```

```bash
# Terminal 2
npm run dev:frontend
```

| Service | Local address |
| --- | --- |
| Application | [http://localhost:5173](http://localhost:5173) |
| API health check | [http://localhost:5000/health](http://localhost:5000/health) |

## Environment variables

### Backend — `backend/.env`

| Variable | Required | Description |
| --- | --- | --- |
| `DATABASE_URL` | Yes | Supabase transaction pooler connection string, normally on port `6543`. URL-encode special characters in the database password. |
| `SUPABASE_URL` | Yes | Supabase project URL, for example `https://PROJECT_REF.supabase.co`. |
| `SUPABASE_SERVICE_ROLE_KEY` | Yes | Backend-only service role key used for image storage. Never expose it in a `VITE_` variable. |
| `SUPABASE_STORAGE_BUCKET` | Set explicitly | Image bucket name; use `mediaverse` to match the included setup. |
| `FRONTEND_URL` | Yes | Allowed frontend origin. Use `http://localhost:5173` locally and `https://media-verse.vercel.app` for this website. Multiple exact origins can be comma-separated. |
| `PORT` | Local development | API port; defaults to `5000`. |
| `SPOTIFY_CLIENT_ID` | Optional | Spotify credentials for server-side discovery. |
| `SPOTIFY_CLIENT_SECRET` | Optional | Spotify client secret; keep it on the backend. |
| `SPOTIFY_TRENDING_PLAYLIST_ID` | Optional | Playlist used for trending discovery. |
| `SPOTIFY_MOST_STREAMED_PLAYLIST_ID` | Optional | Playlist used for additional music discovery. |

The music catalog works without Spotify API credentials. Discovery falls back to the database catalog when the external service is unavailable.

### Frontend — `frontend/.env`

| Variable | Required | Description |
| --- | --- | --- |
| `VITE_API_URL` | Yes | Express API origin, such as `http://localhost:5000` or `https://YOUR_API.vercel.app`. Do not append `/api`. |

Vite includes frontend environment values at build time. Rebuild and redeploy the frontend after changing `VITE_API_URL`.

## Sample data

The Supabase seed preserves the original project data while adapting it to the current schema.

| Content | Records |
| --- | ---: |
| Movies, series, and anime | 109 |
| Companies | 69 |
| Cast and crew records | 196 |
| Merchandise products | 31 |
| Discussions | 80 |
| Reviews and ratings | 119 |
| News and updates | 46 |

The seed also includes account profiles, genres, watchlists, collaborations, and related records. The music catalog includes four sample tracks. Full import counts and migration notes are in [`supabase/seed-report.json`](supabase/seed-report.json).

### Demo user login

For the current demo, `login.password` stores the actual password as requested. All 11 imported dummy **User** accounts use **`1234`**, including `Siifu`, `AlexR`, `LaraC`, and `JohnDoe`. Select **User** on the login page.

Fresh installations receive these logins through `seed.sql`. To apply the same passwords to an existing installation, run [`supabase/demo-passwords.sql`](supabase/demo-passwords.sql) in the Supabase SQL Editor. This resets only the original imported users and signs those demo accounts out; other user accounts, companies, and administrators are preserved.

New registrations and account-password commands also store the entered password directly. Previously hashed accounts can still sign in with their existing password and convert to plaintext on successful login.

To assign a password to a sample company or change a user password manually:

```bash
# Sample company account
npm run account:password --prefix backend -- --role company --username company1

# Sample user account
npm run account:password --prefix backend -- --role user --username Siifu
```

The script prompts for a new password. To activate a different account, use its `user_name` from the Supabase Table Editor. These commands can also create an account when the username does not already exist.

### Maintain the catalog

Update media, products, companies, collaborators, and `music_catalog` records through Supabase's Table Editor or the available application screens. Use the current files in `supabase/` to initialize a deployment. The SQL files in `backend/DB/sqla/`, including the original `insert.sql`, are retained as migration sources rather than the deployment entry point.

## Deployment

The application uses **two Vercel projects** connected to the same repository and **one Supabase project**.

### 1. Deploy the API

Create a Vercel project with the following configuration:

| Setting | Value |
| --- | --- |
| Root Directory | `backend` |
| Runtime | Node.js 22 |
| Framework | Express; configuration is included in [`backend/vercel.json`](backend/vercel.json) |
| Environment | Required backend variables from [Environment variables](#environment-variables) |

Set `FRONTEND_URL=https://media-verse.vercel.app`, or use your own frontend origin for a separate deployment. After deploying, verify:

```text
https://YOUR_API.vercel.app/health
```

### 2. Deploy the frontend

Create a second Vercel project:

| Setting | Value |
| --- | --- |
| Root Directory | `frontend` |
| Framework | Vite |
| Build Command | `npm run build` |
| Output Directory | `dist` |
| Environment Variable | `VITE_API_URL=https://YOUR_API.vercel.app` |

The frontend configuration in [`frontend/vercel.json`](frontend/vercel.json) supports direct links and refreshes on application routes. Configure the frontend project to use **[media-verse.vercel.app](https://media-verse.vercel.app)** for this website. Forks should use their own assigned Vercel domain and update the backend's allowed origin accordingly.

### 3. Verify the deployment

Register and sign in, browse media, update a watchlist, post a review, and open a discussion. Test company image uploads and media publishing, administrator statistics, and a merchandise order and cancellation.

Images upload through the API to Supabase Storage. Supported formats are JPEG, PNG, WebP, and GIF, with a 2 MB limit. Public image reads are enabled; uploads require application authorization. Database tables have Row Level Security enabled, with application table access handled by the backend.

## Project structure

```text
MediaVerse/
├── frontend/
│   ├── public/                 # Favicon, manifest, and static assets
│   ├── src/
│   │   ├── component/
│   │   │   ├── navigation/     # Shared responsive navigation
│   │   │   ├── user/           # Discovery, music, collections, community, shopping
│   │   │   ├── company/        # Publishing and studio workspace
│   │   │   ├── admin/          # Administration and reporting
│   │   │   └── landingpage/    # Public website
│   │   └── lib/                # API client and cart utilities
│   ├── scripts/                # Browser layout and navigation checks
│   └── test/                   # Frontend tests
├── backend/
│   ├── routes/                 # Express API endpoints
│   ├── middleware/             # Authentication and authorization
│   ├── lib/                    # Password, session, upload, and transaction helpers
│   ├── scripts/                # Database setup, seeding, and account tools
│   ├── test/                   # API tests and isolated browser fixtures
│   └── DB/sqla/                # Original SQL migration sources
├── supabase/                   # Current schema, storage setup, and seed
├── docs/images/                # README logo and application screenshots
└── package.json                # Root development commands
```

## Development and testing

Run these commands from the repository root:

| Command | Purpose |
| --- | --- |
| `npm run setup` | Install frontend and backend dependencies. |
| `npm run dev:frontend` | Start Vite's development server. |
| `npm run dev:backend` | Start the API with Node's file watcher. |
| `npm run build` | Create the production frontend in `frontend/dist/`. |
| `npm test` | Run backend integration tests and frontend cart tests. |
| `npm run test:responsive` | Build the frontend and run browser layout and interaction checks. |

Backend tests use an isolated PostgreSQL-compatible engine and mocked storage. They cover schema and seed imports, authentication, authorization, discovery, publishing, reviews, and transactional orders. The test suite does not write to your Supabase project.

The responsive browser checks visit all 39 application pages at widths of **320, 390, 768, 1024, and 1440 pixels**. They also exercise navigation, notifications, watchlist tabs, discussion details, editable profiles, and review dialogs. Chrome or Chromium and the backend development dependencies are required.

Set `BROWSER_PATH` if the browser executable is not detected automatically. Optional settings include `RESPONSIVE_WIDTHS`, `RESPONSIVE_SCREENSHOTS=1`, and `RESPONSIVE_NAV_ONLY=1`. Results are written to `.tmp/responsive-report.json`. See the [frontend guide](frontend/README.md) for additional details.

## Contributing

1. Create a branch for a focused change.
2. Follow the existing frontend, API, and database conventions.
3. Update configuration examples and documentation when behavior changes.
4. Run `npm test` and `npm run build`; run the responsive checks for interface changes.
5. Open a pull request describing the problem, implementation, and validation.

For bug reports, include the affected page, account type, reproduction steps, and relevant browser or server errors. Include screen size and a screenshot for layout issues. Exclude credentials and private account data.

## Troubleshooting

| Problem | What to check |
| --- | --- |
| Database connection fails | Copy the transaction pooler URI again, confirm its password, and URL-encode special characters. |
| `SELF_SIGNED_CERT_IN_CHAIN` when connecting to Supabase | Deploy the latest backend, which includes Supabase's public database CA and verifies the server certificate. The certificate source and renewal details are in `backend/certs/README.md`. |
| API requests are blocked | Confirm that `FRONTEND_URL` includes the exact frontend origin, including its scheme. |
| Images fail to upload | Check the service role key, bucket name, file format, and 2 MB limit. |
| Dummy users cannot sign in with `1234` | Deploy the latest backend and run `supabase/demo-passwords.sql` for an existing database. Company/admin passwords can be assigned with `account:password`. |
| Frontend calls the wrong API | Update `VITE_API_URL`, then rebuild and redeploy the frontend. |
| An application route fails on refresh | Check that the frontend deploy includes `frontend/vercel.json`. |
| Responsive checks cannot start | Confirm Chrome / Chromium is installed and local ports `5300` and `9223` are available. |

---

<p align="center">
  <strong>MediaVerse</strong><br>
  Discover your next favorite.<br>
  <a href="https://media-verse.vercel.app">media-verse.vercel.app</a>
</p>
