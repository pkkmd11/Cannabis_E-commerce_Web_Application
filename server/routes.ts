import type { Express, RequestHandler } from "express";
import { createServer, type Server } from "http";
import { registerProductRoutes } from "./routes/product.routes";
import { registerAuthRoutes } from "./routes/auth.routes";
import { registerFaqRoutes } from "./routes/faq.routes";
import { registerContactRoutes } from "./routes/contact.routes";
import { registerContentRoutes } from "./routes/content.routes";
import { registerSettingsRoutes } from "./routes/settings.routes";
import { registerUploadRoutes } from "./routes/upload.routes";
import { registerCategoryRoutes } from "./routes/category.routes";
import { registerReadinessRoute } from "./routes/readiness.routes";
import type { IStorage } from "./storage";
import type { SecurityConfig } from "./security/config";
import type { UploadFile, VideoProcessor } from "./routes/upload.routes";
import type { LoginAttemptStore } from "./security/loginAttemptStore";

/**
 * Main Route Registration
 * Registers all API routes by delegating to modular route handlers
 * 
 * Route organization:
 * - /api/products     - Product CRUD operations
 * - /api/admin        - Authentication and admin management
 * - /api/faq          - FAQ management
 * - /api/contacts     - Contact information
 * - /api/content      - Site content (About Us, How to Order)
 * - /api/settings     - Site settings (logo, name, tagline)
 * - /api/upload       - File upload to R2 storage
 */
export interface RouteDependencies {
  storage: IStorage;
  checkDatabaseReady: () => Promise<unknown>;
  uploadFile: UploadFile;
  security: SecurityConfig;
  loginAttemptStore: LoginAttemptStore;
  beforeUploadParse?: RequestHandler;
  videoProcessor?: VideoProcessor;
}

export async function registerRoutes(app: Express, dependencies: RouteDependencies): Promise<Server> {
  const { storage, checkDatabaseReady, uploadFile, security, beforeUploadParse, videoProcessor } = dependencies;
  registerReadinessRoute(app, checkDatabaseReady);

  // Register all route modules
  registerProductRoutes(app, storage);
  registerAuthRoutes(app, storage, security, dependencies.loginAttemptStore);
  registerFaqRoutes(app, storage);
  registerContactRoutes(app, storage);
  registerContentRoutes(app, storage);
  registerSettingsRoutes(app, storage);
  registerUploadRoutes(app, uploadFile, beforeUploadParse, videoProcessor);
  registerCategoryRoutes(app, storage);

  const httpServer = createServer(app);
  return httpServer;
}
