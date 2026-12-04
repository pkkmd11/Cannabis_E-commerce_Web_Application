# Deployment Guide

This guide covers the production build, required configuration, database preparation, and admin access for the Cannabis E-commerce Web Application.

## Requirements

- Node.js 18 or later and npm 8 or later.
- A reachable PostgreSQL database.
- A Cloudflare R2 bucket and server-side API credentials for media features.

## Configure the environment

Set these values in your hosting provider's secret manager. For local work, copy `env.example` to `.env`; do not commit `.env`.

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection string. |
| `R2_ACCOUNT_ID` | Cloudflare account identifier. |
| `R2_ACCESS_KEY_ID` | R2 access key used by the server. |
| `R2_SECRET_ACCESS_KEY` | R2 secret key used by the server. |
| `R2_BUCKET_NAME` | Name of the R2 bucket. |
| `R2_PUBLIC_DOMAIN` | Public base URL used when generating media links. |
| `NODE_ENV` | Set to `production` for the production server. |
| `PORT` | Optional HTTP port; defaults to `5000`. |

The public R2 URL must match the hostname configured to serve the bucket's media. Keep API credentials private and grant only the access required by the application.

## Prepare the database

Use a dedicated database for development and testing. `npm run db:push` applies the Drizzle schema to the database selected by `DATABASE_URL`; inspect the proposed changes before running it against an existing database, and do not run it against production without an explicit review and backup plan.

The production server checks database readiness at startup. The server does not create an admin account during startup. Make sure a legitimate admin account has been provisioned through a trusted, project-approved process before expecting admin login to work. There is no public sign-up endpoint; do not use or publish `admin` / `admin` as default credentials.

## Build and run

From the repository root, install dependencies, build, and start the production server:

```bash
npm ci
npm run build
npm start
```

The production Express server serves the built frontend and API from the same process. It listens on `0.0.0.0` using the configured `PORT` (default `5000`); configure the hosting platform to route public HTTP traffic to that port. The development command `npm run dev` is not the production start command.

## Pre-deployment checklist

- [ ] Production secrets are configured outside the repository.
- [ ] `DATABASE_URL` points to the intended production database.
- [ ] The database schema is reviewed and prepared for the deployed application version.
- [ ] R2 credentials, bucket name, and public media hostname are correct.
- [ ] An admin account is provisioned through a trusted process; no default login is assumed.
- [ ] `npm run check` passes and the production build starts successfully.

## Troubleshooting

- **Database connection fails:** Check that `DATABASE_URL` is set in the deployment environment and that the database is reachable. Do not include its value in logs or support requests.
- **Media upload or display fails:** Confirm the R2 server credentials, bucket name, and public hostname. Check that the hostname serves the bucket objects expected by the application.
- **Admin login fails:** Confirm an admin account exists in the configured database and use its current credentials. The application does not create the account automatically.

For local development commands, see the [README](README.md).
