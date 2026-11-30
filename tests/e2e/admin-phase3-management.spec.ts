import { mkdir } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { expect, test, type Page, type TestInfo } from "@playwright/test";

const faqItems = [
  {
    id: "faq-order-four",
    question: { en: "Second by display order", my: "အစဉ်လိုက် ဒုတိယမေးခွန်း" },
    answer: { en: "A concise English answer preview.", my: "မြန်မာလို အဖြေတို" },
    order: 4,
    isActive: true,
  },
  {
    id: "faq-order-one",
    question: { en: "First by display order", my: "အစဉ်လိုက် ပထမမေးခွန်း" },
    answer: { en: "Another short answer.", my: "နောက်ထပ် အဖြေတို" },
    order: 1,
    isActive: false,
  },
];

const longCategoryName =
  "A very long English category name that should wrap inside the card without moving its actions outside the viewport";
const longCategoryMyanmar =
  "ရှည်လျားသော မြန်မာအမျိုးအစားအမည်ကို မျက်နှာပြင်အပြင်သို့ မထွက်ဘဲ ကတ်အတွင်း အဆင်ပြေစွာ စာကြောင်းခွဲဖော်ပြရမည်";

const categories = [
  {
    id: "category-long",
    slug: "long-category",
    name: { en: longCategoryName, my: longCategoryMyanmar },
    className: null,
    order: 8,
    isActive: false,
  },
  {
    id: "category-short",
    slug: "short-category",
    name: { en: "Indoor", my: "အင်ဒိုး" },
    className: null,
    order: 4,
    isActive: true,
  },
];

const longContactUrl = `https://messenger.example.com/customer-support/${"long-contact-path-".repeat(12)}`;
const contacts = [
  {
    id: "contact-telegram",
    platform: "telegram",
    url: longContactUrl,
    qrCode: "/broken-phase3-qr.png",
    isActive: true,
  },
];

type MockOptions = { failPaths?: string[]; emptyPaths?: string[]; holdPaths?: string[] };

async function mockAdminApi(page: Page, options: MockOptions = {}) {
  const calls: Array<{ method: string; path: string }> = [];
  const mutations: Array<{ method: string; path: string; body?: unknown }> = [];
  const failingPaths = new Set(options.failPaths ?? []);
  const emptyPaths = new Set(options.emptyPaths ?? []);
  const heldResponses = new Map<string, Promise<void>>();
  const releaseHeldResponse = new Map<string, () => void>();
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

    if (method === "GET" && path === "/api/admin/session") {
      await route.fulfill({
        json: { authenticated: true, admin: { id: "phase-three-fixture", username: "fixture-admin" } },
      });
      return;
    }

    if (method === "GET" && failingPaths.has(path)) {
      await route.fulfill({ status: 503, json: { message: "Synthetic test-only load failure" } });
      return;
    }

    if (method === "GET" && path === "/api/faq") {
      await route.fulfill({ json: emptyPaths.has(path) ? [] : faqItems });
      return;
    }
    if (method === "GET" && (path === "/api/categories" || path === "/api/categories/all")) {
      await route.fulfill({ json: emptyPaths.has(path) ? [] : categories });
      return;
    }
    if (method === "GET" && path === "/api/contacts") {
      await route.fulfill({ json: emptyPaths.has(path) ? [] : contacts });
      return;
    }
    if (method === "GET" && path === "/api/products") {
      await route.fulfill({ json: [] });
      return;
    }

    if (method !== "GET") {
      mutations.push({
        method,
        path,
        body: request.postData() ? request.postDataJSON() : undefined,
      });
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

async function openManagement(
  page: Page,
  section: "faq" | "categories" | "contacts",
  width: number,
  height: number,
  options: MockOptions = {},
) {
  const api = await mockAdminApi(page, options);
  await page.setViewportSize({ width, height });
  await page.goto("/admin");
  await expect(page.getByTestId("admin-current-section-title")).toHaveText("Dashboard");

  if (width < 768) {
    await page.getByTestId("button-toggle-sidebar").click();
    await page.getByTestId(`button-nav-${section}-mobile`).click();
  } else {
    await page.getByTestId(`button-nav-${section}`).click();
  }

  await expect(page.getByTestId(`page-${section === "faq" ? "faq-management" : section === "categories" ? "category-management" : "contact-management"}`)).toBeVisible();
  return api;
}

async function saveScreenshot(page: Page, testInfo: TestInfo, fileName: string) {
  const path = resolve(testInfo.config.rootDir, "test-results", "admin-phase3", fileName);
  await mkdir(dirname(path), { recursive: true });
  await page.screenshot({ path, fullPage: true });
}

async function documentHasNoHorizontalOverflow(page: Page) {
  return page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);
}

test("FAQ uses mobile cards, one heading and add action, and keeps long bilingual content in viewport", async ({ page }, testInfo) => {
  const { calls } = await openManagement(page, "faq", 390, 844);

  await expect(page.getByTestId("faq-card-list")).toBeVisible();
  await expect(page.getByTestId("faq-desktop-table")).toBeHidden();
  await expect(page.getByRole("heading", { name: "FAQ Management", exact: true })).toHaveCount(1);
  await expect(page.getByRole("button", { name: "Add FAQ Item", exact: true })).toHaveCount(1);
  await expect(page.getByTestId("faq-card-1").getByText("Second by display order")).toBeVisible();
  await expect(page.getByTestId("faq-card-1").getByText("အစဉ်လိုက် ဒုတိယမေးခွန်း")).toBeVisible();
  await expect(page.getByTestId("button-edit-faq-0")).toHaveAccessibleName("Edit FAQ: First by display order");
  expect(calls.filter((call) => call.method === "GET" && call.path === "/api/faq")).toHaveLength(1);
  expect(await documentHasNoHorizontalOverflow(page)).toBe(true);
  await saveScreenshot(page, testInfo, "faq-cards-390x844.png");
});

test("FAQ desktop table contains its scroll and supports keyboard sorting at md and above", async ({ page }, testInfo) => {
  await openManagement(page, "faq", 1440, 900);
  await expect(page.getByTestId("faq-desktop-table")).toBeVisible();
  await expect(page.getByTestId("faq-card-list")).toBeHidden();
  const orderHeader = page.locator('th[aria-sort]');
  const sortButton = page.getByTestId("header-order");
  await expect(orderHeader).toHaveAttribute("aria-sort", "ascending");
  await expect(page.getByTestId("row-faq-0")).toContainText("First by display order");

  await sortButton.focus();
  await page.keyboard.press("Enter");
  await expect(orderHeader).toHaveAttribute("aria-sort", "descending");
  await expect(page.getByTestId("row-faq-0")).toContainText("Second by display order");
  await expect(sortButton).toHaveAccessibleName("Sort by display order, currently descending");
  expect(await documentHasNoHorizontalOverflow(page)).toBe(true);
  await saveScreenshot(page, testInfo, "faq-table-1440x900.png");
});

test("FAQ form keeps its existing bilingual payload and mutation endpoint", async ({ page }) => {
  const { mutations } = await openManagement(page, "faq", 390, 844);
  await page.getByTestId("button-add-faq").click();
  await page.getByTestId("input-question-en").fill("How do I place an order?");
  await page.getByTestId("input-question-my").fill("ဘယ်လို မှာယူရမလဲ။");
  await page.getByTestId("input-answer-en").fill("Contact the shop through a listed channel.");
  await page.getByTestId("input-answer-my").fill("ဖော်ပြထားသော လမ်းကြောင်းမှ ဆက်သွယ်ပါ။");
  await page.getByTestId("button-submit").click();

  await expect.poll(() => mutations.find((item) => item.method === "POST" && item.path === "/api/faq")).toBeTruthy();
  expect(mutations.find((item) => item.method === "POST" && item.path === "/api/faq")?.body).toEqual({
    question: { en: "How do I place an order?", my: "ဘယ်လို မှာယူရမလဲ။" },
    answer: { en: "Contact the shop through a listed channel.", my: "ဖော်ပြထားသော လမ်းကြောင်းမှ ဆက်သွယ်ပါ။" },
    order: 0,
    isActive: true,
  });
});

test("FAQ loading failure has a visible retry state", async ({ page }) => {
  const { calls } = await openManagement(page, "faq", 390, 844, { failPaths: ["/api/faq"] });
  await expect(page.getByTestId("faq-error")).toBeVisible();
  await expect(page.getByRole("button", { name: "Retry" })).toBeVisible();
  expect(calls.some((call) => call.method === "GET" && call.path === "/api/faq")).toBe(true);
});

test("FAQ and category have distinct empty states", async ({ page }) => {
  await openManagement(page, "faq", 390, 844, {
    emptyPaths: ["/api/faq", "/api/categories", "/api/categories/all"],
  });
  await expect(page.getByTestId("faq-card-list").getByText("No FAQ items yet")).toBeVisible();
  await expect(page.getByRole("button", { name: "Add FAQ Item", exact: true })).toBeVisible();

  await page.getByTestId("button-toggle-sidebar").click();
  await page.getByTestId("button-nav-categories-mobile").click();
  await expect(page.getByText("No categories yet")).toBeVisible();
  await expect(page.getByTestId("button-add-category")).toBeVisible();
});

test("category names wrap and actions stay inside a 320px viewport", async ({ page }, testInfo) => {
  await openManagement(page, "categories", 320, 720);
  const card = page.getByTestId("category-card-long-category");
  await expect(card).toBeVisible();
  await expect(card).toContainText(longCategoryName);
  await expect(card).toContainText(longCategoryMyanmar);
  await expect(card.getByText("Inactive")).toBeVisible();
  await expect(card.getByText("Order 8")).toBeVisible();

  const viewport = await page.evaluate(() => window.innerWidth);
  for (const control of [
    page.getByTestId("category-switch-target-long-category"),
    page.getByTestId("button-edit-category-long-category"),
    page.getByTestId("button-delete-category-long-category"),
  ]) {
    const bounds = await control.boundingBox();
    expect(bounds).not.toBeNull();
    expect(bounds!.x).toBeGreaterThanOrEqual(0);
    expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(viewport);
    expect(bounds!.height).toBeGreaterThanOrEqual(44);
  }

  expect(await documentHasNoHorizontalOverflow(page)).toBe(true);
  await page.setViewportSize({ width: 390, height: 844 });
  await saveScreenshot(page, testInfo, "category-list-390x844.png");
});

test("category form is one column on mobile and preserves slug, order, and delete callbacks", async ({ page }) => {
  const { mutations } = await openManagement(page, "categories", 390, 844);
  await page.getByTestId("button-add-category").click();
  const formGrid = page.getByTestId("category-form-grid");
  const columns = await formGrid.evaluate((element) => getComputedStyle(element).gridTemplateColumns.split(/\s+/).length);
  expect(columns).toBe(1);
  await expect(page.getByLabel("Name (English)")).toBeVisible();
  await expect(page.getByLabel("Name (Myanmar)")).toBeVisible();
  await page.getByTestId("input-category-name-en").fill("Special Category");
  await page.getByTestId("input-category-name-my").fill("အထူးအမျိုးအစား");
  await page.getByTestId("button-save-category").click();

  await expect.poll(() => mutations.find((item) => item.method === "POST" && item.path === "/api/categories")).toBeTruthy();
  expect(mutations.find((item) => item.method === "POST" && item.path === "/api/categories")?.body).toEqual({
    name: { en: "Special Category", my: "အထူးအမျိုးအစား" },
    slug: "special-category",
    order: 9,
    isActive: true,
  });

  page.once("dialog", (dialog) => dialog.accept());
  await page.getByTestId("button-delete-category-long-category").click();
  await expect(page.getByRole("alertdialog")).toBeVisible();
  await page.getByTestId("button-confirm-delete-category").click();
  await expect.poll(() => mutations.find((item) => item.method === "DELETE" && item.path === "/api/categories/category-long")).toBeTruthy();
});

test("category query failure exposes a retry message", async ({ page }) => {
  await openManagement(page, "categories", 390, 844, { failPaths: ["/api/categories/all"] });
  await expect(page.getByTestId("category-error")).toBeVisible();
  await expect(page.getByRole("button", { name: "Retry" })).toBeVisible();
});

test("contact grid stays one column on mobile, two at lg, and three only at xl", async ({ page }, testInfo) => {
  await page.route("**/broken-phase3-qr.png", (route) => route.abort());
  await openManagement(page, "contacts", 390, 844);
  const grid = page.getByTestId("contact-grid");
  const columnsAt = async (width: number, height: number) => {
    await page.setViewportSize({ width, height });
    return grid.evaluate((element) => getComputedStyle(element).gridTemplateColumns.trim().split(/\s+/).length);
  };

  expect(await columnsAt(390, 844)).toBe(1);
  expect(await columnsAt(768, 1024)).toBe(1);
  expect(await columnsAt(1024, 768)).toBe(2);
  expect(await columnsAt(1280, 900)).toBe(3);
  await expect(page.getByTestId("qr-fallback-telegram")).toBeVisible();
  await expect(page.getByTestId("button-upload-qr-telegram")).toBeVisible();
  await expect(page.getByRole("link", { name: "Open Telegram contact link in a new tab" })).toHaveAttribute("target", "_blank");
  await expect(page.getByTestId("text-url-telegram")).toContainText(longContactUrl);
  expect(await documentHasNoHorizontalOverflow(page)).toBe(true);
  await page.setViewportSize({ width: 768, height: 1024 });
  await saveScreenshot(page, testInfo, "contacts-768x1024.png");
});

test("contact card saving uses its existing platform route and fields", async ({ page }) => {
  const { mutations } = await openManagement(page, "contacts", 390, 844);
  await page.getByTestId("button-edit-telegram").click();
  await page.getByTestId("input-url-telegram").fill("https://t.me/updated_shop");
  await page.getByTestId("button-save-telegram").click();

  await expect.poll(() => mutations.find((item) => item.method === "PUT" && item.path === "/api/contacts/telegram")).toBeTruthy();
  expect(mutations.find((item) => item.method === "PUT" && item.path === "/api/contacts/telegram")?.body).toEqual({
    platform: "telegram",
    url: "https://t.me/updated_shop",
    isActive: true,
  });
});

test("contact query failure exposes a retry message", async ({ page }) => {
  await openManagement(page, "contacts", 390, 844, { failPaths: ["/api/contacts"] });
  await expect(page.getByTestId("contact-error")).toBeVisible();
  await expect(page.getByRole("button", { name: "Retry" })).toBeVisible();
});

test("contact page shows a loading skeleton while contact data is pending", async ({ page }) => {
  const api = await openManagement(page, "contacts", 390, 844, { holdPaths: ["/api/contacts"] });
  await expect(page.getByTestId("contact-loading")).toBeVisible();
  api.release("/api/contacts");
  await expect(page.getByTestId("contact-grid")).toBeVisible();
});
