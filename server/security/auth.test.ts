import assert from "node:assert/strict";
import { test } from "node:test";
import request from "supertest";
import { access, readFile } from "node:fs/promises";
import { harness } from "./testHarness";
import { readSecurityConfig, SESSION_COOKIE_NAME, SESSION_DURATION_MS, sessionOptions } from "./config";
import { hashNewPassword, verifyPassword } from "./passwords";
import type { SessionData } from "express-session";
import { errorHandler, requestLog } from "./http";
import express from "express";
import { mock } from "node:test";
import { provisionSessionSchema } from "./sessionSchema";
import { MAX_VIDEO_BYTES } from "../routes/upload.routes";

const protectedRoutes = [
  ["post","/api/products"],["put","/api/products/fixture"],["delete","/api/products/fixture"],
  ["get","/api/categories/all"],["post","/api/categories"],["put","/api/categories/fixture"],["delete","/api/categories/fixture"],
  ["post","/api/faq"],["put","/api/faq/fixture"],["delete","/api/faq/fixture"],
  ["put","/api/contacts/telegram"],["put","/api/settings"],["post","/api/upload"],["post","/api/admin/update-credentials"],
] as const;
const publicRoutes = [
  "/health/ready","/api/products","/api/products/fixture-product","/api/categories","/api/faq",
  "/api/contacts","/api/content","/api/content/about","/api/settings","/products/fixture-product",
];

for (const [method,path] of protectedRoutes) {
  test(`${method.toUpperCase()} ${path} rejects anonymous calls before parsing or storage`, async () => {
    const h = await harness();
    // Malformed JSON is deliberate: a parser before requireAdmin would return 400.
    const response = await request(h.app)[method](path).set("Content-Type","application/json").send("{");
    assert.equal(response.status,401);
    assert.equal(response.body.code,"AUTH_REQUIRED");
    assert.deepEqual(h.calls,[]);
    assert.equal(h.uploadParses(),0);
    assert.deepEqual(h.uploads,[]);
  });
}
for (const path of publicRoutes) {
  test(`public GET ${path} remains accessible without cookies`, async () => {
    const h = await harness();
    assert.equal((await request(h.app).get(path)).status,200);
    assert.equal(h.store.sets,0);
  });
}
test("public settings defaults are returned without a write",async()=>{
  const h = await harness({noSettings:true});
  const response=await request(h.app).get("/api/settings");
  assert.equal(response.status,200);
  assert.equal(response.body.siteName,"DeeDo ZeeYo");
  assert.deepEqual(h.calls,["getSiteSettings"]);
  // Verify the production storage read has no insert/update path as well.
  const source=await readFile("server/storage.ts","utf8");
  const dbClass=source.slice(source.indexOf("export class DbStorage"));
  const readMethod=dbClass.slice(dbClass.indexOf("async getSiteSettings"),dbClass.indexOf("async updateSiteSettings"));
  assert.equal(/db\.(insert|update|delete)/.test(readMethod),false);
});
test("legacy login creates a safe cookie and session without updating the credential",async()=>{
  const h=await harness();
  assert.equal((await h.agent.get("/api/admin/session")).status,401);
  const login=await h.login();
  assert.equal(login.status,200);
  assert.deepEqual(login.body,{authenticated:true,admin:{id:h.user.id,username:h.user.username}});
  const cookies=login.headers["set-cookie"] as unknown as string[];
  assert.ok(cookies[0].startsWith(SESSION_COOKIE_NAME+"="));
  assert.match(cookies[0],/HttpOnly/);
  assert.match(cookies[0],/SameSite=Lax/);
  assert.match(cookies[0],/Path=\//);
  assert.equal(h.user.password===h.originalHash,true);
  assert.equal(h.calls.includes("updateUser"),false);
  assert.equal((await h.agent.get("/api/admin/session")).status,200);
  assert.equal((await h.agent.get("/api/categories/all")).status,200);
  assert.equal(h.store.destroys>=1,true); // express-session.regenerate destroys old ID.
  assert.equal(h.store.sets>=1,true);
});
test("production cookie is Secure behind the trusted HTTPS proxy",async()=>{
  const h=await harness({production:true});
  const response=await request(h.app).post("/api/admin/login")
    .set("X-Forwarded-Proto","https").send({username:h.user.username,password:"old"});
  assert.equal(response.status,200);
  assert.match(String(response.headers["set-cookie"]),/; Secure/);
  assert.equal(h.app.get("trust proxy"),1);
  assert.equal(sessionOptions({production:true,secret:"test",allowedOrigins:[]}).saveUninitialized,false);
  assert.equal(sessionOptions({production:true,secret:"test",allowedOrigins:[]}).resave,false);
  assert.equal(sessionOptions({production:true,secret:"test",allowedOrigins:[]}).rolling,false);
});
test("unknown username and invalid password return indistinguishable rejection",async()=>{
  const h=await harness();
  const unknown=await request(h.app).post("/api/admin/login").send({username:"missing",password:"wrong"});
  const wrong=await request(h.app).post("/api/admin/login").send({username:h.user.username,password:"wrong"});
  assert.equal(unknown.status,401); assert.equal(wrong.status,401);
  assert.deepEqual(unknown.body,wrong.body);
  assert.equal(unknown.headers["set-cookie"],undefined);
  assert.equal(h.store.sets,0);
});
test("login rate limits after five failed attempts",async()=>{
  const h=await harness();
  for(let n=0;n<5;n++) assert.equal((await request(h.app).post("/api/admin/login").send({username:"missing",password:"wrong"})).status,401);
  const response=await request(h.app).post("/api/admin/login").send({username:"missing",password:"wrong"});
  assert.equal(response.status,429); assert.equal(response.body.code,"RATE_LIMITED");
});
test("successful logins do not consume the failed-attempt budget",async()=>{
  const h=await harness();
  for(let n=0;n<6;n++) assert.equal((await h.login()).status,200);
});
test("logout destroys persisted identity, clears cookie, and is idempotent",async()=>{
  const h=await harness(); await h.login();
  const response=await h.agent.post("/api/admin/logout");
  assert.equal(response.status,200);
  assert.match(String(response.headers["set-cookie"]),/Expires=Thu, 01 Jan 1970/);
  assert.match(String(response.headers["set-cookie"]),/Path=\//);
  assert.equal((await h.agent.get("/api/admin/session")).status,401);
  assert.equal((await h.agent.put("/api/settings").send({})).status,401);
  assert.equal((await h.agent.post("/api/admin/logout")).status,200);
});
test("absolute session expiry prevents authorization even if cookie is replayed",async()=>{
  const h=await harness(); await h.login();
  await new Promise<void>((resolve,reject)=>h.store.all((error,sessions)=>{
    if(error)return reject(error);
    const entry=Object.entries(sessions!)[0];
    const data=entry[1] as SessionData;
    data.authenticatedAt=Date.now()-SESSION_DURATION_MS-1;
    h.store.set(entry[0],data,()=>resolve());
  }));
  assert.equal((await h.agent.get("/api/admin/session")).status,401);
});
test("login rotates the prior session identifier and invalidates the old cookie",async()=>{
  const h=await harness();
  const first=await h.login();
  const firstCookie=String(first.headers["set-cookie"][0]).split(";")[0];
  const second=await h.login();
  const secondCookie=String(second.headers["set-cookie"][0]).split(";")[0];
  assert.equal(firstCookie!==secondCookie,true);
  assert.equal((await request(h.app).get("/api/admin/session").set("Cookie",firstCookie)).status,401);
});
test("session save failure returns safe error and does not authenticate",async()=>{
  const h=await harness(); h.store.failSave=true;
  const response=await h.login();
  assert.equal(response.status,500);
  assert.equal(response.body.code,"AUTH_ERROR");
  assert.equal(JSON.stringify(response.body).includes("synthetic store"),false);
  assert.equal((await h.agent.get("/api/admin/session")).status,401);
});
test("missing or placeholder SESSION_SECRET fails without reflecting the value",()=>{
  for(const secret of [undefined,"","  ","change-me","placeholder","secret"]) {
    assert.throws(()=>readSecurityConfig({NODE_ENV:"production",SESSION_SECRET:secret}),/non-placeholder SESSION_SECRET is required/);
  }
  const options=readSecurityConfig({NODE_ENV:"production",SESSION_SECRET:"isolated-test-secret"});
  assert.equal(options.production,true);
});
for(const password of ["1234567","","        ","x".repeat(129),"FIXTURE-ADMIN"]) {
  test(`new password policy rejects case length=${password.length} without changing fixture credentials`,async()=>{
    const h=await harness(); await h.login();
    const response=await h.agent.post("/api/admin/update-credentials").send({currentPassword:"old",newPassword:password});
    assert.equal(response.status,400);
    assert.equal(h.calls.includes("updateUser"),false);
  });
}
for(const password of ["12345678","has spaces here","Symbols!@#$","x".repeat(128)]) {
  test(`valid password case length=${password.length} is hashed and rotates the session`,async()=>{
    const h=await harness();
    const initial=await h.login();
    const oldCookie=String(initial.headers["set-cookie"][0]).split(";")[0];
    const response=await h.agent.post("/api/admin/update-credentials").send({currentPassword:"old",newPassword:password});
    assert.equal(response.status,200);
    assert.equal(h.user.password!==password,true);
    assert.equal(await verifyPassword(password,h.user.password),true);
    assert.equal(JSON.stringify(response.body).includes(h.user.password),false);
    assert.equal(JSON.stringify(response.body).includes('"password"'),false);
    assert.equal((await request(h.app).get("/api/admin/session").set("Cookie",oldCookie)).status,401);
    assert.equal((await h.agent.get("/api/admin/session")).status,200);
  });
}
test("new long passwords use all bytes, including after bcrypt's legacy 72-byte limit",async()=>{
  const password="a".repeat(100)+"suffix";
  const hash=await hashNewPassword(password);
  assert.equal(await verifyPassword(password,hash),true);
  assert.equal(await verifyPassword("a".repeat(100)+"other",hash),false);
});
test("username update uses session user ID, not a body-supplied username",async()=>{
  const h=await harness(); await h.login();
  const response=await h.agent.post("/api/admin/update-credentials")
    .send({currentUsername:"unrelated",currentPassword:"old",newUsername:"renamed-fixture"});
  assert.equal(response.status,200);
  assert.equal(h.calls.includes("getUser"),true);
  assert.equal((await h.agent.get("/api/admin/session")).body.admin.username,"renamed-fixture");
  assert.equal(h.user.password===h.originalHash,true);
});
test("current password remains required even with a session",async()=>{
  const h=await harness(); await h.login();
  assert.equal((await h.agent.post("/api/admin/update-credentials").send({currentPassword:"wrong",newUsername:"changed"})).status,401);
  assert.equal(h.calls.includes("updateUser"),false);
});
test("combined username/password changes use the new username for password policy",async()=>{
  const h=await harness(); await h.login();
  assert.equal((await h.agent.post("/api/admin/update-credentials").send({currentPassword:"old",newUsername:"NewAdmin",newPassword:"newadmin"})).status,400);
  const response=await h.agent.post("/api/admin/update-credentials").send({currentPassword:"old",newUsername:"NewAdmin",newPassword:" not-trimmed "});
  assert.equal(response.status,200);
  assert.equal(await verifyPassword(" not-trimmed ",h.user.password),true);
  assert.equal(await verifyPassword("not-trimmed",h.user.password),false);
  assert.equal((await h.agent.get("/api/admin/session")).body.admin.username,"NewAdmin");
});
test("same-origin JSON allowed; foreign and null origins rejected without storage",async()=>{
  const h=await harness(); await h.login();
  h.calls.length=0;
  const same=await h.agent.put("/api/settings").set("Host","store.example").set("Origin","http://store.example").send({});
  assert.equal(same.status,200);
  h.calls.length=0;
  for(const origin of ["https://foreign.example","null","not-an-origin"]) {
    const response=await h.agent.put("/api/settings").set("Host","store.example").set("Origin",origin).send({});
    assert.equal(response.status,403);
  }
  assert.deepEqual(h.calls,[]);
});
test("explicit allow-list origin accepted and missing-Origin policy enforced",async()=>{
  const h=await harness({allowedOrigins:["https://trusted.example"]}); await h.login();
  assert.equal((await h.agent.put("/api/settings").set("Origin","https://trusted.example").send({})).status,200);
  assert.equal((await h.agent.put("/api/settings").send({})).status,200);
  assert.equal((await h.agent.put("/api/settings").set("Sec-Fetch-Site","cross-site").send({})).status,403);
});
test("foreign-origin login is rejected before credential lookup",async()=>{
  const h=await harness();
  assert.equal((await request(h.app).post("/api/admin/login").set("Origin","https://foreign.example").send({username:"x",password:"y"})).status,403);
  assert.deepEqual(h.calls,[]);
});
const png=Buffer.from([137,80,78,71,13,10,26,10,0,0,0,0]);
const mp4=Buffer.alloc(24);
mp4.writeUInt32BE(24,0);
mp4.write("ftyp",4,"ascii");
mp4.write("isom",8,"ascii");
mp4.writeUInt32BE(0,12);
mp4.write("isommp42",16,"ascii");
const webm=Buffer.from([
  0x1a,0x45,0xdf,0xa3,0x97,
  0x42,0x86,0x81,0x01,
  0x42,0xf7,0x81,0x01,
  0x42,0xf2,0x81,0x04,
  0x42,0xf3,0x81,0x08,
  0x42,0x82,0x84,0x77,0x65,0x62,0x6d,
]);
const mov=Buffer.alloc(24);
mov.writeUInt32BE(24,0);
mov.write("ftyp",4,"ascii");
mov.write("qt  ",8,"ascii");
mov.writeUInt32BE(0,12);
mov.write("qt  qt  ",16,"ascii");
test("anonymous multipart request never reaches upload parsing",async()=>{
  const h=await harness();
  const response=await request(h.app).post("/api/upload").attach("files",png,{filename:"fixture.png",contentType:"image/png"});
  assert.equal(response.status,401);
  assert.equal(h.uploadParses(),0); assert.equal(h.uploads.length,0);
});
test("anonymous video multipart request never reaches upload parsing",async()=>{
  const h=await harness();
  const response=await request(h.app).post("/api/upload").set("X-Upload-Kind","video")
    .attach("files",mp4,{filename:"fixture.mp4",contentType:"video/mp4"});
  assert.equal(response.status,401);
  assert.equal(h.uploadParses(),0); assert.equal(h.uploads.length,0);
});
test("same-origin multipart uses generated safe names, foreign origin stops before parsing",async()=>{
  const h=await harness(); await h.login();
  const valid=await h.agent.post("/api/upload").set("Host","store.example").set("Origin","http://store.example")
    .attach("files",png,{filename:"../../private.png",contentType:"image/png"});
  assert.equal(valid.status,200);
  assert.equal(h.uploadParses(),1);
  assert.match(h.uploads[0].fileName,/^[a-f0-9-]{36}\.png$/);
  assert.equal(h.uploads[0].folder,"products-images");
  const foreign=await h.agent.post("/api/upload").set("Origin","https://foreign.example")
    .attach("files",png,{filename:"fixture.png",contentType:"image/png"});
  assert.equal(foreign.status,403);
  assert.equal(h.uploadParses(),1); assert.equal(h.uploads.length,1);
});
test("MIME and signature mismatch, SVG and oversized images are rejected before R2",async()=>{
  const h=await harness(); await h.login();
  assert.equal((await h.agent.post("/api/upload").attach("files",Buffer.from("not png"),{filename:"fake.png",contentType:"image/png"})).status,400);
  assert.equal((await h.agent.post("/api/upload").attach("files",Buffer.from("<svg/>"),{filename:"image.svg",contentType:"image/svg+xml"})).status,415);
  assert.equal((await h.agent.post("/api/upload").attach("files",Buffer.alloc(8*1024*1024+1),{filename:"big.png",contentType:"image/png"})).status,400);
  assert.equal(h.uploads.length,0);
});
test("authenticated MOV, MP4 and WebM uploads store MP4 with the existing URL response shape",async()=>{
  const h=await harness(); await h.login();
  for (const {buffer,filename,contentType} of [
    {buffer:mp4,filename:"clip.mp4",contentType:"video/mp4"},
    {buffer:webm,filename:"clip.webm",contentType:"video/webm"},
    {buffer:mov,filename:"clip.mov",contentType:"video/quicktime"},
    {buffer:mp4,filename:"iso-brand.mov",contentType:"video/quicktime"},
  ]) {
    const response=await h.agent.post("/api/upload").set("X-Upload-Kind","video")
      .attach("files",buffer,{filename,contentType});
    assert.equal(response.status,200);
    assert.deepEqual(Object.keys(response.body),["urls"]);
    assert.equal(response.body.urls[0],`https://example.com/products-video/${h.uploads.at(-1)?.fileName}`);
  }
  assert.equal(h.uploads.length,4);
  assert.deepEqual(h.uploads.map(upload=>upload.folder),["products-video","products-video","products-video","products-video"]);
  assert.deepEqual(h.uploads.map(upload=>upload.contentType),["video/mp4","video/mp4","video/mp4","video/mp4"]);
  assert.ok(h.uploads.every(upload=>/^[a-f0-9-]{36}\.mp4$/.test(upload.fileName)));
  assert.ok(h.uploads.every(upload=>upload.byteLength===upload.contentLength));
  assert.ok(h.lastVideoTempDir());
  await assert.rejects(access(h.lastVideoTempDir()!));
});
test("video MIME, container signatures, one-file count and size are enforced before R2",async()=>{
  const h=await harness(); await h.login();
  const unsupported=await h.agent.post("/api/upload").set("X-Upload-Kind","video")
    .attach("files",Buffer.from("not a video"),{filename:"clip.avi",contentType:"video/avi"});
  assert.equal(unsupported.status,415);

  const badMov=await h.agent.post("/api/upload").set("X-Upload-Kind","video")
    .attach("files",Buffer.from("not a mov"),{filename:"clip.mov",contentType:"video/quicktime"});
  assert.equal(badMov.status,400);

  const badMp4=await h.agent.post("/api/upload").set("X-Upload-Kind","video")
    .attach("files",Buffer.from("not an mp4"),{filename:"clip.mp4",contentType:"video/mp4"});
  assert.equal(badMp4.status,400);

  const matroska=Buffer.from([0x1a,0x45,0xdf,0xa3,0x8b,0x42,0x82,0x88,...Buffer.from("matroska")]);
  const badWebm=await h.agent.post("/api/upload").set("X-Upload-Kind","video")
    .attach("files",matroska,{filename:"clip.webm",contentType:"video/webm"});
  assert.equal(badWebm.status,400);

  const tooMany=await h.agent.post("/api/upload").set("X-Upload-Kind","video")
    .attach("files",mp4,{filename:"one.mp4",contentType:"video/mp4"})
    .attach("files",webm,{filename:"two.webm",contentType:"video/webm"});
  assert.equal(tooMany.status,400);

  const oversized=await h.agent.post("/api/upload").set("X-Upload-Kind","video")
    .attach("files",Buffer.alloc(MAX_VIDEO_BYTES+1),{filename:"large.mp4",contentType:"video/mp4"});
  assert.equal(oversized.status,400);
  assert.equal(h.uploads.length,0);
});
test("video conversion failures do not upload and temporary files are removed",async()=>{
  const h=await harness(); await h.login(); h.failVideoProcessing();
  const response=await h.agent.post("/api/upload").set("X-Upload-Kind","video")
    .attach("files",mp4,{filename:"clip.mp4",contentType:"video/mp4"});
  assert.equal(response.status,422);
  assert.equal(h.uploads.length,0);
  assert.ok(h.lastVideoTempDir());
  await assert.rejects(access(h.lastVideoTempDir()!));
});
test("file-count limit and entire-batch validation run before any upload",async()=>{
  const h=await harness(); await h.login();
  let req=h.agent.post("/api/upload");
  for(let i=0;i<11;i++)req=req.attach("files",png,{filename:"fixture.png",contentType:"image/png"});
  assert.equal((await req).status,400);
  const mixed=await h.agent.post("/api/upload")
    .attach("files",png,{filename:"good.png",contentType:"image/png"})
    .attach("files",Buffer.from("invalid"),{filename:"bad.png",contentType:"image/png"});
  assert.equal(mixed.status,400);assert.equal(h.uploads.length,0);
});
test("Helmet is active and framework disclosure is disabled",async()=>{
  const h=await harness();
  const response=await request(h.app).get("/api/products");
  assert.equal(response.headers["x-powered-by"],undefined);
  assert.equal(response.headers["x-content-type-options"],"nosniff");
  assert.equal(response.headers["x-frame-options"],"SAMEORIGIN");
  assert.equal(response.headers["cache-control"],"no-store");
});

const authorizedCases = [
  ["post","/api/products",{name:{en:"Fixture",my:"Fixture"},description:{en:"Fixture",my:"Fixture"},quality:"fixture",images:[]},"createProduct"],
  ["put","/api/products/fixture",{},"updateProduct"],
  ["delete","/api/products/fixture",{},"deleteProduct"],
  ["post","/api/categories",{name:{en:"Fixture",my:"Fixture"},slug:"fixture"},"createCategory"],
  ["put","/api/categories/fixture",{},"updateCategory"],
  ["delete","/api/categories/fixture",{},"deleteCategory"],
  ["post","/api/faq",{question:{en:"Fixture",my:"Fixture"},answer:{en:"Fixture",my:"Fixture"}},"createFaqItem"],
  ["put","/api/faq/fixture",{},"updateFaqItem"],
  ["delete","/api/faq/fixture",{},"deleteFaqItem"],
  ["put","/api/contacts/telegram",{},"updateContactInfo"],
  ["put","/api/settings",{},"updateSiteSettings"],
] as const;
for(const [method,path,body,called] of authorizedCases) {
  test(`authenticated ${method.toUpperCase()} ${path} reaches its isolated storage method`,async()=>{
    const h=await harness();await h.login();h.calls.length=0;
    const response=await h.agent[method](path).send(body);
    assert.ok([200,201].includes(response.status));
    assert.deepEqual(h.calls,[called]);
  });
}
test("safe logger never records body, cookie, credentials or response data",async()=>{
  const lines: string[]=[];
  const log=mock.method(console,"log",(...values:unknown[])=>lines.push(values.map(String).join(" ")));
  try {
    const app=express();app.use(requestLog);app.use(express.json());
    app.post("/api/fixture",(_req,res)=>res.json({password:"SYNTHETIC_PRIVATE_MARKER",session:"SYNTHETIC_PRIVATE_MARKER"}));
    await request(app).post("/api/fixture").set("Cookie","SYNTHETIC_PRIVATE_MARKER").send({password:"SYNTHETIC_PRIVATE_MARKER"});
    assert.equal(lines.length,1);
    assert.equal(lines.join("").includes("SYNTHETIC_PRIVATE_MARKER"),false);
    assert.deepEqual(Object.keys(JSON.parse(lines[0])).sort(),["durationMs","method","route","status"]);
  } finally {log.mock.restore();}
});
test("global errors do not return internals or rethrow after responding",async()=>{
  const app=express();
  app.get("/fixture",(_req,_res,next)=>next(new Error("SYNTHETIC_PRIVATE_MARKER")));
  app.use(errorHandler);
  const response=await request(app).get("/fixture");
  assert.equal(response.status,500);
  assert.deepEqual(response.body,{message:"Internal server error",code:"INTERNAL_ERROR"});
  // Process is still alive and can answer the same request again.
  assert.equal((await request(app).get("/fixture")).status,500);
});
test("upload errors return safe messages rather than internal R2 details",async()=>{
  const h=await harness();await h.login();h.failUploads();
  const response=await h.agent.post("/api/upload").attach("files",png,{filename:"fixture.png",contentType:"image/png"});
  assert.equal(response.status,500);
  assert.equal(response.body.code,"UPLOAD_FAILED");
  assert.equal(JSON.stringify(response.body).includes("SENSITIVE_SYNTHETIC_R2_ERROR"),false);
});
test("session destruction failure does not claim successful logout",async()=>{
  const h=await harness();await h.login();h.store.failDestroy=true;
  assert.equal((await h.agent.post("/api/admin/logout")).status,500);
});
test("regeneration failure cannot establish a new authenticated session",async()=>{
  const h=await harness();h.store.failDestroy=true;
  assert.equal((await h.login()).status,500);
  assert.equal(h.store.sets,0);
  assert.equal((await h.agent.get("/api/admin/session")).status,401);
});
test("HTTP production traffic never receives the secure session cookie",async()=>{
  const h=await harness({production:true});
  const response=await request(h.app).post("/api/admin/login").send({username:h.user.username,password:"old"});
  assert.equal(response.headers["set-cookie"],undefined);
});
test("production session store configuration never defaults to MemoryStore",async()=>{
  const source=await readFile("server/security/sessionStore.ts","utf8");
  assert.match(source,/connectPgSimple\(session\)/);
  assert.match(source,/connectionString: resolveDatabaseUrl\(\)/);
  assert.match(source,/createTableIfMissing: false/);
  assert.match(source,/disableTouch: true/);
  assert.equal(source.includes("MemoryStore"),false);
  const imports=await readFile("server/security/testHarness.ts","utf8");
  assert.equal(/^import(?! type).*from ["']\.\.\/(database|storage|r2-client)["']/m.test(imports),false);
});
test("session-table setup is additive and does not alter application tables",async()=>{
  const statements:string[]=[];
  await provisionSessionSchema(async statement=>{statements.push(statement);});
  assert.equal(statements.length,2);
  assert.match(statements[0],/CREATE TABLE IF NOT EXISTS "user_sessions"/);
  assert.match(statements[1],/CREATE INDEX IF NOT EXISTS/);
  assert.equal(statements.some(sql=>/\b(DROP|ALTER|DELETE|UPDATE|INSERT)\b/.test(sql)),false);
});
