import type { Express } from "express";
import type { IStorage } from "../storage";
import { insertCategorySchema } from "@shared/schema";
import { requireAdmin } from "../middleware/requireAdmin";
import { parseJson } from "../security/parsers";

function generateSlug(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
}

export function registerCategoryRoutes(app: Express, storage: IStorage) {
  app.get("/api/categories", async (req, res) => {
    try {
      const categories = await storage.getCategories();
      res.json(categories);
    } catch (error) {
      console.error('Error fetching categories');
      res.status(500).json({ error: "Failed to fetch categories" });
    }
  });

  app.get("/api/categories/all", requireAdmin, async (req, res) => {
    try {
      const categories = await storage.getAllCategories();
      res.json(categories);
    } catch (error) {
      console.error('Error fetching all categories');
      res.status(500).json({ error: "Failed to fetch categories" });
    }
  });

  app.post("/api/categories", requireAdmin, parseJson, async (req, res) => {
    try {
      const body = req.body;
      if (!body.slug && body.name?.en) {
        body.slug = generateSlug(body.name.en);
      }
      const validatedData = insertCategorySchema.parse(body);
      const category = await storage.createCategory(validatedData);
      res.status(201).json(category);
    } catch (error) {
      console.error('Error creating category');
      res.status(400).json({ error: "Invalid category data" });
    }
  });

  app.put("/api/categories/:id", requireAdmin, parseJson, async (req, res) => {
    try {
      const { id } = req.params;
      const updateData = insertCategorySchema.partial().parse(req.body);
      const category = await storage.updateCategory(id, updateData);
      if (!category) {
        return res.status(404).json({ error: "Category not found" });
      }
      res.json(category);
    } catch (error) {
      console.error('Error updating category');
      res.status(400).json({ error: "Invalid category data" });
    }
  });

  app.delete("/api/categories/:id", requireAdmin, async (req, res) => {
    try {
      const { id } = req.params;
      const success = await storage.deleteCategory(id);
      if (!success) {
        return res.status(404).json({ error: "Category not found" });
      }
      res.json({ success: true });
    } catch (error) {
      console.error('Error deleting category');
      res.status(500).json({ error: "Failed to delete category" });
    }
  });
}
