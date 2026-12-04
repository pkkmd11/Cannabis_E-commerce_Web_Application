# Cannabis E-commerce Web Application

A bilingual (English and Myanmar) storefront and admin application for managing a product catalog, site content, and customer contact channels.

## Features

- English and Myanmar storefront content.
- Product catalog with categories, availability, images, and video galleries.
- Admin tools for products, categories, FAQs, contact channels, and site content.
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

The admin interface is available at `/admin`. There is no public sign-up or first-admin bootstrap command or endpoint. Normal production startup does not invoke the legacy seed routine, so a new database will not receive an admin account automatically. This repository does not provide a documented safe provisioning procedure; obtain one from the project owner before deployment. After an account is provisioned, Admin Settings can update its credentials.

## Common commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the local development server. |
| `npm run check` | Run TypeScript, PWA, and database-configuration checks. |
| `npm run test:e2e` | Run the Playwright end-to-end suite. |
| `npm run build` | Build the frontend and production server bundle. |
| `npm start` | Start the production server after a build. |
| `npm run db:push` | Apply the Drizzle schema to the configured database. |

## Documentation

- [Deployment guide](DEPLOYMENT.md)
- [Contributing guide](CONTRIBUTING.md)

## License

MIT. See [LICENSE](LICENSE).
