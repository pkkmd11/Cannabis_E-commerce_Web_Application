// Test-only harness: NO runtime imports of database.ts, storage.ts or r2-client.ts.
import session, { type SessionData } from "express-session";
import bcrypt from "bcrypt";
import request from "supertest";
import { createApp } from "../app";
import { registerRoutes } from "../routes";
import type { IStorage } from "../storage";
import type { User, Product, Category, FaqItem, ContactInfo, SiteContent, SiteSettings } from "../../shared/schema";
import { errorHandler } from "./http";
import type { SecurityConfig } from "./config";
import type { LoginAttemptStore } from "./loginAttemptStore";
import { LOGIN_ATTEMPT_LIMIT, LOGIN_WINDOW_MS } from "./config";
import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { VideoProcessingError } from "../video-conversion";
import { VIDEO_CONVERTED_FILE_NAME } from "../upload-path";

// Explicit fixture only. Runtime has no memory fallback.
export class TestLoginAttemptStore implements LoginAttemptStore {
  entries = new Map<string, { hits: number; resetTime: Date }>();
  async reserve(key: string) {
    let entry = this.entries.get(key);
    if (!entry || entry.resetTime.getTime() <= Date.now()) {
      entry = { hits: 0, resetTime: new Date(Date.now() + LOGIN_WINDOW_MS) };
      this.entries.set(key, entry);
    }
    const allowed = entry.hits < LOGIN_ATTEMPT_LIMIT;
    if (allowed) entry.hits++;
    const current = entry;
    return { allowed, remaining: LOGIN_ATTEMPT_LIMIT - entry.hits, resetTime: entry.resetTime, release: async () => {
      if (allowed) current.hits = Math.max(0, current.hits - 1);
    } };
  }
}

export class TestSessionStore extends session.MemoryStore {
  sets = 0;
  destroys = 0;
  failSave = false;
  failDestroy = false;
  override set(id: string, value: SessionData, callback?: (error?: unknown) => void) {
    this.sets++;
    if (this.failSave) { callback?.(new Error("synthetic store failure")); return; }
    super.set(id, value, callback);
  }
  override destroy(id: string, callback?: (error?: unknown) => void) {
    this.destroys++;
    if (this.failDestroy) { callback?.(new Error("synthetic store failure")); return; }
    super.destroy(id, callback);
  }
}

export async function harness(options: { production?: boolean; allowedOrigins?: string[]; noSettings?: boolean; loginAttemptStore?: LoginAttemptStore } = {}) {
  const calls: string[] = [];
  const uploads: { fileName: string; contentType: string; folder: "products-images" | "products-video"; byteLength: number; contentLength?: number }[] = [];
  const user: User = { id: "fixture-admin", username: "fixture-admin", password: await bcrypt.hash("old", 4), createdAt: new Date() };
  const originalHash = user.password;
  const product: Product = {
    id: "fixture-product", name: {en:"Fixture",my:"Fixture"}, description:{en:"Fixture",my:"Fixture"},
    quality:"fixture", images:[], videos:[], specifications:{en:[],my:[]},
    isActive:true,stockStatus:true,createdAt:new Date(),updatedAt:new Date(),
  };
  const category: Category = {id:"fixture-category",name:{en:"Fixture",my:"Fixture"},slug:"fixture",className:null,order:0,isActive:true,updatedAt:new Date()};
  const faq: FaqItem = {id:"fixture-faq",question:{en:"Fixture",my:"Fixture"},answer:{en:"Fixture",my:"Fixture"},order:0,isActive:true,updatedAt:new Date()};
  const contact: ContactInfo = {id:"fixture-contact",platform:"telegram",url:"https://example.com",qrCode:null,isActive:true,updatedAt:new Date()};
  const content: SiteContent = {id:"fixture-content",section:"about",content:{en:"Fixture",my:"Fixture"},updatedAt:new Date()};
  const settings: SiteSettings = {id:"fixture-settings",siteName:"Fixture",tagline:"Fixture",logoUrl:null,updatedAt:new Date()};
  const record = <T>(name: string, result: T): T => { calls.push(name); return result; };
  const storage: IStorage = {
    getUser: async id => record("getUser", id === user.id ? {...user} : undefined),
    getUserByUsername: async name => record("getUserByUsername", name === user.username ? {...user} : undefined),
    createUser: async () => { throw new Error("Creating users prohibited in auth tests"); },
    updateUser: async (id, changes) => {
      calls.push("updateUser");
      if (id !== user.id) return undefined;
      Object.assign(user, changes);
      return {...user};
    },
    getProducts: async () => record("getProducts",[product]),
    getProduct: async id => record("getProduct",id === product.id ? product : undefined),
    createProduct: async () => record("createProduct",product),
    updateProduct: async () => record("updateProduct",product),
    deleteProduct: async () => record("deleteProduct",true),
    getSiteContent: async () => record("getSiteContent",[content]),
    getSiteContentBySection: async () => record("getSiteContentBySection",content),
    updateSiteContent: async () => record("updateSiteContent",content),
    getContactInfo: async () => record("getContactInfo",[contact]),
    getAllContactInfo: async () => record("getAllContactInfo",[contact]),
    updateContactInfo: async () => record("updateContactInfo",contact),
    getFaqItems: async () => record("getFaqItems",[faq]),
    getAllFaqItems: async () => record("getAllFaqItems",[faq]),
    createFaqItem: async () => record("createFaqItem",faq),
    updateFaqItem: async () => record("updateFaqItem",faq),
    deleteFaqItem: async () => record("deleteFaqItem",true),
    getSiteSettings: async () => record("getSiteSettings",options.noSettings ? undefined : settings),
    updateSiteSettings: async () => record("updateSiteSettings",settings),
    getCategories: async () => record("getCategories",[category]),
    getAllCategories: async () => record("getAllCategories",[category]),
    getCategory: async () => record("getCategory",category),
    createCategory: async () => record("createCategory",category),
    updateCategory: async () => record("updateCategory",category),
    deleteCategory: async () => record("deleteCategory",true),
  };
  const config: SecurityConfig = { production: !!options.production, secret: "isolated-test-only-value-not-a-real-secret", allowedOrigins: options.allowedOrigins ?? [] };
  const store = new TestSessionStore();
  const app = createApp(config, store);
  let uploadParses = 0;
  let uploadFails = false;
  let videoProcessingFails = false;
  let lastVideoTempDir: string | undefined;
  const testMp4Output = Buffer.alloc(24);
  testMp4Output.writeUInt32BE(24, 0);
  testMp4Output.write("ftyp", 4, "ascii");
  testMp4Output.write("isom", 8, "ascii");
  testMp4Output.writeUInt32BE(0, 12);
  testMp4Output.write("isommp42", 16, "ascii");
  await registerRoutes(app, {
    storage, security:config, checkDatabaseReady:async()=>undefined,
    loginAttemptStore: options.loginAttemptStore ?? new TestLoginAttemptStore(),
    beforeUploadParse: (_req,_res,next)=> { uploadParses++; next(); },
    videoProcessor: async ({tempDir}) => {
      lastVideoTempDir = tempDir;
      if (videoProcessingFails) {
        throw new VideoProcessingError("VIDEO_CONVERSION_FAILED", 422, "The video could not be processed.");
      }
      const outputPath = join(tempDir, VIDEO_CONVERTED_FILE_NAME);
      await writeFile(outputPath, testMp4Output);
      return "converted";
    },
    uploadFile: async data => {
      if (uploadFails) throw new Error("SENSITIVE_SYNTHETIC_R2_ERROR");
      let byteLength = 0;
      if (Buffer.isBuffer(data.file)) byteLength = data.file.length;
      else for await (const chunk of data.file) byteLength += Buffer.isBuffer(chunk) ? chunk.length : Buffer.byteLength(chunk);
      uploads.push({fileName:data.fileName,contentType:data.contentType,folder:data.folder,byteLength,contentLength:data.contentLength});
      return `https://example.com/${data.folder}/${data.fileName}`;
    },
  });
  app.use(errorHandler);
  const agent = request.agent(app);
  const login = () => agent.post("/api/admin/login").send({username:user.username,password:"old"});
  return {
    app,agent,store,user,originalHash,calls,uploads,login,
    uploadParses:()=>uploadParses,
    failUploads:()=>{uploadFails=true;},
    failVideoProcessing:()=>{videoProcessingFails=true;},
    lastVideoTempDir:()=>lastVideoTempDir,
  };
}
