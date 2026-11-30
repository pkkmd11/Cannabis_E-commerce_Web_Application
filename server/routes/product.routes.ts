import type { Express } from "express";
import fs from "fs/promises";
import path from "path";
import type { IStorage } from "../storage";
import { insertProductSchema } from "@shared/schema";
import type { Product } from "@shared/schema";
import { getImageContentType } from "@shared/siteMetadata";
import { requireAdmin } from "../middleware/requireAdmin";
import { parseJson } from "../security/parsers";

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function setMetaContent(html: string, attribute: "name" | "property", key: string, value: string): string {
  const escapedKey = key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const tagPattern = new RegExp(
    "<meta\\s+" + attribute + '="' + escapedKey + '"\\s+content="[^"]*"\\s*\\/?>',
    "i",
  );
  return html.replace(tagPattern, `<meta ${attribute}="${key}" content="${escapeHtml(value)}" />`);
}

function createProductMetadata(html: string, product: Product, url: string, origin: string): string {
  const name = (product.name as { en?: string; my?: string })?.en || "Product";
  const description = (product.description as { en?: string; my?: string })?.en || "";
  const image = product.images?.[0];
  let imageUrl: string | undefined;

  if (image) {
    try {
      imageUrl = new URL(image, origin).toString();
    } catch {
      imageUrl = undefined;
    }
  }

  let result = html.replace(
    /<title>[\s\S]*?<\/title>/i,
    () => `<title>${escapeHtml(`${name} | DeeDo ZeeYo`)}</title>`,
  );
  result = result.replace(
    /<link rel="canonical" href="[^"]*"\s*\/>/i,
    () => `<link rel="canonical" href="${escapeHtml(url)}" />`,
  );
  result = setMetaContent(result, "name", "description", description);
  result = setMetaContent(result, "property", "og:type", "product");
  result = setMetaContent(result, "property", "og:title", name);
  result = setMetaContent(result, "property", "og:description", description);
  result = setMetaContent(result, "property", "og:url", url);
  result = setMetaContent(result, "property", "og:image:alt", name);
  result = setMetaContent(result, "name", "twitter:title", name);
  result = setMetaContent(result, "name", "twitter:description", description);

  if (imageUrl) {
    result = setMetaContent(result, "property", "og:image", imageUrl);
    result = setMetaContent(result, "property", "og:image:type", getImageContentType(imageUrl));
    result = setMetaContent(result, "name", "twitter:image", imageUrl);
    result = setMetaContent(result, "name", "twitter:image:alt", name);
  }

  return result;
}

/**
 * Product Routes
 * Handles all product-related API endpoints for CRUD operations
 */
export function registerProductRoutes(app: Express, storage: IStorage) {
  // Serve product-specific HTML metadata so link previews work without client-side JavaScript.
  app.get("/products/:id", async (req, res, next) => {
    try {
      const product = await storage.getProduct(req.params.id);
      if (!product || !product.isActive) {
        return res.status(404).send("Product not found");
      }

      const templatePath = app.get("env") === "production"
        ? path.resolve(process.cwd(), "dist/public/index.html")
        : path.resolve(process.cwd(), "client/index.html");
      const template = await fs.readFile(templatePath, "utf-8");
      const forwardedProtocol = req.get("x-forwarded-proto")?.split(",")[0]?.trim();
      const protocol = forwardedProtocol || req.protocol;
      const origin = `${protocol}://${req.get("host")}`;
      const url = `${origin}/products/${encodeURIComponent(product.id)}`;
      const page = createProductMetadata(template, product, url, origin);
      const vite = app.locals.vite;
      const html = vite
        ? await vite.transformIndexHtml(req.originalUrl, page)
        : page;

      res.status(200).set({ "Content-Type": "text/html" }).send(html);
    } catch (error) {
      next(error);
    }
  });

  // Get all products with optional quality filter
  app.get("/api/products", async (req, res) => {
    try {
      const { quality } = req.query;
      const products = await storage.getProducts(quality as string);
      res.json(products);
    } catch (error) {
      console.error('Error fetching products');
      res.status(500).json({ error: "Failed to fetch products" });
    }
  });

  // Get a single product by ID
  app.get("/api/products/:id", async (req, res) => {
    try {
      const { id } = req.params;
      const product = await storage.getProduct(id);
      if (!product || !product.isActive) {
        return res.status(404).json({ error: "Product not found" });
      }
      res.json(product);
    } catch (error) {
      console.error('Error fetching product');
      res.status(500).json({ error: "Failed to fetch product" });
    }
  });

  // Create a new product
  app.post("/api/products", requireAdmin, parseJson, async (req, res) => {
    try {
      const validatedData = insertProductSchema.parse(req.body);
      const product = await storage.createProduct(validatedData);
      res.status(201).json(product);
    } catch (error) {
      console.error('Error creating product');
      res.status(400).json({ error: "Invalid product data" });
    }
  });

  // Update an existing product
  app.put("/api/products/:id", requireAdmin, parseJson, async (req, res) => {
    try {
      const { id } = req.params;
      const validatedData = insertProductSchema.partial().parse(req.body);
      const product = await storage.updateProduct(id, validatedData);
      if (!product) {
        return res.status(404).json({ error: "Product not found" });
      }
      res.json(product);
    } catch (error) {
      console.error('Error updating product');
      res.status(400).json({ error: "Invalid product data" });
    }
  });

  // Delete a product
  app.delete("/api/products/:id", requireAdmin, async (req, res) => {
    try {
      const { id } = req.params;
      const success = await storage.deleteProduct(id);
      if (!success) {
        return res.status(404).json({ error: "Product not found" });
      }
      res.json({ success: true });
    } catch (error) {
      console.error('Error deleting product');
      res.status(500).json({ error: "Failed to delete product" });
    }
  });
}
