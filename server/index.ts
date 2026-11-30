import { registerRoutes } from "./routes";
import { setupVite, serveStatic, log } from "./vite";
import { checkDatabaseReady, db } from "./database";
import { sql } from "drizzle-orm";
import { createApp } from "./app";
import { readSecurityConfig } from "./security/config";
import { createPostgresSessionStore } from "./security/sessionStore";
import { errorHandler } from "./security/http";
import { storage } from "./storage";
import { uploadFileToR2 } from "./r2-client";
import { provisionSessionSchema } from "./security/sessionSchema";
import { createPostgresLoginCounter } from "./security/loginCounterDatabase";

(async () => {
  const security = readSecurityConfig();
  console.log('Starting DeeDo ZeeYo application');

  try {
    await checkDatabaseReady();
  } catch {
    console.error(
      "Database connection failed during startup. Confirm the configured database is reachable.",
    );
    process.exit(1);
  }

  try {
    await db.execute(sql`CREATE TABLE IF NOT EXISTS categories (
      id VARCHAR PRIMARY KEY DEFAULT gen_random_uuid(),
      name JSON NOT NULL,
      slug TEXT NOT NULL UNIQUE,
      class_name TEXT,
      "order" INTEGER DEFAULT 0,
      is_active BOOLEAN DEFAULT true,
      updated_at TIMESTAMP DEFAULT NOW()
    )`);
    await db.execute(sql`INSERT INTO categories (name, slug, class_name, "order", is_active) VALUES
      ('{"en": "High Quality", "my": "အရည်အသွေးမြင့်"}', 'high', 'quality-high', 0, true),
      ('{"en": "Standard Quality", "my": "သာမာန်အရည်အသွေး"}', 'medium', 'quality-medium', 1, true),
      ('{"en": "Smoking Accessories", "my": "Smoking Accessories"}', 'smoking-accessories', 'quality-accessories', 2, true),
      ('{"en": "Glass Bong", "my": "Glass Bong"}', 'glass-bong', 'quality-glass-bong', 3, true)
    ON CONFLICT (slug) DO NOTHING`);
    console.log('✓ Categories table ready');
  } catch (error) {
    console.error('Categories table setup failed');
  }

  await provisionSessionSchema(async statement => { await db.execute(sql.raw(statement)); });
  const sessionStore = await createPostgresSessionStore();
  const loginAttemptStore = await createPostgresLoginCounter();
  const app = createApp(security, sessionStore);
  const server = await registerRoutes(app, {
    storage, checkDatabaseReady, uploadFile: uploadFileToR2, security, loginAttemptStore,
  });

  // importantly only setup vite in development and after
  // setting up all the other routes so the catch-all route
  // doesn't interfere with the other routes
  if (app.get("env") === "development") {
    await setupVite(app, server);
  } else {
    serveStatic(app);
  }
  app.use(errorHandler);

  // ALWAYS serve the app on the port specified in the environment variable PORT
  // Other ports are firewalled. Default to 5000 if not specified.
  // this serves both the API and the client.
  // It is the only port that is not firewalled.
  const port = parseInt(process.env.PORT || '5000', 10);
  server.listen({
    port,
    host: "0.0.0.0",
    reusePort: true,
  }, () => {
    log(`serving on port ${port}`);
  });
})().catch(() => {
  console.error("Startup failed. Check database, security-table permissions and SESSION_SECRET configuration.");
  process.exit(1);
});
