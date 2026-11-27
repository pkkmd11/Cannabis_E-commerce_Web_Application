import express, {
  type Express,
  type NextFunction,
  type Request,
  type Response,
} from "express";
import fs from "fs";
import path from "path";
import { createServer as createViteServer, createLogger } from "vite";
import { type Server } from "http";
import viteConfig from "../vite.config";
import { nanoid } from "nanoid";
import { storage } from "./storage";
import { renderSiteMetadata } from "./siteMetadata";

const viteLogger = createLogger();

async function renderIndexWithCurrentBranding(html: string): Promise<string> {
  try {
    return renderSiteMetadata(html, await storage.getSiteSettings());
  } catch (error) {
    console.error("Unable to load site branding for page metadata:", error);
    return renderSiteMetadata(html);
  }
}

function sendHtml(
  req: Request,
  res: Response,
  next: NextFunction,
  htmlPath: string,
  transform?: (url: string, html: string) => Promise<string>,
) {
  void (async () => {
    try {
      const source = await fs.promises.readFile(htmlPath, "utf-8");
      const brandedHtml = await renderIndexWithCurrentBranding(source);
      const page = transform
        ? await transform(req.originalUrl, brandedHtml)
        : brandedHtml;
      res
        .status(200)
        .set({
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "no-store",
        })
        .end(page);
    } catch (error) {
      next(error);
    }
  })();
}

export function log(message: string, source = "express") {
  const formattedTime = new Date().toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  });

  console.log(`${formattedTime} [${source}] ${message}`);
}

export async function setupVite(app: Express, server: Server) {
  const serverOptions = {
    middlewareMode: true,
    hmr: { server },
    allowedHosts: true as const,
  };

  const vite = await createViteServer({
    ...viteConfig,
    configFile: false,
    customLogger: {
      ...viteLogger,
      error: (msg, options) => {
        viteLogger.error(msg, options);
        process.exit(1);
      },
    },
    server: serverOptions,
    appType: "custom",
  });
  app.locals.vite = vite;

  const clientTemplate = path.resolve(
    import.meta.dirname,
    "..",
    "client",
    "index.html",
  );

  app.use((req, res, next) => {
    if (
      req.method !== "GET" ||
      req.path.startsWith("/api") ||
      req.path.startsWith("/@") ||
      req.path.startsWith("/__") ||
      path.extname(req.path)
    ) {
      return next();
    }

    sendHtml(req, res, next, clientTemplate, async (url, html) => {
      const versionedHtml = html.replace(
        `src="/src/main.tsx"`,
        `src="/src/main.tsx?v=${nanoid()}"`,
      );
      try {
        return await vite.transformIndexHtml(url, versionedHtml);
      } catch (error) {
        vite.ssrFixStacktrace(error as Error);
        throw error;
      }
    });
  });
  app.use(vite.middlewares);
  app.use("*", (req, res, next) =>
    sendHtml(req, res, next, clientTemplate, (url, html) =>
      vite.transformIndexHtml(url, html),
    ),
  );
}

export function serveStatic(app: Express) {
  const distPath = path.resolve(import.meta.dirname, "public");

  if (!fs.existsSync(distPath)) {
    throw new Error(
      `Could not find the build directory: ${distPath}, make sure to build the client first`,
    );
  }

  const indexPath = path.resolve(distPath, "index.html");
  app.get(["/", "/index.html"], (req, res, next) =>
    sendHtml(req, res, next, indexPath),
  );

  app.use(express.static(distPath, { index: false }));

  // fall through to index.html if the file doesn't exist
  app.use("*", (req, res, next) => sendHtml(req, res, next, indexPath));
}
