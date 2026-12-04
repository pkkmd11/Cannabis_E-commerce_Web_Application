# Deployment Guide

This guide covers the production build, required configuration, database preparation, and admin access for the Cannabis E-commerce Web Application.

## Requirements

- Node.js 20.11 or later and npm 9 or later (the lockfile uses format version 3).
- A reachable PostgreSQL database.
- A Cloudflare R2 bucket and server-side API credentials for media features.

## Configure the environment

Set these values in your hosting provider's secret manager. For local work, copy `env.example` to `.env`; do not commit `.env`.

| Variable | Purpose |
| --- | --- |
| `NEW_PG_DATABASE_URL` | Preferred PostgreSQL connection; overrides `DATABASE_URL` when set. |
| `DATABASE_URL` | Fallback PostgreSQL connection string. |
| `R2_ACCOUNT_ID` | Cloudflare account identifier. |
| `R2_ACCESS_KEY_ID` | R2 access key used by the server. |
| `R2_SECRET_ACCESS_KEY` | R2 secret key used by the server. |
| `R2_BUCKET_NAME` | Name of the R2 bucket. |
| `R2_PUBLIC_DOMAIN` | Public base URL used when generating media links. |
| `NODE_ENV` | Set to `production` for the production server. |
| `PORT` | Optional HTTP port; defaults to `5000`. |

Set one database URL for normal operation. If both database variables are set, `NEW_PG_DATABASE_URL` takes precedence. The public R2 URL must match the hostname configured to serve the bucket's media. Keep API credentials private and grant only the access required by the application.

`server/config.ts` also reads optional old/new Supabase integration variables (`NEW_SUPABASE_URL`, `NEW_SUPABASE_SERVICE_ROLE_KEY`, `OLD_SUPABASE_URL`, and `OLD_SUPABASE_SERVICE_ROLE_KEY`, with the older `OLD_SUPABASE_URL_SERVICE_ROLE_KEY` alias). The current application has no active consumers for these values. A separate object-storage helper reads `PUBLIC_OBJECT_SEARCH_PATHS` and `PRIVATE_OBJECT_DIR`, but the current upload route uses Cloudflare R2 instead. These settings are not required for a standard deployment.

## Configure Cloudflare R2 media

The current upload flow uses Cloudflare R2. Create the bucket named by `R2_BUCKET_NAME`, configure a server-side R2 API token with the object access needed by the application, and set `R2_PUBLIC_DOMAIN` to the public hostname that serves those objects. Keep the account and API credentials in the deployment secret manager. After deployment, verify an uploaded product asset can be fetched through the configured public hostname.

## Prepare the database

Use a dedicated database for development and testing. `npm run db:push` applies the Drizzle schema to the database selected by `NEW_PG_DATABASE_URL` (preferred) or `DATABASE_URL`. Limit this command to new or development databases. The repository has no checked-in migration history or production migration command; do not use `db:push` as a production deployment step. Production schema changes need a separately reviewed and backed-up migration procedure.

The production server checks database readiness at startup but does not create an admin account. There is no public sign-up endpoint, first-admin command, or account-creation API. The legacy seed routine is not called by normal startup and is not a supported production provisioning path. This repository does not document a safe first-account procedure; obtain one from the project owner before deployment.

## Build and run

From the repository root, install dependencies, build, and start the production server:

```bash
npm ci
npm run build
npm start
```

The production Express server serves the built frontend and API from the same process. It listens on `0.0.0.0` using the configured `PORT` (default `5000`); configure the hosting platform to route public HTTP traffic to that port. The development command `npm run dev` is not the production start command.

### Replit Autoscale

The current Replit workspace uses Autoscale with `npm run build` as the build command and `npm run start` as the run command. `npm start` in the commands above invokes the same package script. For other hosts, use the same build and start scripts and route traffic to the configured `PORT`.

## Pre-deployment checklist

- [ ] Production secrets are configured outside the repository.
- [ ] `NEW_PG_DATABASE_URL` or `DATABASE_URL` points to the intended production database; if both are set, `NEW_PG_DATABASE_URL` takes precedence.
- [ ] The database schema is prepared for the deployed version using a reviewed production migration procedure; do not use `db:push` for production.
- [ ] A verified database backup is available before any production schema change.
- [ ] R2 credentials, bucket name, and public media hostname are correct.
- [ ] The project owner has arranged a secure first-admin provisioning procedure; this repository does not provide one.
- [ ] `npm run check` passes and the production build starts successfully.

## Troubleshooting

- **Database connection fails:** Check that `NEW_PG_DATABASE_URL` or `DATABASE_URL` is set in the deployment environment and that the database is reachable. If both are set, `NEW_PG_DATABASE_URL` is used. Do not include either value in logs or support requests.
- **Media upload or display fails:** Confirm the R2 server credentials, bucket name, and public hostname. Check that the hostname serves the bucket objects expected by the application.
- **Admin login fails:** Confirm an admin account exists in the configured database and use its current credentials. The application does not create the account automatically.

For local development commands, see the [README](README.md).
