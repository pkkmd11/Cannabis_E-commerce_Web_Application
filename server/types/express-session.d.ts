import "express-session";
import type { AdminIdentity } from "../../shared/adminSecurity";

declare module "express-session" {
  interface SessionData {
    admin?: AdminIdentity;
    authenticatedAt?: number;
  }
}
