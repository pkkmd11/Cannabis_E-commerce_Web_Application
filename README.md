# Cannabis E-commerce Web Application

A bilingual (English and Myanmar) product catalog with contact-based customer inquiries and an admin panel for supported management tasks.

## Features

- English and Myanmar storefront content.
- Product catalog with categories, availability, images, and video galleries.
- Admin tools currently support product and category management, FAQs, contact channels, and account settings.
- Cloudflare R2 integration for uploaded media.
- Responsive web interface built with React and TypeScript.

## Technology

- Frontend: React, TypeScript, Vite, Tailwind CSS, and shadcn/ui.
- Backend: Node.js, Express, and TypeScript.
- Database: PostgreSQL, with Supabase supported; Drizzle ORM.
- Media storage: Cloudflare R2 (S3-compatible).

## Requirements

- Node.js 20.11 or later and npm 9 or later (the lockfile uses format version 3).
- A PostgreSQL database for local development (Supabase is supported).
- A Cloudflare R2 bucket for media upload and delivery features.

## Local development

1. Clone the repository and install the locked dependencies:

   ```bash
   git clone https://github.com/pkkmd11/Cannabis_E-commerce_Web_Application.git
   cd Cannabis_E-commerce_Web_Application
   npm ci
   ```

2. Create a local environment file and add your development credentials:

   ```bash
   cp env.example .env
   ```

   See [Environment variables](#environment-variables). Never commit `.env` or paste credentials into issues or pull requests.

3. For a new development database, apply the schema and start the app:

   ```bash
   npm run db:push
   npm run dev
   ```

   Open `http://localhost:5000`. Use a dedicated development database; review schema changes before applying them to any existing or production database.

## Environment variables

| Variable | Purpose |
| --- | --- |
| `NEW_PG_DATABASE_URL` | Preferred PostgreSQL connection; overrides `DATABASE_URL` when set. |
| `DATABASE_URL` | Fallback PostgreSQL connection string. |
| `R2_ACCOUNT_ID` | Cloudflare account identifier for R2. |
| `R2_ACCESS_KEY_ID` | R2 access key used by the server. |
| `R2_SECRET_ACCESS_KEY` | R2 secret key used by the server. |
| `R2_BUCKET_NAME` | Name of the media bucket. |
| `R2_PUBLIC_DOMAIN` | Public base URL used for media links. |
| `NODE_ENV` | Runtime mode; use `production` for production builds. |
| `PORT` | HTTP port; defaults to `5000` when unset. |

Set `NEW_PG_DATABASE_URL` or `DATABASE_URL` for the database; if both are set, `NEW_PG_DATABASE_URL` takes precedence. Use a secret manager for deployment credentials. The values in `env.example` are placeholders only. See the [deployment guide](DEPLOYMENT.md) for optional legacy settings that are not required by the current R2-backed app.

## Admin access

The admin interface is available at `/admin`. There is no public sign-up or first-admin bootstrap command or endpoint. Normal production startup does not invoke the legacy seed routine, so a new database will not receive an admin account automatically. This repository does not provide a documented safe provisioning procedure; obtain one from the project owner before deployment. After an account is provisioned, Admin Settings can update its credentials. The sidebar also shows Content and Media entries, but those views are not wired to working pages in the current admin screen.

## Current limitations

- Customer inquiries are contact-based. The app does not implement a cart, checkout, payment processing, or order records.
- The admin screen supports products, categories, FAQs, contacts, and account settings. Its Content and Media sidebar entries do not currently open implemented views.
- There is no public sign-up or first-admin bootstrap command. An operator must arrange initial account provisioning before admin access is available.
- The repository has no checked-in migration history or production migration command. Use `npm run db:push` only for a new or development database; production schema changes need a separately reviewed migration and backup procedure.

## Available npm scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the local development server. |
| `npm run build` | Build the frontend and production server bundle. |
| `npm start` | Start the production server after a build. |
| `npm run check` | Run TypeScript, PWA, and database-configuration checks. |
| `npm run check:pwa` | Run PWA asset checks and their tests. |
| `npm run test:pwa` | Run PWA icon tests. |
| `npm run test:database-config` | Run database configuration and readiness tests. |
| `npm run test:e2e` | Run the Playwright end-to-end suite. |
| `npm run db:push` | Apply the Drizzle schema; development databases only. |

## Documentation

- [Deployment guide](DEPLOYMENT.md)
- [Contributing guide](CONTRIBUTING.md)

## License

MIT. See [LICENSE](LICENSE).
