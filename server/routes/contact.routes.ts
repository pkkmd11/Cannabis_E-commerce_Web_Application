import type { Express } from "express";
import type { IStorage } from "../storage";
import { insertContactInfoSchema } from "@shared/schema";
import { requireAdmin } from "../middleware/requireAdmin";
import { parseJson } from "../security/parsers";

/**
 * Contact Routes
 * Handles contact information API endpoints
 */
export function registerContactRoutes(app: Express, storage: IStorage) {
  // Get all contact information
  app.get("/api/contacts", async (req, res) => {
    try {
      const contacts = await storage.getContactInfo();
      res.json(contacts);
    } catch (error) {
      console.error('Error fetching contacts');
      res.status(500).json({ error: "Failed to fetch contacts" });
    }
  });

  // Update contact information for a specific platform
  app.put("/api/contacts/:platform", requireAdmin, parseJson, async (req, res) => {
    try {
      const { platform } = req.params;
      const validatedData = insertContactInfoSchema.partial().parse(req.body);
      const contactInfo = await storage.updateContactInfo(platform, validatedData);
      res.json(contactInfo);
    } catch (error) {
      console.error('Error updating contact info');
      res.status(400).json({ error: "Invalid contact data" });
    }
  });
}
