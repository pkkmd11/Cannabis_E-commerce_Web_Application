import { mkdir } from "node:fs/promises";
import { dirname } from "node:path";
import { expect, test, type Page, type TestInfo } from "@playwright/test";

const sections = [
  { id: "dashboard", label: "Dashboard" },
  { id: "products", label: "Products" },
  { id: "categories", label: "Categories" },
  { id: "contacts", label: "Contacts" },
  { id: "faq", label: "FAQ Management" },
  { id: "settings", label: "Settings" },
];

async function mockAdminApi(page: Page) {
  const calls: string[] = [];
  await page.route("**/api/**", async (route) => {
    const path = new URL(route.request().url()).pathname;
    calls.push(`${route.request().method()} ${path}`);
    if (path === "/api/admin/session") {
      await route.fulfill({
        json: {
          authenticated: true,
          admin: { id: "phase-one-fixture", username: "fixture-admin" },
        },
      });
      return;
    }
    if (path === "/api/admin/logout") {
      await route.fulfill({ json: { authenticated: false } });
      return;
    }
    await route.fulfill({ json: [] });
  });
  return calls;
}

async function openAdmin(page: Page, width: number, height: number) {
  await page.setViewportSize({ width, height });
  const calls = await mockAdminApi(page);
  await page.goto("/admin");
  await expect(page.getByRole("heading", { name: "Dashboard", exact: true })).toBeVisible();
  expect(calls).toContain("GET /api/admin/session");
  return calls;
}

async function saveViewport(page: Page, testInfo: TestInfo, filename: string) {
  const path = testInfo.outputPath(filename);
  await mkdir(dirname(path), { recursive: true });
  await page.screenshot({ path });
}

test("security preflight remains independent of the responsive admin shell", async ({ page }) => {
  const calls = await mockAdminApi(page);
  await page.addInitScript(() => {
    sessionStorage.setItem("adminAuth", "true");
    sessionStorage.setItem("adminUsername", "synthetic-only");
  });
  await page.route("**/api/admin/session", (route) =>
    route.fulfill({ status: 401, json: { authenticated: false, code: "AUTH_REQUIRED" } }),
  );
  await page.goto("/admin");
  await expect(page).toHaveURL("/");
  await expect(page.getByTestId("button-logout")).toHaveCount(0);
  expect(calls.some((call) => call === "GET /api/categories/all")).toBe(false);
});

test("mobile top bar opens the accessible Sheet, closes with Escape, and restores focus", async ({ page }) => {
  await openAdmin(page, 390, 844);
  const topBar = page.locator("header").filter({ has: page.getByTestId("button-toggle-sidebar") });
  const trigger = page.getByTestId("button-toggle-sidebar");

  await expect(topBar).toBeVisible();
  await expect(topBar).toHaveCSS("position", "sticky");
  await expect(page.getByTestId("admin-current-section-title")).toHaveText("Dashboard");
  await expect(page.getByTestId("button-toggle-sidebar")).toHaveAccessibleName("Open admin navigation");
  await expect(page.getByTestId("button-toggle-sidebar")).not.toHaveCSS("position", "fixed");
  await expect(page.getByRole("navigation", { name: "Admin sections" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /menu/i })).toHaveCount(0);

  await trigger.click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("heading", { name: "Admin navigation" })).toBeAttached();
  await expect(dialog.getByText("Choose a section to manage the DeeDo ZeeYo store.")).toBeAttached();
  await expect(dialog.getByRole("navigation", { name: "Admin sections" })).toBeVisible();
  await expect.poll(async () => (await dialog.boundingBox())?.x ?? -1).toBeGreaterThanOrEqual(0);
  const bounds = await dialog.boundingBox();
  expect(bounds).not.toBeNull();
  expect(bounds!.x).toBeGreaterThanOrEqual(0);
  expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(390);
  expect(bounds!.height).toBeLessThanOrEqual(844);
  const closeBounds = await dialog.getByRole("button", { name: "Close" }).boundingBox();
  expect(closeBounds?.width).toBeGreaterThanOrEqual(44);
  expect(closeBounds?.height).toBeGreaterThanOrEqual(44);

  for (let tab = 0; tab < 14; tab++) await page.keyboard.press("Tab");
  expect(await page.evaluate(() => Boolean(document.activeElement?.closest('[role="dialog"]')))).toBe(true);
  await page.getByRole("button", { name: "Close" }).click();
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();

  await trigger.click();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();
});

test("mobile Sheet closes through its overlay and after section selection", async ({ page }) => {
  await openAdmin(page, 390, 844);
  const trigger = page.getByTestId("button-toggle-sidebar");
  await page.evaluate(() => {
    document.querySelector("main")?.addEventListener("click", () => {
      document.body.dataset.adminMainClicked = "true";
    });
  });
  await trigger.click();
  await expect(page.getByRole("dialog")).toBeVisible();
  // The left Sheet is 320px at this width, so the exposed right edge is overlay.
  await page.mouse.click(385, 450);
  await expect(page.getByRole("dialog")).toBeHidden();
  expect(await page.locator("body").getAttribute("data-admin-main-clicked")).toBeNull();

  await trigger.click();
  await page.getByTestId("button-nav-products-mobile").click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(page.getByTestId("admin-current-section-title")).toHaveText("Products");
  await expect(page.getByTestId("button-nav-products-mobile")).toHaveCount(0);
});

test("desktop sidebar is persistent at the breakpoint and never overlays main content", async ({ page }) => {
  await openAdmin(page, 768, 1024);
  await expect(page.getByRole("navigation", { name: "Admin sections" })).toBeVisible();
  await expect(page.getByTestId("button-toggle-sidebar")).toBeHidden();
  const sidebar = page.locator("aside");
  const main = page.locator("main");
  const sidebarBox = await sidebar.boundingBox();
  const mainBox = await main.boundingBox();
  expect(sidebarBox?.width).toBe(256);
  expect(sidebarBox?.x).toBe(0);
  expect(mainBox?.x).toBeGreaterThanOrEqual(256);
});

test("all supported admin sections remain reachable; Media and Content are absent", async ({ page }) => {
  await openAdmin(page, 390, 844);
  const trigger = page.getByTestId("button-toggle-sidebar");
  for (const section of sections) {
    await trigger.click();
    const item = page.getByTestId(`button-nav-${section.id}-mobile`);
    await expect(item).toBeVisible();
    await item.click();
    await expect(page.getByRole("dialog")).toBeHidden();
    await expect(page.getByTestId("admin-current-section-title")).toHaveText(section.label);
    await trigger.click();
    await expect(page.getByTestId(`button-nav-${section.id}-mobile`)).toHaveAttribute("aria-current", "page");
    await page.keyboard.press("Escape");
  }
  await trigger.click();
  await expect(page.getByTestId("button-nav-media-mobile")).toHaveCount(0);
  await expect(page.getByTestId("button-nav-content-mobile")).toHaveCount(0);
});

test("admin shell has no page-level horizontal overflow at required viewports", async ({ page }) => {
  await openAdmin(page, 320, 568);
  await saveViewport(page, test.info(), "admin-shell-mobile-320x568.png");

  const measurements: Array<{ width: number; height: number; scrollWidth: number; clientWidth: number; mainLeft: number; headerBottom: number; mainTop: number; footerBottom: number; documentHeight: number }> = [];
  for (const { width, height } of [
    { width: 320, height: 568 },
    { width: 360, height: 800 },
    { width: 390, height: 844 },
    { width: 768, height: 1024 },
    { width: 1024, height: 768 },
    { width: 1440, height: 900 },
  ]) {
    await page.setViewportSize({ width, height });
    measurements.push(await page.evaluate(() => {
      const header = document.querySelector("header");
      const main = document.querySelector("main");
      const footer = document.querySelector("footer");
      const headerBottom = header?.getBoundingClientRect().bottom ?? 0;
      const mainRect = main?.getBoundingClientRect();
      const footerRect = footer?.getBoundingClientRect();
      return {
        width: window.innerWidth,
        height: window.innerHeight,
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
        mainLeft: mainRect?.left ?? -1,
        headerBottom,
        mainTop: mainRect?.top ?? -1,
        footerBottom: footerRect?.bottom ?? -1,
        documentHeight: document.documentElement.scrollHeight,
      };
    }));
  }
  for (const measurement of measurements) {
    expect(
      measurement.scrollWidth,
      `${measurement.width}x${measurement.height} should not overflow horizontally`,
    ).toBeLessThanOrEqual(measurement.clientWidth);
    expect(measurement.mainLeft).toBeGreaterThanOrEqual(measurement.width >= 768 ? 256 : 0);
    if (measurement.width < 768) expect(measurement.mainTop).toBeGreaterThanOrEqual(measurement.headerBottom);
    expect(Math.abs(measurement.footerBottom - measurement.documentHeight)).toBeLessThanOrEqual(2);
  }
});

test("reduced-motion preferences suppress mobile Sheet animation", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openAdmin(page, 390, 844);
  await page.getByTestId("button-toggle-sidebar").click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  const motion = await page.evaluate(() => {
    const content = document.querySelector<HTMLElement>(".admin-mobile-sheet");
    const overlay = document.querySelector<HTMLElement>(".admin-mobile-sheet-overlay");
    return {
      contentAnimation: content ? getComputedStyle(content).animationDuration : "",
      overlayAnimation: overlay ? getComputedStyle(overlay).animationDuration : "",
    };
  });
  expect(motion.contentAnimation).toBe("0s");
  expect(motion.overlayAnimation).toBe("0s");
});

test("mobile sheet and desktop shell screenshots use the requested viewport sizes", async ({ page }, testInfo) => {
  await openAdmin(page, 390, 844);
  await page.getByTestId("button-toggle-sidebar").click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect.poll(async () => (await page.getByRole("dialog").boundingBox())?.x ?? -1).toBeGreaterThanOrEqual(0);
  await saveViewport(page, testInfo, "admin-shell-mobile-sheet-390x844.png");

  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(page.getByRole("navigation", { name: "Admin sections" })).toBeVisible();
  await saveViewport(page, testInfo, "admin-shell-desktop-1440x900.png");
});

test("logout from the mobile Sheet calls the existing server endpoint", async ({ page }) => {
  const calls = await openAdmin(page, 390, 844);
  await page.getByTestId("button-toggle-sidebar").click();
  await page.getByTestId("button-logout-mobile").click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(page).toHaveURL("/");
  expect(calls).toContain("POST /api/admin/logout");
});
