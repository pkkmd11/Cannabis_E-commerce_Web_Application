import { expect, test } from "@playwright/test";

test("browser storage cannot bypass session verification", async ({ page }) => {
  let privateReads = 0;
  await page.addInitScript(() => {
    // Deliberately try the removed legacy gate against DEVELOPMENT only.
    sessionStorage.setItem("adminAuth", "true");
    sessionStorage.setItem("adminUsername", "synthetic-fixture");
  });
  await page.route("**/api/admin/session", route => route.fulfill({
    status: 401, json: { authenticated: false, code: "AUTH_REQUIRED" },
  }));
  await page.route("**/api/categories/all", route => {
    privateReads++;
    return route.fulfill({ json: [] });
  });
  await page.goto("/admin");
  await expect(page).toHaveURL("/");
  await expect(page.getByTestId("button-logout")).toHaveCount(0);
  expect(privateReads).toBe(0);
});

test("session errors show retry instead of redirecting or exposing admin content", async ({ page }) => {
  let fail = true;
  await page.route("**/api/**", route => {
    if (new URL(route.request().url()).pathname === "/api/admin/session") {
      return route.fulfill(fail ? { status: 503, json: { message: "Fixture unavailable" } }
        : { json: { authenticated: true, admin: { id: "fixture", username: "fixture" } } });
    }
    return route.fulfill({ json: [] });
  });
  await page.goto("/admin");
  await expect(page.getByRole("alert")).toContainText("Unable to verify your session");
  await expect(page.getByTestId("button-logout")).toHaveCount(0);
  await expect(page).toHaveURL("/admin");
  fail = false;
  await page.getByRole("button", { name: "Retry", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Dashboard", exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { name: "Dashboard", exact: true })).toBeVisible();
});

test("login and logout use server endpoints with no browser auth marker", async ({ page }) => {
  let authenticated = false;
  let logouts = 0;
  await page.route("**/api/**", route => {
    const path = new URL(route.request().url()).pathname;
    if (path === "/api/admin/login") {
      authenticated = true;
      return route.fulfill({ json: { authenticated: true, admin: { id: "fixture", username: "fixture" } } });
    }
    if (path === "/api/admin/session") {
      return route.fulfill(authenticated
        ? { json: { authenticated: true, admin: { id: "fixture", username: "fixture" } } }
        : { status: 401, json: { authenticated: false, code: "AUTH_REQUIRED" } });
    }
    if (path === "/api/admin/logout") {
      authenticated = false; logouts++;
      return route.fulfill({ json: { authenticated: false } });
    }
    return route.fulfill({ json: [] });
  });
  await page.goto("/");
  await page.getByTestId("button-admin-login").click();
  await page.getByTestId("input-admin-username").fill("fixture");
  await page.getByTestId("input-admin-password").fill("synthetic-password");
  await page.getByRole("button", { name: "Login", exact: true }).click();
  await expect(page).toHaveURL("/admin");
  await expect(page.getByTestId("button-logout")).toBeVisible();
  expect(await page.evaluate(() => sessionStorage.getItem("adminAuth"))).toBeNull();
  expect(await page.evaluate(() => sessionStorage.getItem("adminUsername"))).toBeNull();
  await page.getByTestId("button-logout").click();
  await expect(page).toHaveURL("/");
  expect(logouts).toBe(1);
});
