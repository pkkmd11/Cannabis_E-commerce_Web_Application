import { mkdir } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { expect, test, type Page, type TestInfo } from "@playwright/test";

const categories = [
  {
    id: "category-indoor",
    name: { en: "Indoor", my: "အင်ဒိုး" },
    slug: "indoor",
    className: "bg-green-100 text-green-800",
    order: 0,
    isActive: true,
  },
  {
    id: "category-exotic",
    name: { en: "Exotic", my: "ထူးခြား" },
    slug: "exotic",
    className: null,
    order: 1,
    isActive: false,
  },
];

const faqItems = [
  {
    id: "faq-one",
    question: { en: "How do I order?", my: "ဘယ်လို မှာယူရမလဲ။" },
    answer: { en: "Use the contact page.", my: "ဆက်သွယ်ရန်စာမျက်နှာကို အသုံးပြုပါ။" },
    order: 0,
    isActive: true,
  },
  {
    id: "faq-two",
    question: { en: "When are you open?", my: "ဘယ်အချိန် ဖွင့်ပါသလဲ။" },
    answer: { en: "Check the contact details.", my: "ဆက်သွယ်ရန်အချက်အလက်ကို ကြည့်ပါ။" },
    order: 1,
    isActive: false,
  },
  {
    id: "faq-three",
    question: { en: "Can I get product details?", my: "ကုန်ပစ္စည်းအသေးစိတ်ကို ရနိုင်ပါသလား။" },
    answer: { en: "Yes, open the product card.", my: "ရပါတယ်၊ ကုန်ပစ္စည်းကတ်ကို ဖွင့်ပါ။" },
    order: 2,
    isActive: true,
  },
];

const contacts = [
  {
    id: "contact-telegram",
    platform: "telegram",
    url: "https://t.me/deedozeeyo",
    qrCode: null,
    isActive: true,
  },
];

const dashboardProducts = [
  { id: "product-active-one", isActive: true },
  { id: "product-active-two", isActive: true },
  { id: "product-inactive", isActive: false },
];

type MockOptions = {
  products?: unknown[];
  failOncePaths?: string[];
  holdPaths?: string[];
  failCredentialUpdate?: boolean;
};

async function mockAdminApi(page: Page, options: MockOptions = {}) {
  const calls: Array<{ method: string; path: string }> = [];
  const mutations: Array<{ method: string; path: string; body?: Record<string, unknown> }> = [];
  const failOncePaths = new Set(options.failOncePaths ?? []);
  const heldResponses = new Map<string, Promise<void>>();
  const releaseHeldResponse = new Map<string, () => void>();
  let username = "Demo Admin";

  for (const path of options.holdPaths ?? []) {
    let release!: () => void;
    heldResponses.set(path, new Promise<void>((resolve) => { release = resolve; }));
    releaseHeldResponse.set(path, release);
  }

  await page.route("**/api/**", async (route) => {
    const request = route.request();
    const method = request.method();
    const path = new URL(request.url()).pathname;
    calls.push({ method, path });

    if (method === "GET" && heldResponses.has(path)) {
      await heldResponses.get(path);
    }

    if (method === "GET" && failOncePaths.has(path)) {
      failOncePaths.delete(path);
      await route.fulfill({ status: 503, json: { message: "Synthetic dashboard data failure" } });
      return;
    }

    if (method === "GET" && path === "/api/admin/session") {
      await route.fulfill({
        json: { authenticated: true, admin: { id: "phase4-fixture", username } },
      });
      return;
    }
    if (method === "GET" && path === "/api/products") {
      await route.fulfill({ json: options.products ?? [] });
      return;
    }
    if (method === "GET" && (path === "/api/categories" || path === "/api/categories/all")) {
      await route.fulfill({ json: categories });
      return;
    }
    if (method === "GET" && path === "/api/faq") {
      await route.fulfill({ json: faqItems });
      return;
    }
    if (method === "GET" && path === "/api/contacts") {
      await route.fulfill({ json: contacts });
      return;
    }

    if (method !== "GET") {
      const body = request.postData() ? request.postDataJSON() as Record<string, unknown> : undefined;
      mutations.push({ method, path, body });

      if (path === "/api/admin/update-credentials") {
        if (options.failCredentialUpdate) {
          await route.fulfill({
            status: 400,
            json: { message: "The test credential update was rejected." },
          });
          return;
        }

        if (typeof body?.newUsername === "string") username = body.newUsername;
        await route.fulfill({
          json: {
            authenticated: true,
            admin: { id: "phase4-fixture", username },
            message: "Credentials updated for the test.",
          },
        });
        return;
      }

      await route.fulfill({ status: method === "POST" ? 201 : 200, json: { ok: true } });
      return;
    }

    await route.fulfill({ json: [] });
  });

  return {
    calls,
    mutations,
    release: (path: string) => releaseHeldResponse.get(path)?.(),
  };
}

async function openAdmin(page: Page, options: MockOptions = {}) {
  const api = await mockAdminApi(page, options);
  await page.goto("/admin");
  await expect(page.getByTestId("page-dashboard")).toBeVisible();
  return api;
}

async function selectSection(page: Page, section: string, width: number) {
  if (width < 768) {
    await page.getByTestId("button-toggle-sidebar").click();
    await page.getByTestId(`button-nav-${section}-mobile`).click();
  } else {
    await page.getByTestId(`button-nav-${section}`).click();
  }
}

async function saveScreenshot(page: Page, testInfo: TestInfo, fileName: string) {
  const path = resolve(testInfo.config.rootDir, "test-results", "admin-phase4", fileName);
  await mkdir(dirname(path), { recursive: true });
  await page.screenshot({ path, fullPage: false });
}

test("Dashboard totals use only the existing loaded product, category, FAQ, and contact data", async ({ page }) => {
  const { calls } = await openAdmin(page, { products: dashboardProducts });

  await expect(page.getByTestId("dashboard-metric-value-total-products")).toHaveText("3");
  await expect(page.getByTestId("dashboard-metric-value-active-products")).toHaveText("2");
  await expect(page.getByTestId("dashboard-metric-value-inactive-products")).toHaveText("1");
  await expect(page.getByTestId("dashboard-metric-value-total-categories")).toHaveText("2");
  await expect(page.getByTestId("dashboard-metric-value-active-faqs")).toHaveText("2");
  await expect(page.getByTestId("dashboard-metric-value-configured-contacts")).toHaveText("1");
  await expect(page.getByText(/revenue|sales|orders|customers|visitors|conversion/i)).toHaveCount(0);
  expect(calls.some((call) => call.method === "GET" && call.path === "/api/dashboard")).toBe(false);
  expect(calls.some((call) => call.method === "GET" && call.path === "/api/categories")).toBe(false);
});

test("Dashboard loading and error states distinguish pending data from failed data", async ({ page }) => {
  const held = await openAdmin(page, { holdPaths: ["/api/products"] });
  await expect(page.getByTestId("dashboard-metric-skeleton-total-products")).toBeVisible();
  await expect(page.getByTestId("dashboard-loading")).toBeVisible();
  held.release("/api/products");
  await expect(page.getByTestId("dashboard-metric-value-total-products")).toHaveText("0");

  const failingPage = await page.context().newPage();
  await openAdmin(failingPage, { failOncePaths: ["/api/products"] });
  await expect(failingPage.getByTestId("dashboard-error")).toBeVisible();
  await expect(failingPage.getByTestId("dashboard-metric-value-total-products")).toHaveText("—");
  await failingPage.getByRole("button", { name: "Retry totals" }).click();
  await expect(failingPage.getByTestId("dashboard-metric-value-total-products")).toHaveText("0");
  await failingPage.close();
});

test("Dashboard Quick Actions open the existing forms and sections without submitting mutations", async ({ page }) => {
  const { mutations } = await openAdmin(page);

  await page.getByTestId("button-dashboard-add-product").click();
  await expect(page.getByTestId("input-name-en")).toBeVisible();
  await page.getByRole("button", { name: "Cancel", exact: true }).click();

  await selectSection(page, "dashboard", 1440);
  await page.getByTestId("button-dashboard-add-category").click();
  await expect(page.getByTestId("category-form")).toBeVisible();
  await page.getByRole("button", { name: "Cancel", exact: true }).click();

  await selectSection(page, "dashboard", 1440);
  await page.getByTestId("button-dashboard-add-faq").click();
  await expect(page.getByTestId("input-question-en")).toBeVisible();
  await page.getByTestId("button-cancel").click();

  await selectSection(page, "dashboard", 1440);
  await page.getByTestId("button-dashboard-manage-contacts").click();
  await expect(page.getByTestId("page-contact-management")).toBeVisible();
  expect(mutations).toHaveLength(0);
});

test("Account Security uses the session username and provides accessible password visibility", async ({ page }) => {
  await page.addInitScript(() => {
    sessionStorage.setItem("adminUsername", "must-not-be-used");
  });
  await openAdmin(page);
  await selectSection(page, "settings", 1440);

  await expect(page.getByRole("heading", { name: "Account Security", exact: true })).toBeVisible();
  await expect(page.getByTestId("text-current-username")).toHaveText("Demo Admin");
  await expect(page.locator('label[for="current-password"]')).toContainText("Current password");
  await expect(page.locator('label[for="new-username"]')).toContainText("New username");
  await expect(page.getByText("Use 8–128 characters. Spaces and symbols are allowed; do not use your username.")).toBeVisible();
  await expect(page.getByTestId("input-current-password")).toHaveAttribute("type", "password");
  await page.getByTestId("button-toggle-current-password").click();
  await expect(page.getByTestId("input-current-password")).toHaveAttribute("type", "text");
  await expect(page.getByTestId("button-toggle-current-password")).toHaveAccessibleName("Hide current password");

  await page.getByTestId("button-toggle-new-password").click();
  await expect(page.getByTestId("input-new-password")).toHaveAttribute("type", "text");
  await page.getByTestId("input-new-password").fill("not-a-real-password");
  await page.getByTestId("button-toggle-confirm-password").click();
  await expect(page.getByTestId("input-confirm-password")).toHaveAttribute("type", "text");

  for (const testId of [
    "button-toggle-current-password",
    "button-toggle-new-password",
    "button-toggle-confirm-password",
  ]) {
    const bounds = await page.getByTestId(testId).boundingBox();
    expect(bounds).not.toBeNull();
    expect(bounds!.height).toBeGreaterThanOrEqual(44);
  }
  expect(await page.evaluate(() => sessionStorage.getItem("adminUsername"))).toBe("must-not-be-used");
});

test("Account Security preserves the existing credential payload and clears fields after success", async ({ page }) => {
  const { mutations } = await openAdmin(page);
  await selectSection(page, "settings", 1440);
  await page.getByTestId("input-current-password").fill("test-only-current-value");
  await page.getByTestId("input-new-username").fill("new-fixture-name");
  await page.getByTestId("button-save-settings").click();

  await expect.poll(() => mutations.find((item) => item.method === "POST" && item.path === "/api/admin/update-credentials")).toBeTruthy();
  const update = mutations.find((item) => item.method === "POST" && item.path === "/api/admin/update-credentials");
  expect(Object.keys(update!.body ?? {}).sort()).toEqual(["currentPassword", "newUsername"]);
  expect(update!.body?.newUsername).toBe("new-fixture-name");
  await expect(page.getByTestId("text-current-username")).toHaveText("new-fixture-name");
  await expect(page.getByTestId("input-current-password")).toHaveValue("");
  await expect(page.getByTestId("input-new-username")).toHaveValue("");
  await expect(page.getByTestId("input-new-password")).toHaveValue("");
  await expect(page.getByTestId("input-confirm-password")).toHaveValue("");
  await expect(page.getByText("Credentials updated for the test.", { exact: true })).toBeVisible();
});

test("Account Security retains existing error feedback after a rejected update", async ({ page }) => {
  await openAdmin(page, { failCredentialUpdate: true });
  await selectSection(page, "settings", 1440);
  await page.getByTestId("input-current-password").fill("test-only-current-value");
  await page.getByTestId("input-new-username").fill("new-fixture-name");
  await page.getByTestId("button-save-settings").click();

  await expect(page.getByText("The test credential update was rejected.", { exact: true })).toBeVisible();
  await expect(page.getByTestId("input-current-password")).toHaveValue("test-only-current-value");
  await expect(page.getByTestId("input-new-username")).toHaveValue("new-fixture-name");
});

test("all admin sections fit the required viewport widths and keep their primary actions reachable", async ({ page }, testInfo) => {
  await openAdmin(page);
  const viewportSizes = [
    { width: 320, height: 568 },
    { width: 360, height: 800 },
    { width: 390, height: 844 },
    { width: 768, height: 1024 },
    { width: 1024, height: 768 },
    { width: 1440, height: 900 },
  ];
  const sections = [
    { id: "dashboard", testId: "page-dashboard", action: "button-dashboard-add-product" },
    { id: "products", heading: "Products", action: "button-add-product" },
    { id: "categories", testId: "page-category-management", action: "button-add-category" },
    { id: "contacts", testId: "page-contact-management", action: "button-edit-telegram" },
    { id: "faq", testId: "page-faq-management", action: "button-add-faq" },
    { id: "settings", testId: "page-admin-settings", action: "button-save-settings" },
  ];

  for (const section of sections) {
    await page.setViewportSize({ width: 1440, height: 900 });
    await selectSection(page, section.id, 1440);
    const sectionLocator = section.testId
      ? page.getByTestId(section.testId)
      : page.getByRole("heading", { name: section.heading!, exact: true });
    await expect(sectionLocator).toBeVisible();

    for (const viewport of viewportSizes) {
      await page.setViewportSize(viewport);
      await page.evaluate(() => window.scrollTo(0, 0));
      await expect(sectionLocator).toBeVisible();

      const dimensions = await page.evaluate(() => ({
        width: document.documentElement.clientWidth,
        scrollWidth: document.documentElement.scrollWidth,
      }));
      expect(dimensions.scrollWidth, `${section.id} overflows at ${viewport.width}px`).toBeLessThanOrEqual(dimensions.width);

      if (section.id === "dashboard") {
        const columnCount = await page.getByTestId("dashboard-metrics").evaluate(
          (element) => getComputedStyle(element).gridTemplateColumns.trim().split(/\s+/).length,
        );
        const expectedColumns = viewport.width < 640 ? 1 : viewport.width < 1280 ? 2 : 4;
        expect(columnCount, `Dashboard columns at ${viewport.width}px`).toBe(expectedColumns);
      }

      if (viewport.width < 768) {
        const topBar = page.getByTestId("admin-current-section-title");
        await expect(topBar).toBeVisible();
        const topBarBottom = await topBar.evaluate((element) => element.closest("header")!.getBoundingClientRect().bottom);
        const mainTop = (await page.locator("main").boundingBox())?.y ?? 0;
        expect(mainTop).toBeGreaterThanOrEqual(topBarBottom - 1);
      }

      if (section.id === "categories" && viewport.width === 320) {
        await page.getByTestId("button-delete-category-indoor").click();
        const dialog = page.getByRole("alertdialog");
        await expect(dialog).toBeVisible();
        const dialogBounds = await dialog.boundingBox();
        expect(dialogBounds).not.toBeNull();
        expect(dialogBounds!.x).toBeGreaterThanOrEqual(0);
        expect(dialogBounds!.x + dialogBounds!.width).toBeLessThanOrEqual(viewport.width);
        expect(dialogBounds!.y).toBeGreaterThanOrEqual(0);
        expect(dialogBounds!.y + dialogBounds!.height).toBeLessThanOrEqual(viewport.height);
        await page.getByRole("button", { name: "Cancel", exact: true }).click();
      }

      const action = page.getByTestId(section.action);
      await action.scrollIntoViewIfNeeded();
      const actionBounds = await action.boundingBox();
      expect(actionBounds, `${section.id} action is not rendered`).not.toBeNull();
      expect(actionBounds!.x).toBeGreaterThanOrEqual(0);
      expect(actionBounds!.x + actionBounds!.width).toBeLessThanOrEqual(viewport.width);
      expect(actionBounds!.y).toBeGreaterThanOrEqual(0);
      expect(actionBounds!.y + actionBounds!.height).toBeLessThanOrEqual(viewport.height);
      expect(actionBounds!.height).toBeGreaterThanOrEqual(44);
    }
  }

  await page.setViewportSize({ width: 320, height: 568 });
  await selectSection(page, "dashboard", 320);
  await page.evaluate(() => window.scrollTo(0, 0));
  await saveScreenshot(page, testInfo, "dashboard-320x568.png");

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.evaluate(() => window.scrollTo(0, 0));
  await saveScreenshot(page, testInfo, "dashboard-1440x900.png");

  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByTestId("button-toggle-sidebar").click();
  const mobileSheet = page.getByTestId("admin-mobile-sheet");
  await expect(mobileSheet).toBeVisible();
  await expect.poll(() => mobileSheet.evaluate((element) => element.getBoundingClientRect().x)).toBe(0);
  const sheetBounds = await mobileSheet.boundingBox();
  expect(sheetBounds).not.toBeNull();
  expect(sheetBounds!.x).toBeGreaterThanOrEqual(0);
  expect(sheetBounds!.x + sheetBounds!.width).toBeLessThanOrEqual(390);
  await saveScreenshot(page, testInfo, "mobile-sheet-open-390x844.png");
  await page.keyboard.press("Escape");
  await expect(mobileSheet).toBeHidden();

  await selectSection(page, "settings", 390);
  await expect(mobileSheet).toBeHidden();
  await page.evaluate(() => window.scrollTo(0, 0));
  await saveScreenshot(page, testInfo, "account-security-390x844.png");

  await selectSection(page, "categories", 390);
  await expect(mobileSheet).toBeHidden();
  await page.evaluate(() => window.scrollTo(0, 0));
  await saveScreenshot(page, testInfo, "category-list-390x844.png");
});
