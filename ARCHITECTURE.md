# DeeDo ZeeYo Architecture

> This document describes the code currently in this repository. It is a static
> architecture review, not a penetration test or a claim that every documented
> feature is active. Environment variable names are listed where useful; secret
> values are intentionally omitted.

## 1. Executive System Overview

DeeDo ZeeYo is a bilingual (English and Myanmar) product-catalog storefront with
a small admin interface. Shoppers browse active products and contact the
business through configured messaging links. The repository does **not** contain
a cart, payment checkout, order database, or transactional order API.

The main user groups are:

- **Shoppers:** browse products, filter by database-backed category, view product
  details, share product links, and contact the store.
- **Admin operator:** manage products, categories, FAQs, contact links, and
  account credentials through `/admin`.

The principal runtime components are:

```mermaid
flowchart TD
  Browser[React storefront and admin]
  Express[Express server on PORT]
  Routes[Modular REST route handlers]
  Storage[DbStorage / IStorage]
  Drizzle[Drizzle ORM]
  Postgres[(PostgreSQL)]
  R2[Cloudflare R2]
  Analytics[Publishing-provided Umami tracker]

  Browser -->|same-origin /api requests| Express
  Express --> Routes
  Routes --> Storage
  Storage --> Drizzle
  Drizzle --> Postgres
  Browser -->|multipart POST /api/upload| Express
  Express -->|S3 PutObject| R2
  Browser -. optional custom events .-> Analytics
```

The browser app is served by the same Express process. In development,
`server/vite.ts` runs Vite in middleware mode. In production, the server serves
`dist/public` and returns the SPA entry point for client routes.

## 2. Project Structure

The following tree covers application code and the files that affect its normal
build or runtime. Generated folders and dependency internals are omitted.

```text
.
├── client/
│   ├── index.html                  # HTML metadata, analytics tag, PWA links
│   ├── public/
│   │   ├── site.webmanifest        # PWA install metadata
│   │   ├── favicon.ico
│   │   ├── deedozeeyo-logo.png
│   │   ├── og-image.jpg
│   │   └── icons/                  # favicon, Apple, Android, maskable PNGs
│   └── src/
│       ├── App.tsx                 # Query providers and Wouter routes
│       ├── main.tsx                # React root and service-worker registration
│       ├── assets/                 # Bundled storefront artwork
│       ├── components/
│       │   ├── ui/                 # Radix/Shadcn-style shared primitives
│       │   ├── BrandCard.tsx
│       │   ├── MarketplaceNav.tsx
│       │   ├── ProductCard.tsx
│       │   ├── ProductDetailModal.tsx
│       │   ├── ProductForm.tsx
│       │   ├── ObjectUploader.tsx
│       │   ├── AdminSidebar.tsx
│       │   ├── AdminSettings.tsx
│       │   ├── ContactManagement.tsx
│       │   ├── FaqForm.tsx / FaqTable.tsx
│       │   ├── ProductManagement.tsx components (in pages/admin)
│       │   ├── Header.tsx          # Legacy header; active home uses MarketplaceNav
│       │   ├── Footer.tsx
│       │   └── ShareCardPreview.tsx
│       ├── hooks/                  # TanStack Query hooks and UI hooks
│       ├── lib/                    # Query client, analytics, share-image helpers
│       ├── pages/
│       │   ├── home.tsx            # Storefront and product-detail route behavior
│       │   ├── admin.tsx           # Admin page shell and section dispatch
│       │   ├── admin/              # Dashboard and management pages
│       │   └── not-found.tsx
│       ├── types/index.ts
│       └── index.css
├── server/
│   ├── index.ts                    # Express bootstrap and middleware
│   ├── routes.ts                   # Registers route modules
│   ├── routes/                     # Auth, product, category, FAQ, etc.
│   ├── storage.ts                  # IStorage, MemStorage, DbStorage
│   ├── database.ts                 # PostgreSQL and Drizzle connection
│   ├── config.ts                   # dotenv-backed environment names
│   ├── seed.ts                     # Optional sample-data seeding function
│   ├── r2-client.ts                # Active Cloudflare R2 S3 client
│   ├── objectStorage.ts            # Separate Replit/GCS helper, not route-wired
│   ├── objectAcl.ts                # ACL helper, not route-wired
│   ├── siteMetadata.ts             # Crawler-visible metadata replacement
│   └── vite.ts                     # Development Vite and production static serving
├── shared/
│   ├── schema.ts                   # Drizzle tables, Zod insert schemas, types
│   └── siteMetadata.ts             # Shared defaults and safe image URL helper
├── scripts/
│   ├── check-pwa-icons.js
│   └── check-pwa-icons.test.js
├── tests/e2e/marketplace-navigation.spec.ts
├── artifacts/mockup-sandbox/       # Separate design-preview artifact
├── archive/logs/                   # Archived logs; not runtime application code
├── attached_assets/                # Uploaded/source assets; not a source module
├── .replit                          # Replit workflows and Autoscale build/run
├── drizzle.config.ts
├── package.json / package-lock.json
├── vite.config.ts
└── tsconfig.json
```

### Folder relationships

| Folder | Purpose and dependencies | Data flow |
|---|---|---|
| `client/src/pages` | Route-level React pages; uses components and hooks. | Page state and user actions call hooks or local handlers. |
| `client/src/components` | Storefront/admin features plus shared UI primitives. | Receives page data and callbacks; does not own server persistence. |
| `client/src/hooks` | TanStack Query wrappers for `/api/*`. | Fetches JSON and invalidates query keys after mutations. |
| `client/src/lib` | Query configuration, analytics wrapper, and share-image helpers. | Shared client utilities consumed by pages/components. |
| `server/routes` | Express endpoint definitions and input validation. | Request → storage method or R2 upload → JSON/HTML response. |
| `server` | Runtime bootstrap, database adapter, storage, upload clients, static serving. | Connects HTTP routes to PostgreSQL and object storage. |
| `shared` | Database schema and types imported by both client and server. | Defines data shapes used by forms, routes, storage, and queries. |
| `scripts` | PWA asset validation and regression tests. | Runs during `npm run build` through `check:pwa`. |
| `tests/e2e` | Playwright browser-level marketplace navigation tests. | Exercises rendered page behavior against the running app. |
| `artifacts/mockup-sandbox` | Isolated UI/design preview artifact. | Separate workflow; not imported by the main storefront. |

## 3. File-by-File Map of Important Files

| File | Purpose / exports | Used by and dependencies | Change impact / risk |
|---|---|---|---|
| `client/src/main.tsx` | Mounts React and registers the PWA service worker with immediate update registration. | Loads `App`, CSS, `virtual:pwa-register`. | High: affects every route and offline/update behavior. |
| `client/src/App.tsx` | Wraps the app in `QueryClientProvider`, tooltip/toast providers, and Wouter routes. | Routes `/`, `/products/:productId`, `/admin`, then not-found. | High: routing/provider changes affect all pages. |
| `client/src/pages/home.tsx` | Storefront state, category/product queries, section content, contact actions, and product-detail route state. | Uses `MarketplaceNav`, `BrandCard`, hooks, `ProductCard`, `ProductDetailModal`. | High: core shopper flows and analytics. |
| `client/src/components/MarketplaceNav.tsx` | Sticky 48px nav, section links, responsive popover, logo-to-top button, language and login actions. | Receives language/admin callbacks; emits `section_navigated`. | Medium: navigation IDs must match section IDs in `home.tsx`. |
| `client/src/components/BrandCard.tsx` | Store branding and active database category chips. | Receives categories, selected slug, language and selection callback from `home.tsx`. | Medium: prop contract is required; missing category props caused a prior render crash. |
| `client/src/components/ProductCard.tsx` | Product tile, localized labels, category badge and stock badge. | Uses product props and `useCategories()`. | Medium: category slug/label changes affect every card. |
| `client/src/components/ProductDetailModal.tsx` | Product media/details, category label, contact links, share/copy behavior. | Uses contact/category hooks and `trackEvent`. | Medium: share and order-contact flow. |
| `client/src/components/ProductForm.tsx` | Product create/edit form with bilingual fields, category selection and image/video upload. | Uses React Hook Form, Zod, `ObjectUploader`, and admin callbacks. | High: form payload must stay aligned with `insertProductSchema`. |
| `client/src/components/ObjectUploader.tsx` | Client image optimization, validation, retry loop and multipart upload. | Calls `POST /api/upload`; callback passes returned URLs to product/contact forms. | High: must match upload route limits and R2 URL behavior. |
| `client/src/pages/admin.tsx` | Client-side admin page gate, query hooks, mutation callbacks and section rendering. | Uses `AdminSidebar`, management pages and `AdminSettings`. | High: authentication UX and all admin data operations. |
| `client/src/components/AdminSidebar.tsx` | Navigation labels for Dashboard, Products, Categories, Media, Content, Contacts, FAQ and Settings. | Calls `onSectionChange` in `admin.tsx`. | Medium: a menu item needs a matching case in `admin.tsx`. |
| `client/src/components/AdminSettings.tsx` | Admin username/password change form. | Sends credentials to `/api/admin/update-credentials`; stores username in `sessionStorage`. | High: authentication behavior and sensitive form fields. |
| `client/src/pages/admin/ProductManagement.tsx` | Product list and create/edit/delete UI. | Uses `ProductForm` and page-level callbacks. | High: product API/schema contract. |
| `client/src/pages/admin/CategoryManagement.tsx` | Category CRUD interface. | Uses category query/mutation hooks. | Medium: category slug is also stored on products as text. |
| `client/src/pages/admin/FaqManagement.tsx` | FAQ list and CRUD orchestration. | Uses `FaqForm`, `FaqTable`, FAQ hooks. | Medium: FAQ ordering and bilingual JSON shape. |
| `client/src/components/ContactManagement.tsx` | Messaging link and QR-code management. | Uses `ObjectUploader` and contact update callback. | Medium: contact platform keys must match storefront rendering. |
| `client/src/hooks/useProducts.ts` | Product list/detail queries and CRUD mutations. | Calls `/api/products`; invalidates product query keys. | High: cache keys and server payloads must stay synchronized. |
| `client/src/hooks/useCategories.ts` | Public and admin category queries plus CRUD mutations. | Calls `/api/categories` endpoints. | High: category changes affect cards, filters and product forms. |
| `client/src/hooks/useFaq.ts`, `useContacts.ts` | FAQ/contact fetch and mutation hooks. | Calls `/api/faq` and `/api/contacts`. | Medium: query invalidation drives admin refresh. |
| `client/src/lib/queryClient.ts` | Shared fetch helpers and TanStack Query defaults. | Uses same-origin fetch and `credentials: include`; retries are disabled. | High: affects all API error and cache behavior. |
| `client/src/lib/analytics.ts` | Best-effort `window.umami?.track(name, data)` wrapper. | Called from nav, storefront and detail modal. | Low/medium: failures are intentionally swallowed. |
| `client/index.html` | HTML shell, GA tag, metadata placeholders, favicon/Apple-touch/manifest links. | Transformed by `server/siteMetadata.ts`; loaded by Vite/server. | High: SEO, analytics and install metadata. |
| `shared/schema.ts` | Seven PostgreSQL table definitions, Zod insert schemas and inferred types. | Imported by server storage/routes and client forms/hooks. | Very high: schema edits cascade across DB, APIs and forms. |
| `shared/siteMetadata.ts` | Default site metadata and HTTPS-only logo URL normalization. | Used by server metadata rendering. | Medium: affects product and home-page link previews. |
| `server/index.ts` | Express setup, API logging, category bootstrap, route registration, error handler and listen. | Starts the app; chooses Vite or static serving by environment. | Very high: runtime entry and request middleware. |
| `server/routes.ts` | Registers the eight route modules and creates the HTTP server. | Called by `server/index.ts`. | High: missing registration makes an entire API module unreachable. |
| `server/routes/*.ts` | Request parsing, endpoint behavior and storage calls. | Registered by `server/routes.ts`. | High for write routes; keep endpoint contracts synchronized with hooks. |
| `server/storage.ts` | `IStorage`, `MemStorage` and `DbStorage` implementations. | Route modules call the exported `storage`. | Very high: all persistence behavior and fallback selection. |
| `server/database.ts` | Postgres.js connection wrapped in Drizzle with `shared/schema.ts`. | Imported by `storage.ts` and `seed.ts`. | Very high: database URL selection and connection availability. |
| `server/seed.ts` | Optional sample products, FAQs, contacts and administrator seeding. | Exports `seedDatabase()`; current `server/index.ts` imports but does not invoke it. | High: do not assume sample data or starter account is created at boot. |
| `server/r2-client.ts` | Lazily creates an AWS S3-compatible Cloudflare R2 client and uploads objects. | Used by `server/routes/upload.routes.ts`. | High: upload availability and public URL generation. |
| `server/objectStorage.ts`, `server/objectAcl.ts` | Separate Replit/GCS object helper and ACL concepts. | No active route or application import currently uses this path. | High if activated: `objectStorage.ts` contains inline permissive/no-op ACL stubs. |
| `server/siteMetadata.ts` | Escapes and fills site title, description, Open Graph and Twitter placeholders. | Called by `server/vite.ts` and product HTML route. | Medium: impacts crawlers and shared product cards. |
| `server/vite.ts` | Vite dev middleware, metadata injection and production static/SPA fallback. | Called after API registration in `server/index.ts`. | High: route ordering and deep-link behavior. |
| `vite.config.ts`, `drizzle.config.ts`, `.replit` | Build/PWA settings, schema push target, Replit workflow/deployment settings. | Used by Vite, Drizzle Kit and Replit. | High: affects build, installability and deployment startup. |
| `scripts/check-pwa-icons.js` and `.test.js` | Validates favicon, Apple touch icon, web manifest references and PNG files. | `npm run build` runs `npm run check:pwa`. | Medium: update fixtures when PWA metadata changes. |
| `tests/e2e/marketplace-navigation.spec.ts` | Chromium tests for desktop/mobile navigation, scroll position, logo and favicon. | Run with `npm run test:e2e`. | Medium: keep assertions aligned with actual page structure. |

## 4. Frontend Architecture

### Routing and component hierarchy

Wouter routes in `client/src/App.tsx` are:

| Route | Page | Behavior |
|---|---|---|
| `/` | `HomePage` | Storefront, product catalog, contact/how-to-order content and FAQ. |
| `/products/:productId` | `HomePage` | Same page shell; reads the route parameter and opens the selected product detail. |
| `/admin` | `AdminPage` | Admin area; unauthenticated browser state redirects to `/`. |
| fallback | `NotFound` | Unknown client-side path. |

The main page flow is:

```mermaid
flowchart TD
  Action[Shopper action]
  Page[HomePage]
  Component[BrandCard / ProductCard / ProductDetailModal]
  Hook[TanStack Query hook]
  API[Same-origin Express API]
  Storage[DbStorage]
  DB[(PostgreSQL)]

  Action --> Page --> Component
  Component --> Hook --> API --> Storage --> DB
  DB --> Storage --> API --> Hook --> Component
```

`QueryClientProvider` is the app-wide server-state provider. `queryClient` uses
same-origin URLs, disables retries and window-focus refetching, and sets an
infinite `staleTime`. Mutations explicitly invalidate the affected query-key
prefix. There is no Redux or Zustand store in the active app; local view state
uses React state/hooks.

`home.tsx` keeps language and selected category locally. Categories, products,
contacts and FAQs are server state. The active category chips render in
`BrandCard`; the product grid uses the current category query. There is no
search input in the active home page at this snapshot.

### User actions and data sources

- Category click → `handleCategoryChange` → `trackEvent("category_selected")`
  → `useProducts(selectedQuality)` → `GET /api/products?quality=...`.
- Product click → Wouter route `/products/:productId` → `useProduct(id)` and
  `ProductDetailModal`; the server also returns crawler-specific HTML metadata
  at that product URL.
- Contact/order action → contact data from `GET /api/contacts` → external
  messaging URL; no checkout or payment API is involved.
- FAQ content → `GET /api/faq`; only active items are returned by the DB
  storage implementation.
- Language change → local language state and `language_changed` event.

## 5. Admin Panel Architecture

`AdminPage` is a single page shell with a `Dashboard`, a sidebar, and a
`renderContent()` switch. It loads products, FAQs, categories and contacts
through client hooks and passes mutation callbacks to feature components.

The sidebar currently lists Dashboard, Products, Categories, Media, Content,
Contacts, FAQ Management and Settings. In `admin.tsx`, explicit render cases
exist for Dashboard, Products, Categories, Contacts, FAQ and Settings. The
`media` and `content` IDs currently fall through to the Dashboard case; do not
assume those labels correspond to implemented modules.

| Admin area | Active UI | Data/API |
|---|---|---|
| Dashboard | `client/src/pages/admin/Dashboard.tsx` | Receives product list. |
| Products | `ProductManagement.tsx`, `ProductForm.tsx` | `/api/products`; uploads through `/api/upload`. |
| Categories | `CategoryManagement.tsx` | `/api/categories/all` and category mutations. |
| Contacts | `ContactManagement.tsx` | `/api/contacts`; QR images use the common uploader. |
| FAQ | `FaqManagement.tsx`, `FaqForm.tsx`, `FaqTable.tsx` | `/api/faq`. |
| Settings | `AdminSettings.tsx` | Admin username/password form only. |
| Content / Media | Sidebar entries exist; no active render case is present. | No working content editor/media library flow is wired in `AdminPage`. |

`site_content` and `/api/content` exist, but the active homepage does not fetch
that API and the server exposes no content write endpoint. The About text is
rendered directly in `home.tsx`. Site settings endpoints exist, but the current
`AdminSettings` component does not edit branding fields.

## 6. Backend Architecture

`server/index.ts` creates the Express app, installs JSON and URL-encoded body
parsers, logs API responses, bootstraps the categories table, registers route
modules, installs the error handler, and selects development or production
frontend serving. It binds to `0.0.0.0` on `PORT` (default `5000`).

`server/routes.ts` registers:

1. `product.routes.ts`
2. `auth.routes.ts`
3. `faq.routes.ts`
4. `contact.routes.ts`
5. `content.routes.ts`
6. `settings.routes.ts`
7. `upload.routes.ts`
8. `category.routes.ts`

Route handlers call the `storage` interface for SQL-backed records. Product,
FAQ, category and site-setting routes use shared Zod schemas in varying
coverage; contact updates validate a partial contact schema. Errors are
generally caught per route and returned as JSON. The global error handler sends
an error response and then rethrows the error, which should be reviewed before
relying on it for production error recovery.

### Endpoint and dependency map

The table lists the current server registrations. **No route-level admin
authorization middleware is registered for the write endpoints.**

| Method | Route | Handler | Storage / external action | Auth in current code |
|---|---|---|---|---|
| `GET` | `/products/:id` | `product.routes.ts` | Reads active product and generates crawler-visible HTML metadata. | Public |
| `GET` | `/api/products` | `product.routes.ts` | `storage.getProducts(quality)` → `products`. | Public |
| `GET` | `/api/products/:id` | `product.routes.ts` | `storage.getProduct(id)` → `products`; rejects missing/inactive. | Public |
| `POST` | `/api/products` | `product.routes.ts` | Validates `insertProductSchema`; inserts product. | **No guard** |
| `PUT` | `/api/products/:id` | `product.routes.ts` | Partial product validation; updates product. | **No guard** |
| `DELETE` | `/api/products/:id` | `product.routes.ts` | Deletes product row. | **No guard** |
| `POST` | `/api/admin/login` | `auth.routes.ts` | Looks up user and compares password with bcrypt. | Public login |
| `POST` | `/api/admin/update-credentials` | `auth.routes.ts` | Requires current username/password, then updates bcrypt hash and/or username. | Current credentials checked; no session required |
| `GET` | `/api/categories` | `category.routes.ts` | `storage.getCategories()` → active categories ordered by `order`. | Public |
| `GET` | `/api/categories/all` | `category.routes.ts` | `storage.getAllCategories()` → all categories. | **No guard** |
| `POST` | `/api/categories` | `category.routes.ts` | May derive slug from English name, validates, inserts. | **No guard** |
| `PUT` | `/api/categories/:id` | `category.routes.ts` | Updates category from request body. | **No guard** |
| `DELETE` | `/api/categories/:id` | `category.routes.ts` | Deletes category row. | **No guard** |
| `GET` | `/api/contacts` | `contact.routes.ts` | Returns active contact records. | Public |
| `PUT` | `/api/contacts/:platform` | `contact.routes.ts` | Partial validation, then replaces/merges one platform record. | **No guard** |
| `GET` | `/api/content` | `content.routes.ts` | `storage.getSiteContent()` → `site_content`. | Public |
| `GET` | `/api/content/:section` | `content.routes.ts` | Reads one section; 404 when absent. | Public |
| `GET` | `/api/faq` | `faq.routes.ts` | Returns active FAQ items ordered by `order`. | Public |
| `POST` | `/api/faq` | `faq.routes.ts` | Validates and inserts FAQ item. | **No guard** |
| `PUT` | `/api/faq/:id` | `faq.routes.ts` | Partial validation and update. | **No guard** |
| `DELETE` | `/api/faq/:id` | `faq.routes.ts` | Deletes FAQ row. | **No guard** |
| `GET` | `/api/settings` | `settings.routes.ts` | Reads first site settings row, creating defaults if absent. | Public |
| `PUT` | `/api/settings` | `settings.routes.ts` | Partial schema validation and update. | **No guard** |
| `POST` | `/api/upload` | `upload.routes.ts` | Multer memory upload → `uploadFileToR2` → public URL array. | **No guard** |

`/api/upload` accepts multipart field `files`, up to 10 files, 20 MiB each.
The route chooses `products-video` when the MIME type begins `video/`; otherwise
it chooses `products-images`. It does not provide a delete-object endpoint.

## 7. Database Architecture

`shared/schema.ts` defines seven tables using Drizzle PostgreSQL builders. The
app uses Postgres.js via `drizzle-orm/postgres-js`; no explicit foreign-key
relationships are declared in this schema.

| Table | Purpose and important columns |
|---|---|
| `users` | Admin credentials: `id`, unique `username`, `password` hash, `created_at`. No role/permission column. |
| `products` | Catalog: `id`, bilingual JSON `name` and `description`, text `quality`, JSON arrays `images` and `videos`, bilingual JSON `specifications`, `is_active`, `stock_status`, timestamps. |
| `site_content` | Section key, JSON `content`, timestamp. Section is not declared unique. |
| `contact_info` | Unique `platform`, URL, optional QR code text, active flag, timestamp. |
| `faq_items` | Bilingual JSON question/answer, `order`, active flag, timestamp. |
| `site_settings` | Site name, tagline, logo URL, timestamp. No singleton constraint is declared; storage reads the first row. |
| `categories` | Bilingual JSON name, unique slug, optional CSS class, display order, active flag, timestamp. |

Products store category references as a plain `quality` text value. Deleting or
renaming a category does not cascade to products; there is no foreign key or
database constraint tying the values together. The UI falls back to the
product's raw quality string when no matching category is found.

### Connection and storage selection

- `server/database.ts` uses `NEW_PG_DATABASE_URL` first, then `DATABASE_URL`,
  and creates one Drizzle instance with the shared schema.
- `drizzle.config.ts` uses only `DATABASE_URL` for `npm run db:push`.
- `server/storage.ts` selects `DbStorage` only when `process.env.DATABASE_URL`
  exists; otherwise it selects `MemStorage`.
- Because `database.ts` throws if neither database URL exists, the apparent
  in-memory fallback is not a reliable no-database boot path. Also, if only
  `NEW_PG_DATABASE_URL` is provided, the database module can connect while the
  storage selector chooses `MemStorage`. Keep these variables aligned until
  connection and adapter selection are unified.

`server/index.ts` creates/inserts the `categories` table with raw SQL at startup.
Other tables are represented in Drizzle and are expected to be provisioned with
`npm run db:push`. `seedDatabase()` in `server/seed.ts` contains sample records,
but the current server bootstrap imports it without calling it.

## 8. Authentication and Authorization

### Current login flow

1. `HomePage` opens the login dialog and posts username/password to
   `/api/admin/login`.
2. `auth.routes.ts` validates the payload, reads the user through
   `storage.getUserByUsername`, and checks the stored bcrypt hash.
3. On success, the browser writes `adminAuth=true` and the username to
   `sessionStorage`, then navigates to `/admin`.
4. `AdminPage` checks that browser storage flag and redirects to `/` otherwise.
5. Logout removes the two `sessionStorage` entries.

This is a **client-side UI gate, not server-side authorization**. The server
does not create a session/token on login, and current route registration has no
authentication middleware. Product/category/FAQ/contact/site-setting mutations
and uploads can be called without the UI login. `express-session`, Passport and
related packages are installed, but no active session or Passport setup appears
in the server code.

Credential updates do verify the submitted current username/password and hash a
new password with bcrypt. `users` has no role model, so role-based permissions
are not implemented. The optional sample seeder contains a hard-coded starter
credential; rotate/remove it before invoking that seeder in any real
environment.

### Security priorities

1. Add server-side authenticated sessions or another validated token mechanism.
2. Add an admin authorization guard to every mutating route and private
   category listing.
3. Add rate limiting and safer error responses to login and upload endpoints.
4. Review CSRF and cookie policy if cookie-based sessions are introduced.
5. Restrict upload routes by admin identity, file signatures, allowed MIME types,
   and size/count budgets.

## 9. Website Builder, Theme, CMS and Multi-Tenant Scope

The codebase has no active website-builder engine, component registry, drag/drop
page builder, plugin system, theme registry, tenant isolation, or subdomain
routing. `site_settings` and `site_content` are data structures, not a complete
CMS. The current main storefront uses React components in `home.tsx`; the
About section is inline, categories/FAQ/contacts are API-backed, and the
site-settings metadata path is server-rendered for crawlers.

There is no tenant key in the tables or API handlers. Treat the app as one
store/site per deployment.

## 10. Product Management and Customer Communication

Product lifecycle:

```mermaid
sequenceDiagram
  participant Admin
  participant Form as ProductForm/ObjectUploader
  participant API as Express API
  participant R2 as Cloudflare R2
  participant DB as PostgreSQL
  participant Store as Storefront

  Admin->>Form: Enter bilingual product and choose category
  Form->>API: POST /api/upload (each selected file)
  API->>R2: PutObject under products-images/ or products-video/
  R2-->>Form: Public URL
  Admin->>API: POST /api/products with URL arrays
  API->>DB: insertProductSchema + insert
  Store->>API: GET /api/products[?quality=slug]
  API->>DB: active product query
  DB-->>Store: Product JSON
```

`ProductForm` stores uploaded URLs in the product's `images` array; the form
currently sends an empty `videos` array on save despite the uploader accepting
videos. Product records are physical-delete capable through the admin/API.
There is no price, inventory quantity, cart, coupon, payment, order, or
fulfillment table in the shared schema.

Contacts are stored as URLs and optional QR image URLs for platforms such as
Telegram, Messenger and LINE. Storefront order buttons open those external
contact flows; they do not create a local order record. WhatsApp icons exist in
product-detail code, but configured contact rows are driven by `contact_info`.

## 11. Media and Object Storage

The active upload flow is:

1. `ObjectUploader` validates browser-reported type and file size, compresses
   images in a canvas, and retries transient requests.
2. It submits multipart data to `POST /api/upload`.
3. Multer stores the whole upload in server memory.
4. `r2-client.ts` uses `@aws-sdk/client-s3` against Cloudflare R2 and returns a
   public URL composed from `R2_PUBLIC_DOMAIN` and the object key.
5. The form stores returned URLs in product or contact records.

Image optimization uses a 2048px dimension cap and targets roughly 300 KiB,
converting supported images to JPEG. Server-side upload validation is weaker
than the client validation: MIME type is trusted for folder selection, original
file names are included in object keys, and files are public by returned URL.

`server/objectStorage.ts` is a separate Google Cloud Storage/Replit-sidecar
helper using `PRIVATE_OBJECT_DIR` and `PUBLIC_OBJECT_SEARCH_PATHS`. It is not
referenced by the active upload route. It currently defines local ACL stubs
that return permissive results; do not wire it into production without
replacing those stubs and reviewing access control. `server/objectAcl.ts` is
also not used by the active R2 path.

There is no product/media delete endpoint that removes corresponding R2 objects,
so deleting a product row can leave unreferenced files in the bucket.

## 12. Analytics

Two analytics mechanisms appear in the client:

- `client/index.html` loads a Google Analytics `gtag.js` tag.
- `client/src/lib/analytics.ts` forwards custom event calls to
  `window.umami?.track()`. The code comments say the publishing proxy supplies
  this tracker; it may be absent in development.

Custom events currently emitted include `language_changed`,
`category_selected`, `product_selected`, `section_navigated`,
`order_contact_clicked`, and `faq_opened`. `trackEvent` catches synchronous
errors and ignores rejected tracker promises so analytics does not break user
actions. The custom wrapper does not itself send events to `gtag`.

## 13. State Management Map

| State | Owner | Persistence |
|---|---|---|
| Language, selected category, open dialogs, active section, mobile nav | React component state | In-memory until navigation/reload. |
| Products/categories/FAQ/contacts | TanStack Query | Browser query cache; infinite stale time with explicit mutation invalidation. |
| Admin login marker and username | `sessionStorage` | Current browser tab/session only; not trusted by server. |
| Products, users, FAQs, settings, contacts, categories, content | PostgreSQL through Drizzle | Durable database records. |
| Product images, videos, contact QR uploads | Cloudflare R2 public objects | Durable object storage; object URLs are saved in DB rows. |

## 14. Error Handling and Logging

- Route modules generally catch errors and return JSON with a status code.
- Zod failures are translated into 400 responses on validated write routes.
- The request logger in `server/index.ts` captures JSON responses for `/api`
  requests, truncating log lines to about 80 characters. Avoid returning
  sensitive payloads because response bodies are logged.
- The global Express error handler sends `{ message }`, then rethrows. Review
  this behavior because throwing after responding can produce an unhandled
  error.
- Client query and mutation retries are disabled by default. Upload retry logic
  is implemented separately in `ObjectUploader`.
- `trackEvent` deliberately suppresses analytics failures.
- There is no centralized typed API error contract or error-monitoring service
  configured in source.

## 15. Environment and Configuration

Only variable names are listed here. Store values in Replit Secrets or another
secret manager; do not commit them.

| Variable | Current code use |
|---|---|
| `DATABASE_URL` | Drizzle Kit connection; also selects `DbStorage`. |
| `NEW_PG_DATABASE_URL` | Preferred database URL in `server/database.ts`; not used by the `storage` selector or Drizzle config. |
| `PORT` | Express listen port; defaults to 5000. |
| `NODE_ENV` | Chooses development Vite middleware versus production static serving. |
| `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` | Create the active Cloudflare R2 S3 client. |
| `R2_BUCKET_NAME`, `R2_PUBLIC_DOMAIN` | Bucket target and returned public URL base. |
| `PRIVATE_OBJECT_DIR`, `PUBLIC_OBJECT_SEARCH_PATHS` | Read only by the separate, currently unused Replit/GCS object helper. |
| `NEW_SUPABASE_URL`, `NEW_SUPABASE_SERVICE_ROLE_KEY`, `OLD_SUPABASE_URL`, `OLD_SUPABASE_SERVICE_ROLE_KEY` (or legacy alias) | Exposed in `server/config.ts`, but no active consumers beyond that configuration object were found. |
| `REPL_ID` | Enables the Replit Cartographer Vite plugin in development. |

`SESSION_SECRET` is not read by the current server source; installing
`express-session` alone does not configure sessions.

## 16. Deployment Architecture

The Replit `.replit` file configures:

- Development command: `npm run dev`.
- Autoscale deployment build: `npm run build`.
- Production command: `npm run start`.
- Internal application port 5000 mapped to external port 80.

`npm run build` validates PWA icon assets, runs Vite into `dist/public`, and
bundles `server/index.ts` to `dist/index.js`. `npm start` runs that built server
with `NODE_ENV=production`; Express then serves `dist/public`.

The PWA manifest is a manually maintained `client/public/site.webmanifest`.
`client/src/main.tsx` registers the generated Workbox service worker. The
manifest includes 192px, 512px, and maskable Android icons; `client/index.html`
links favicon and Apple touch icon files. `scripts/check-pwa-icons.js` validates
required local references and image dimensions as part of the build.

No Dockerfile or tracked GitHub Actions pipeline was found in the repository.
The active deployment configuration is Replit Autoscale. `DEPLOYMENT.md`
contains setup notes, but some older setup text differs from the implementation
details documented here.

## 17. Performance and Scalability

Observed considerations:

- The production Vite build reports the main JavaScript bundle above 500 KiB
  minified. Route-level splitting or targeted vendor chunks could reduce first
  load cost.
- The current category and product data are fetched separately; `ProductCard`
  also calls `useCategories`, but TanStack Query cache avoids duplicate network
  requests for the same key.
- Products are fetched as a full active list with no pagination or server-side
  search. This is reasonable for a small catalog but grows linearly.
- Image compression happens in the browser; uploads are buffered in Express
  memory before R2 writes. Concurrent large uploads can increase server memory.
- JSON columns provide flexible bilingual data but reduce relational
  constraints and queryability.
- PWA Workbox precaches static assets; keep total precache and initial bundle
  sizes monitored as assets grow.
- No background worker, queue, cache service, or rate-limiting layer is
  configured in the inspected application source.

## 18. Security Review (Static Code Review)

This section reports code-visible risks; it is not a security scan.

| Finding | Risk | Recommended direction |
|---|---|---|
| Admin flag lives in `sessionStorage`; server does not issue or verify a session. | High: UI gate can be bypassed. | Use server-created, secure, HttpOnly session cookies or another server-validated identity. |
| Product/category/FAQ/contact/settings writes and uploads have no auth guard. | Critical: public callers can alter data or upload files. | Add shared admin middleware and apply it to each write route; test unauthorized requests. |
| `/api/categories/all` is not protected. | Medium: exposes inactive/admin-only category records. | Restrict to authenticated admin if inactive records are confidential. |
| Upload trusts client MIME, buffers up to 10 × 20 MiB, uses original names in object keys and returns public URLs. | High: resource exhaustion and untrusted content risk. | Authenticate, inspect file signatures, allow-list formats, sanitize names, and bound aggregate upload size. |
| Optional seed function includes a hard-coded starter password. | High if the function is run in production. | Replace with one-time secret provisioning and require rotation; do not log credentials. |
| API request logger captures JSON response bodies. | Medium: accidental data exposure in logs. | Log status, route and timing only; redact bodies. |
| `objectStorage.ts` has inline ACL stubs that allow access. | Critical if this unused path is activated. | Remove or implement real ACL checks before adding routes that use it. |
| No rate limiter/security-header middleware is visible in `server/index.ts`. | Medium. | Add appropriate rate limits and security headers after reviewing proxy and API needs. |
| Storage/database URL selection differs across `database.ts`, `storage.ts`, and `drizzle.config.ts`. | Medium: can select inconsistent persistence or fail deployment. | Normalize to a single required URL resolver and test each supported environment. |
| Product/category relation is a string without a foreign key. | Medium: stale category slugs and mismatched filters are possible. | Add migration/validation policy if category renames/deletes must preserve product consistency. |

Positive controls visible in code include bcrypt password hashing/checking,
parameterized Drizzle query builders, Zod validation on several write routes,
HTML escaping in metadata generation, HTTPS-only custom metadata image URLs,
and non-throwing analytics tracking.

## 19. Testing and Validation

| Command | Coverage |
|---|---|
| `npm run check` | TypeScript check plus PWA icon checks/tests. |
| `npm run check:pwa` | Manifest, Apple touch metadata, required PNG dimensions and negative PWA fixtures. |
| `npm run test:pwa` | Node test suite for PWA reference/PNG validation. |
| `npm run test:e2e` | Playwright Chromium desktop/mobile marketplace navigation, menu, scroll, logo and favicon checks. |
| `npm run build` | PWA checks, Vite production build, server bundle. |

Additional `*.test.ts` files exist for analytics, share-image helpers and site
metadata, but the current `package.json` does not expose a dedicated command for
all of them. Add an explicit test script before relying on them in CI.

## 20. Safe Extension Guide

### Add a page

1. Create the page under `client/src/pages`.
2. Add a Wouter `Route` in `client/src/App.tsx`.
3. Add navigation only after the route is functional.
4. Add browser coverage for the public behavior and an auth check for admin
   behavior.

### Add a database field or table

1. Update `shared/schema.ts` and any insert Zod schema.
2. Generate/apply the schema through `npm run db:push` using the configured
   `DATABASE_URL`.
3. Update `server/storage.ts` methods and route validation.
4. Update client hooks/forms/types and test the API shape.
5. Review category/product consistency and existing data before changing
   constraints.

### Add an endpoint

1. Add a focused module under `server/routes`.
2. Register it in `server/routes.ts`.
3. Validate request bodies and IDs; add server-side authentication before any
   write action.
4. Add a client hook in `client/src/hooks` using the shared QueryClient and
   explicit invalidation.
5. Add route tests and update the endpoint map in this document.

### Add product media behavior

Keep `ObjectUploader`, `POST /api/upload`, `server/r2-client.ts`, product
`images`/`videos`, `R2_PUBLIC_DOMAIN`, and the display components in sync.
Decide explicitly whether an upload is public and how the object is deleted.
Do not rely on the separate GCS object-storage helper for the current R2 flow.

### Add admin features

Add a render case in `client/src/pages/admin.tsx`, not only a sidebar item. Gate
both the UI and server mutations; `sessionStorage` is not authorization.

## 21. Impact Map

| Change | Expected downstream files/flows |
|---|---|
| `shared/schema.ts` | `server/storage.ts`, route Zod schemas, client hooks/forms, `npm run db:push`, existing DB data. |
| Product `quality` or category slug | Category API, product filters, ProductForm select, ProductCard/Detail badges, existing product rows and analytics values. |
| Admin authentication | `auth.routes.ts`, all mutation route modules, `client/pages/home.tsx`, `client/pages/admin.tsx`, logout/settings flow, tests. |
| Upload contract | `ObjectUploader.tsx`, `ProductForm.tsx`, `ContactManagement.tsx`, `upload.routes.ts`, `r2-client.ts`, stored URLs and bucket policy. |
| Site metadata placeholders | `client/index.html`, `shared/siteMetadata.ts`, `server/siteMetadata.ts`, `server/vite.ts`, `product.routes.ts`, metadata tests. |
| PWA icon or manifest changes | `client/index.html`, `client/public/site.webmanifest`, `client/public/icons/*`, `scripts/check-pwa-icons.js`, PWA tests and service-worker precache. |
| Navigation section IDs | `MarketplaceNav.tsx`, section IDs in `home.tsx`, Playwright navigation tests. |
| Query key or response change | `client/src/lib/queryClient.ts`, corresponding hooks, admin invalidation behavior and all consuming components. |

## 22. Architecture Score

Scores are a maintainer assessment of the checked-in implementation, not an
automated rating.

| Area | Score | Reason |
|---|---:|---|
| Frontend | 6/10 | Clear page/component/hooks split and shared query cache; some duplicated UI and legacy components remain. |
| Backend | 5/10 | Modular Express routes and a storage interface are useful; write routes lack authorization and error handling is inconsistent. |
| Database | 5/10 | Drizzle schema and typed JSON shapes exist; missing relations/constraints and URL selection mismatch weaken integrity. |
| Security | 2/10 | Bcrypt and some validation are present, but admin mutations and uploads are not protected server-side. |
| Scalability | 4/10 | Suitable for a small catalog; no pagination, queue, rate limiting or image-serving/CDN policy in app code. |
| Maintainability | 5/10 | Feature modules and shared schema help; inactive code paths, documentation drift and admin/sidebar mismatches need cleanup. |
| Developer experience | 6/10 | Replit workflows, build checks, PWA validation and Playwright exist; some test files lack a common script. |

## Supplementary Architecture Notes

### Theme and branding

The active visual theme is primarily Tailwind utility classes in
`client/src/index.css`, components and pages. It is not selected from a runtime
theme registry. `site_settings` holds name/tagline/logo metadata; server-rendered
metadata uses those values, while the current storefront brand card is rendered
from its component and bundled artwork.

### Workflow trace: shopper to contact

```text
GET / and category/product queries
  → MarketplaceNav + BrandCard + ProductCard
  → GET /api/categories and GET /api/products
  → storage methods → Drizzle → PostgreSQL
  → shopper opens a product
  → /products/:id metadata + GET /api/products/:id
  → ProductDetailModal
  → external Telegram/Messenger/LINE contact link
```

### Documentation discrepancies worth correcting

- `README.md` and `replit.md` describe some admin and CMS protections more
  strongly than the active server code provides.
- Some uploader copy says “Supabase Storage,” while `ObjectUploader` actually
  posts to `/api/upload` and the active backend writes to Cloudflare R2.
- `server/objectStorage.ts` and `objectAcl.ts` describe an alternate storage
  path that is not used by registered routes.
- The app startup imports `seedDatabase` but does not run it; startup currently
  bootstraps categories separately.
- Admin sidebar labels for Media and Content do not currently have matching
  render cases.
