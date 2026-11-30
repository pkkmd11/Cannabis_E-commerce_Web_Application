import { mkdir } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { dirname, resolve } from "node:path";
import { expect, test, type Page, type TestInfo } from "@playwright/test";

type CategoryFixture = {
  id: string;
  slug: string;
  name: { en: string; my: string };
  className: string | null;
  isActive: boolean;
};

type ProductFixture = {
  id: string;
  name: { en: string; my: string };
  description: { en: string; my: string };
  quality: string;
  images: string[];
  videos: string[];
  specifications: { en: string[]; my: string[] };
  isActive: boolean;
  stockStatus: boolean;
};

const categories: CategoryFixture[] = [
  { id: "category-indoor", slug: "indoor", name: { en: "Indoor", my: "အင်ဒိုး" }, className: "bg-green-100 text-green-900", isActive: true },
  { id: "category-exotic", slug: "exotic", name: { en: "Exotic / GACP", my: "အထူးရွေးချယ်မှု" }, className: "bg-amber-100 text-amber-900", isActive: true },
  { id: "category-greenhouse", slug: "greenhouse", name: { en: "Greenhouse", my: "ဖန်လုံအိမ်" }, className: null, isActive: true },
];

const svgImage = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' fill='%23e5eadf'/%3E%3Ccircle cx='32' cy='32' r='20' fill='%23365414'/%3E%3C/svg%3E";

function product(overrides: Partial<ProductFixture> & { id: string }): ProductFixture {
  return {
    id: overrides.id,
    name: overrides.name ?? { en: "Mango Haze Reserve", my: "သရက်သီးရနံ့ မျိုးစပ်ပန်း" },
    description: overrides.description ?? { en: "A balanced catalog sample.", my: "နမူနာဖော်ပြချက်" },
    quality: overrides.quality ?? "indoor",
    images: overrides.images ?? [svgImage],
    videos: overrides.videos ?? [],
    specifications: overrides.specifications ?? { en: ["3.5 g"], my: ["၃.၅ ဂရမ်"] },
    isActive: overrides.isActive ?? true,
    stockStatus: overrides.stockStatus ?? true,
  };
}

function makeProducts() {
  return [
    product({ id: "mango-reserve" }),
    product({
      id: "citrus-gacp",
      name: { en: "Citrus Dream GACP", my: "သံပုရာရနံ့ GACP" },
      quality: "exotic",
      isActive: false,
      stockStatus: false,
      images: [],
    }),
    product({
      id: "long-name",
      name: {
        en: "A very long English product name that should wrap without pushing the controls outside the screen",
        my: "အလွန်ရှည်လျားသော မြန်မာထုတ်ကုန်အမည်သည် ဖုန်းမျက်နှာပြင်အတွင်း စာကြောင်းခွဲ၍ ဖတ်ရှုနိုင်ရမည်",
      },
      quality: "greenhouse",
      images: ["/broken-product-image.png"],
    }),
  ];
}

async function mockApi(
  page: Page,
  initialProducts: ProductFixture[],
  options: { failProducts?: boolean; delayProductsMs?: number; delayProductUpdatesMs?: number } = {},
) {
  const calls: string[] = [];
  const mutations: Array<{ method: string; path: string; body: unknown }> = [];
  let failProducts = options.failProducts ?? false;
  await page.route("**/api/**", async (route) => {
    const request = route.request();
    const { pathname } = new URL(request.url());
    calls.push(`${request.method()} ${pathname}`);

    if (pathname === "/api/admin/session") {
      await route.fulfill({ json: { authenticated: true, admin: { id: "synthetic-admin", username: "fixture" } } });
      return;
    }
    if (pathname === "/api/products" && request.method() === "GET") {
      if (options.delayProductsMs) {
        await new Promise((resolve) => setTimeout(resolve, options.delayProductsMs));
      }
      if (failProducts) {
        await route.fulfill({ status: 503, json: { message: "synthetic catalog outage" } });
      } else {
        await route.fulfill({ json: initialProducts });
      }
      return;
    }
    if (pathname === "/api/products" && request.method() === "POST") {
      mutations.push({ method: request.method(), path: pathname, body: request.postDataJSON() });
      await route.fulfill({ status: 201, json: { id: "created-product" } });
      return;
    }
    if (pathname.startsWith("/api/products/") && request.method() === "GET") {
      const id = decodeURIComponent(pathname.slice("/api/products/".length));
      await route.fulfill({ json: initialProducts.find((item) => item.id === id) ?? initialProducts[0] });
      return;
    }
    if (pathname.startsWith("/api/products/") && request.method() === "PUT") {
      if (options.delayProductUpdatesMs) {
        await new Promise((resolve) => setTimeout(resolve, options.delayProductUpdatesMs));
      }
      mutations.push({ method: request.method(), path: pathname, body: request.postDataJSON() });
      await route.fulfill({ json: { ok: true } });
      return;
    }
    if (pathname === "/api/categories" || pathname === "/api/categories/all") {
      await route.fulfill({ json: categories });
      return;
    }
    await route.fulfill({ json: [] });
  });

  return {
    calls,
    mutations,
    setProductsError(value: boolean) {
      failProducts = value;
    },
  };
}

async function openProducts(
  page: Page,
  width = 1280,
  height = 900,
  products = makeProducts(),
  apiOptions: { failProducts?: boolean; delayProductsMs?: number; delayProductUpdatesMs?: number } = {},
) {
  const api = await mockApi(page, products, apiOptions);
  await page.setViewportSize({ width, height });
  await page.goto("/admin");
  await expect(page.getByRole("heading", { name: "Dashboard", exact: true })).toBeVisible();
  if (width < 768) {
    await page.getByTestId("button-toggle-sidebar").click();
    await page.getByTestId("button-nav-products-mobile").click();
  } else {
    await page.getByTestId("button-nav-products").click();
  }
  await expect(page.getByRole("heading", { name: "Products", exact: true })).toBeVisible();
  return api;
}

async function saveScreenshot(page: Page, testInfo: TestInfo, filename: string) {
  const path = resolve(testInfo.config.rootDir, "test-results", "admin-phase2", filename);
  await mkdir(dirname(path), { recursive: true });
  await page.screenshot({ path });
}

test("search and dynamic category/status filters stay local to the loaded catalog", async ({ page }) => {
  const api = await openProducts(page);
  const cards = page.getByTestId("product-list").locator("[data-testid^='product-card-']");
  const search = page.getByTestId("input-product-search");

  await expect(page.getByText("Manage your catalog, product details, and availability.")).toBeVisible();
  await expect(page.getByText("3 products", { exact: true })).toBeVisible();
  await expect(page.getByRole("option", { name: "Indoor" })).toBeAttached();
  await expect(page.getByRole("option", { name: "Exotic / GACP" })).toBeAttached();
  await expect(page.getByRole("option", { name: "Greenhouse" })).toBeAttached();

  await search.fill("Citrus");
  await expect(cards).toHaveCount(1);
  await expect(page.getByTestId("product-card-citrus-gacp")).toBeVisible();
  await search.fill("သံပုရာ");
  await expect(cards).toHaveCount(1);
  await expect(page.getByTestId("product-card-citrus-gacp")).toBeVisible();

  await search.fill("");
  await page.getByTestId("select-category-filter").selectOption("exotic");
  await expect(cards).toHaveCount(1);
  await page.getByTestId("select-category-filter").selectOption("all");
  await page.getByTestId("button-product-status-inactive").click();
  await expect(cards).toHaveCount(1);
  await expect(page.getByTestId("product-card-citrus-gacp")).toBeVisible();

  await search.fill("no matching product");
  await expect(page.getByRole("heading", { name: "No products match these filters" })).toBeVisible();
  await page.getByRole("button", { name: "Clear filters" }).click();
  await expect(cards).toHaveCount(3);
  expect(api.calls.filter((call) => call === "GET /api/products")).toHaveLength(1);
});

test("loading state stays visible while the product request is pending", async ({ page }) => {
  await mockApi(page, makeProducts(), { delayProductsMs: 1200 });
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/admin");
  await expect(page.getByRole("heading", { name: "Dashboard", exact: true })).toBeVisible();
  await page.getByTestId("button-nav-products").click();
  await expect(page.getByRole("status", { name: "Loading products" })).toBeVisible();
  await expect(page.getByTestId("product-card-mango-reserve")).toBeVisible();
});

test("empty catalog and API failure have distinct, recoverable states", async ({ page }) => {
  await openProducts(page, 1280, 900, []);
  await expect(page.getByRole("heading", { name: "Your catalog is empty" })).toBeVisible();
  await expect(page.getByTestId("button-delete-all-products")).toBeDisabled();

  const failingPage = await page.context().newPage();
  const api = await mockApi(failingPage, makeProducts(), { failProducts: true });
  await failingPage.setViewportSize({ width: 1280, height: 900 });
  await failingPage.goto("/admin");
  await expect(failingPage.getByRole("heading", { name: "Dashboard", exact: true })).toBeVisible();
  await failingPage.getByTestId("button-nav-products").click();
  await expect(failingPage.getByRole("heading", { name: "Products could not be loaded" })).toBeVisible({ timeout: 20000 });
  api.setProductsError(false);
  await failingPage.getByRole("button", { name: "Try again" }).click();
  await expect(failingPage.getByTestId("product-card-mango-reserve")).toBeVisible();
  await failingPage.close();
});

test("cards, images and actions remain inside 360px and 320px viewports", async ({ page }) => {
  await page.route("**/broken-product-image.png", (route) => route.fulfill({ status: 404, body: "" }));
  await openProducts(page, 360, 800);
  await expect(page.getByRole("img", { name: "Citrus Dream GACP image unavailable" })).toBeVisible();
  await expect(page.getByRole("img", { name: /A very long English product name.*image unavailable/ })).toBeVisible();

  for (const { width, height } of [{ width: 360, height: 800 }, { width: 320, height: 568 }]) {
    await page.setViewportSize({ width, height });
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
    const card = page.getByTestId("product-card-mango-reserve");
    await expect(page.getByTestId("product-list").locator("video")).toHaveCount(0);
    for (const name of ["Edit Mango Haze Reserve", "Delete Mango Haze Reserve"]) {
      const button = card.getByRole("button", { name });
      await expect(button).toBeVisible();
      const box = await button.boundingBox();
      expect(box?.height).toBeGreaterThanOrEqual(44);
      expect(box!.x).toBeGreaterThanOrEqual(0);
      expect(box!.x + box!.width).toBeLessThanOrEqual(width);
    }
  }

  await page.setViewportSize({ width: 360, height: 800 });
  await saveScreenshot(page, test.info(), "product-list-360x800.png");
});

test("delete confirmations retain their current cancel behavior", async ({ page }) => {
  const api = await openProducts(page);
  page.once("dialog", async (dialog) => {
    expect(dialog.type()).toBe("prompt");
    expect(dialog.message()).toContain("DELETE ALL");
    await dialog.dismiss();
  });
  await page.getByTestId("button-delete-all-products").click();
  await expect(page.getByTestId("product-card-mango-reserve")).toBeVisible();
  expect(api.calls.some((call) => call.startsWith("DELETE /api/products"))).toBe(false);

  page.once("dialog", async (dialog) => {
    expect(dialog.type()).toBe("confirm");
    await dialog.dismiss();
  });
  await page.getByTestId("button-delete-product-mango-reserve").click();
  expect(api.calls.some((call) => call.startsWith("DELETE /api/products"))).toBe(false);
});

test("editing a product preserves its existing video URLs in the update payload", async ({ page }) => {
  const videoUrls = [
    "https://media.example.test/stored-video-one.mp4",
    "https://media.example.test/stored-video-two.mp4",
  ];
  const videoProduct = product({
    id: "video-bearing-product",
    videos: videoUrls,
  });
  const api = await openProducts(page, 1280, 900, [videoProduct]);

  await page.getByTestId("button-edit-product-video-bearing-product").click();
  await expect(page.getByTestId("input-name-en")).toHaveValue("Mango Haze Reserve");
  await page.getByTestId("input-name-en").fill("Mango Haze Reserve Updated");
  await page.getByTestId("button-create-product").click();

  await expect.poll(() => api.mutations.length).toBe(1);
  expect(api.mutations[0]).toMatchObject({
    method: "PUT",
    path: "/api/products/video-bearing-product",
    body: {
      name: { en: "Mango Haze Reserve Updated", my: "သရက်သီးရနံ့ မျိုးစပ်ပန်း" },
      videos: videoUrls,
    },
  });

  await page.getByTestId("button-edit-product-video-bearing-product").click();
  await page.getByRole("button", { name: "Remove image 1" }).click();
  await page.getByTestId("button-create-product").click();
  await expect.poll(() => api.mutations.length).toBe(2);
  expect(api.mutations[1]).toMatchObject({
    method: "PUT",
    path: "/api/products/video-bearing-product",
    body: {
      quality: "indoor",
      images: [],
      videos: videoUrls,
    },
  });

  await page.getByTestId("button-edit-product-video-bearing-product").click();
  await page.locator("form").getByRole("combobox", { name: "Category" }).click();
  await page.getByRole("option", { name: "Exotic / GACP" }).click();
  await page.getByTestId("button-create-product").click();
  await expect.poll(() => api.mutations.length).toBe(3);
  expect(api.mutations[2]).toMatchObject({
    method: "PUT",
    path: "/api/products/video-bearing-product",
    body: {
      quality: "exotic",
      images: [svgImage],
      videos: videoUrls,
    },
  });
});

test("video uploads append to product videos and removing one link preserves the other order", async ({ page }) => {
  const existingVideos = [
    "https://media.example.test/existing-one.mp4",
    "https://media.example.test/existing-two.mp4",
  ];
  const uploadedVideo = "https://media.example.test/new-upload.mp4";
  await page.route("https://media.example.test/**", (route) =>
    route.fulfill({ status: 200, headers: { "Content-Type": "video/mp4" }, body: "" }),
  );
  const api = await openProducts(page, 390, 844, [
    product({ id: "video-upload-product", videos: existingVideos }),
  ]);

  let uploadKind: string | undefined;
  await page.route("**/api/upload", async (route) => {
    uploadKind = route.request().headers()["x-upload-kind"];
    await new Promise((resolve) => setTimeout(resolve, 600));
    await route.fulfill({ json: { urls: [uploadedVideo] } });
  });

  await page.getByTestId("button-edit-product-video-upload-product").click();
  const videoInput = page.getByTestId("input-upload-video");
  await expect(videoInput).toHaveAttribute("accept", "video/quicktime,.mov,video/mp4,video/webm");
  await expect(videoInput).not.toHaveAttribute("multiple");
  await expect(page.getByTestId("existing-video-preview-0")).toBeVisible();
  await expect(page.getByTestId("existing-video-preview-1")).toBeVisible();

  await videoInput.setInputFiles({
    name: "new-product-video.mov",
    mimeType: "video/quicktime",
    buffer: Buffer.from([0x1a, 0x45, 0xdf, 0xa3]),
  });
  const submit = page.getByTestId("button-create-product");
  await expect(submit).toBeDisabled();
  await expect(page.getByRole("status", { name: "Uploading video" })).toBeVisible();
  await expect(page.getByTestId("existing-video-preview-2")).toBeVisible();
  await expect(submit).toBeEnabled();
  expect(uploadKind).toBe("video");
  await expect(page.getByText("Uploaded 1 video file to storage", { exact: true })).toBeVisible();
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  await page.getByRole("heading", { name: "Product videos" }).scrollIntoViewIfNeeded();

  await page.getByRole("button", { name: "Remove video 2" }).click();
  await page.getByTestId("button-create-product").click();
  await expect.poll(() => api.mutations.length).toBe(1);
  expect(api.mutations[0]).toMatchObject({
    method: "PUT",
    path: "/api/products/video-upload-product",
    body: {
      images: [svgImage],
      videos: [existingVideos[0], uploadedVideo],
    },
  });
  expect(api.mutations.some(({ method, path }) => method === "DELETE" && path.startsWith("/api/upload"))).toBe(false);
});

test("unsupported and failed video uploads preserve saved videos and block saving", async ({ page }) => {
  const videoUrls = ["https://media.example.test/saved-video.mp4"];
  await page.route("https://media.example.test/**", (route) =>
    route.fulfill({ status: 200, headers: { "Content-Type": "video/mp4" }, body: "" }),
  );
  const api = await openProducts(page, 1280, 900, [
    product({ id: "video-failure-product", videos: videoUrls }),
  ]);
  let uploadAttempts = 0;
  await page.route("**/api/upload", async (route) => {
    uploadAttempts++;
    await route.fulfill({ status: 500, json: { message: "synthetic storage failure" } });
  });

  await page.getByTestId("button-edit-product-video-failure-product").click();
  const videoInput = page.getByTestId("input-upload-video");
  await videoInput.setInputFiles({
    name: "unsupported.avi",
    mimeType: "application/octet-stream",
    buffer: Buffer.from("synthetic unsupported media"),
  });
  await expect(page.getByText("unsupported.avi must be a MOV, MP4 or WebM video", { exact: true })).toBeVisible();
  expect(uploadAttempts).toBe(0);
  await expect(page.getByTestId("existing-video-preview-0")).toBeVisible();
  await expect(page.getByTestId("button-create-product")).toBeDisabled();

  await videoInput.setInputFiles({
    name: "failed-upload.mp4",
    mimeType: "video/mp4",
    buffer: Buffer.from([0, 0, 0, 24, 0x66, 0x74, 0x79, 0x70]),
  });
  await expect(page.getByRole("alert").filter({ hasText: "Your current videos are unchanged" })).toBeVisible({ timeout: 15000 });
  expect(uploadAttempts).toBeGreaterThan(0);
  await expect(page.getByTestId("existing-video-preview-0")).toBeVisible();
  await expect(page.getByTestId("existing-video-preview-1")).toHaveCount(0);
  await expect(page.getByTestId("button-create-product")).toBeDisabled();
  expect(api.mutations).toHaveLength(0);
});

test("new products submit an empty videos list or an uploaded video URL", async ({ page }) => {
  await page.route("https://media.example.test/**", (route) =>
    route.fulfill({ status: 200, headers: { "Content-Type": "video/mp4" }, body: "" }),
  );
  const api = await openProducts(page, 1280, 900, []);
  const uploadedVideo = "https://media.example.test/created-product.mp4";
  await page.route("**/api/upload", (route) => route.fulfill({ json: { urls: [uploadedVideo] } }));

  const fillRequiredFields = async (name: string) => {
    await page.getByTestId("input-name-en").fill(name);
    await page.getByTestId("input-name-my").fill("ဗီဒီယို ထုတ်ကုန်");
    await page.getByTestId("textarea-description-en").fill("Video product description.");
    await page.getByTestId("textarea-description-my").fill("ထုတ်ကုန်ဖော်ပြချက်။");
  };

  await page.getByTestId("button-add-product").click();
  await fillRequiredFields("Product without video");
  await page.getByTestId("button-create-product").click();
  await expect.poll(() => api.mutations.length).toBe(1);
  expect((api.mutations[0].body as ProductFixture).videos).toEqual([]);

  await page.getByTestId("button-add-product").click();
  await fillRequiredFields("Product with video");
  await page.getByTestId("input-upload-video").setInputFiles({
    name: "product.mp4",
    mimeType: "video/mp4",
    buffer: Buffer.from([0, 0, 0, 24, 0x66, 0x74, 0x79, 0x70]),
  });
  await expect(page.getByTestId("existing-video-preview-0")).toBeVisible();
  await page.getByTestId("button-create-product").click();
  await expect.poll(() => api.mutations.length).toBe(2);
  expect((api.mutations[1].body as ProductFixture).videos).toEqual([uploadedVideo]);
});

test("canceling after a new video upload warns that the stored file will remain", async ({ page }) => {
  const api = await openProducts(page, 1280, 900, []);
  await page.route("**/api/upload", (route) =>
    route.fulfill({ json: { urls: ["https://media.example.test/unlinked-upload.mp4"] } }),
  );

  await page.getByTestId("button-add-product").click();
  await page.getByTestId("input-upload-video").setInputFiles({
    name: "unlinked-upload.mp4",
    mimeType: "video/mp4",
    buffer: Buffer.from([0, 0, 0, 24, 0x66, 0x74, 0x79, 0x70]),
  });
  await expect(page.getByTestId("existing-video-preview-0")).toBeVisible();
  await page.getByRole("button", { name: "Cancel" }).click();

  const warning = page.getByRole("alertdialog");
  await expect(warning).toBeVisible();
  await expect(warning).toContainText("the stored file will remain in storage");
  await expect(warning).toContainText("It will not be deleted automatically");
  await warning.getByRole("button", { name: "Keep editing" }).click();
  await expect(page.getByRole("alertdialog")).toHaveCount(0);
  await expect(page.getByTestId("existing-video-preview-0")).toBeVisible();

  await page.getByRole("button", { name: "Remove video 1" }).click();
  await expect(page.getByTestId("existing-video-preview-0")).toHaveCount(0);
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByRole("alertdialog")).toBeVisible();
  await page.getByRole("alertdialog").getByRole("button", { name: "Leave without saving" }).click();
  await expect(page.getByRole("heading", { name: "Products", exact: true })).toBeVisible();
  expect(api.mutations).toHaveLength(0);
  expect(api.calls.some((call) => call.startsWith("DELETE /api/upload"))).toBe(false);
});

test("canceling without a newly uploaded video does not show a storage warning", async ({ page }) => {
  await openProducts(page, 1280, 900, [
    product({ id: "existing-video-cancel", videos: ["https://media.example.test/existing.mp4"] }),
  ]);

  await page.getByTestId("button-edit-product-existing-video-cancel").click();
  await page.getByRole("button", { name: "Cancel" }).click();

  await expect(page.getByRole("alertdialog")).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Products", exact: true })).toBeVisible();
});

test("existing mutation pending state disables only the form actions", async ({ page }) => {
  const api = await openProducts(page, 1280, 900, [product({ id: "pending-product" })], {
    delayProductUpdatesMs: 1200,
  });
  await page.getByTestId("button-edit-product-pending-product").click();
  await page.getByTestId("input-name-en").fill("Pending update");
  const submit = page.getByTestId("button-create-product");
  await submit.click();

  await expect(submit).toHaveText("Saving...");
  await expect(submit).toBeDisabled();
  await expect(page.getByRole("button", { name: "Cancel" })).toBeDisabled();
  await expect.poll(() => api.mutations.length).toBe(1);
  await expect(page.getByTestId("product-card-pending-product")).toBeVisible();
});

test("ProductForm remains responsive and previews existing media safely", async ({ page }, testInfo) => {
  await page.route("**/broken-form-image.png", (route) => route.fulfill({ status: 404, body: "" }));
  await page.route("https://media.example.test/**", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 5000));
    await route.fulfill({ status: 200, headers: { "Content-Type": "video/mp4" }, body: "" });
  });
  const mediaProduct = product({
    id: "responsive-media-product",
    images: ["/broken-form-image.png"],
    videos: ["https://media.example.test/responsive-preview.mp4"],
  });
  await openProducts(page, 390, 844, [mediaProduct]);
  await page.getByTestId("button-edit-product-responsive-media-product").click();

  await expect(page.getByRole("heading", { name: "Product Images and Videos" })).toBeAttached();
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  const englishName = await page.getByTestId("input-name-en").boundingBox();
  const myanmarName = await page.getByTestId("input-name-my").boundingBox();
  expect(myanmarName!.y).toBeGreaterThan(englishName!.y + 30);
  await saveScreenshot(page, testInfo, "product-form-390x844.png");

  await page.getByRole("heading", { name: "Product Images and Videos" }).scrollIntoViewIfNeeded();
  await expect(page.getByRole("img", { name: "Image 1 preview unavailable" })).toBeVisible();
  const video = page.getByTestId("video-preview-0");
  await expect(video).toBeVisible();
  await video.scrollIntoViewIfNeeded();
  const videoState = await video.evaluate((element: HTMLVideoElement) => ({
    controls: element.controls,
    preload: element.preload,
    playsInline: element.playsInline,
    autoplay: element.autoplay,
    ariaLabel: element.getAttribute("aria-label"),
  }));
  expect(videoState).toEqual({
    controls: true,
    preload: "metadata",
    playsInline: true,
    autoplay: false,
    ariaLabel: "Saved product video 1",
  });
  const mediaBox = await video.boundingBox();
  expect(mediaBox!.x).toBeGreaterThanOrEqual(0);
  expect(mediaBox!.x + mediaBox!.width).toBeLessThanOrEqual(390);
  expect(mediaBox!.height).toBeLessThan(mediaBox!.width);
  await expect(page.getByText(/MOV, MP4 or WebM · stored as MP4 · maximum 50 MiB per video/)).toBeVisible();
  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 844 });
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
    const videoCard = await page.getByTestId("existing-video-preview-0").boundingBox();
    expect(videoCard!.x + videoCard!.width).toBeLessThanOrEqual(width);
  }
  const removeImage = page.getByRole("button", { name: "Remove image 1" });
  const removeBox = await removeImage.boundingBox();
  expect(removeBox!.height).toBeGreaterThanOrEqual(44);
  await saveScreenshot(page, testInfo, "product-media-390x844.png");

  await page.setViewportSize({ width: 1280, height: 900 });
  const desktopEnglishName = await page.getByTestId("input-name-en").boundingBox();
  const desktopMyanmarName = await page.getByTestId("input-name-my").boundingBox();
  expect(Math.abs(desktopEnglishName!.y - desktopMyanmarName!.y)).toBeLessThan(4);
  expect(desktopMyanmarName!.x).toBeGreaterThan(desktopEnglishName!.x);
});

test("portrait MP4 previews play at natural proportions and recover after a playback error", async ({ page }) => {
  const clip = execFileSync("ffmpeg", [
    "-nostdin", "-hide_banner", "-loglevel", "error",
    "-f", "lavfi", "-i", "color=c=green:s=90x160:r=10",
    "-t", "1", "-c:v", "libx264", "-pix_fmt", "yuv420p",
    "-threads", "1", "-movflags", "frag_keyframe+empty_moov", "-f", "mp4", "pipe:1",
  ]);
  await page.route("https://media.example.test/**", (route) =>
    route.fulfill({ status: 200, contentType: "video/mp4", body: clip }),
  );
  const src = "https://media.example.test/portrait.mp4";
  const api = await openProducts(page, 390, 844, [
    product({ id: "portrait-video", videos: [src] }),
  ]);
  await page.getByTestId("button-edit-product-portrait-video").click();
  const video = page.getByTestId("video-preview-0");
  await video.scrollIntoViewIfNeeded();
  await expect.poll(() => video.evaluate((element: HTMLVideoElement) => element.readyState)).toBeGreaterThanOrEqual(2);
  await expect.poll(async () => {
    const box = await video.boundingBox();
    return box!.height / box!.width;
  }).toBeCloseTo(160 / 90, 1);
  await video.evaluate((element: HTMLVideoElement) => element.play());
  await expect.poll(() => video.evaluate((element: HTMLVideoElement) => element.currentTime)).toBeGreaterThan(0);
  await video.evaluate((element: HTMLVideoElement) => {
    element.pause();
    element.dispatchEvent(new Event("error"));
  });
  await expect(page.getByRole("link", { name: "Open video in a new tab" })).toHaveAttribute("href", src);
  await page.getByRole("button", { name: "Retry video", exact: true }).click();
  await expect.poll(() => video.evaluate((element: HTMLVideoElement) => element.readyState)).toBeGreaterThanOrEqual(2);
  await expect(page.getByRole("button", { name: "Retry video", exact: true })).toHaveCount(0);
  expect(api.mutations).toHaveLength(0);
  for (const width of [320, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    const box = await video.boundingBox();
    expect(box!.height).toBeGreaterThan(box!.width);
    expect(box!.height).toBeLessThanOrEqual(440);
    expect(box!.x + box!.width).toBeLessThanOrEqual(width);
  }
});

test("unsupported video codecs explain the format and a compatible export", async ({ page }) => {
  await page.route("https://media.example.test/**", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 5000));
    await route.fulfill({ status: 200, headers: { "Content-Type": "video/webm" }, body: "" });
  });
  const api = await openProducts(page, 390, 844, [
    product({
      id: "video-playback-error",
      videos: ["https://media.example.test/saved-preview.webm"],
    }),
  ]);
  await page.getByTestId("button-edit-product-video-playback-error").click();
  const adminVideo = page.getByTestId("video-preview-0");
  await expect(adminVideo).toBeVisible();
  await adminVideo.evaluate((element: HTMLVideoElement) => {
    Object.defineProperty(element, "error", { configurable: true, value: { code: 4 } });
    element.dispatchEvent(new Event("error"));
  });
  await expect(page.getByRole("alert").filter({
    hasText: "WEBM video could not be played.",
  })).toBeVisible();
  await expect(page.getByRole("alert").filter({
    hasText: "MP4 with H.264 video and AAC audio",
  })).toBeVisible();

  const storefront = await page.context().newPage();
  const videoProduct = product({
    id: "video-playback-error-public",
    images: [svgImage],
    videos: ["https://media.example.test/shopper-preview.mp4"],
  });
  await storefront.route("https://media.example.test/**", (route) =>
    route.fulfill({ status: 200, headers: { "Content-Type": "video/mp4" }, body: "" }),
  );
  await mockApi(storefront, [videoProduct]);
  await storefront.setViewportSize({ width: 390, height: 844 });
  await storefront.goto("/");
  await storefront.locator(".product-card").filter({ hasText: "Mango Haze Reserve" }).first().click();
  await storefront.getByTestId("button-next-media").click();
  const shopperVideo = storefront.getByTestId("video-player-1");
  await shopperVideo.evaluate((element: HTMLVideoElement) => {
    Object.defineProperty(element, "error", { configurable: true, value: { code: 4 } });
    element.dispatchEvent(new Event("error"));
  });
  await expect(storefront.getByRole("alert").filter({
    hasText: "MP4 video could not be played.",
  })).toBeVisible();
  await expect(shopperVideo).toHaveAttribute("controls");
  await expect(shopperVideo).not.toHaveAttribute("autoplay");
  await storefront.close();
  expect(api.mutations).toHaveLength(0);
});

test("existing add form and public video player remain available without uploads", async ({ page }, testInfo) => {
  await openProducts(page, 390, 844);
  await page.getByTestId("button-add-product").click();
  await expect(page.getByText("Add New Product")).toBeVisible();
  await saveScreenshot(page, testInfo, "product-form-add-390x844.png");

  const videoProduct = product({
    id: "video-fixture",
    name: { en: "Video Fixture", my: "ဗီဒီယို နမူနာ" },
    images: [svgImage],
    videos: ["https://media.example.test/synthetic-storefront-video.mp4"],
  });
  const storefront = await page.context().newPage();
  await storefront.route("https://media.example.test/**", (route) =>
    route.fulfill({ status: 200, headers: { "Content-Type": "video/mp4" }, body: "" }),
  );
  await mockApi(storefront, [videoProduct]);
  await storefront.setViewportSize({ width: 390, height: 844 });
  await storefront.goto("/");
  await storefront.locator(".product-card").filter({ hasText: "Video Fixture" }).click();
  await expect(storefront.getByTestId("image-viewer-0")).toBeVisible();
  await storefront.getByTestId("button-next-media").click();
  const video = storefront.getByTestId("video-player-1");
  await expect(video).toBeVisible();
  const mediaState = await video.evaluate((element: HTMLVideoElement) => ({
    controls: element.controls,
    playsInline: element.playsInline,
    autoplay: element.autoplay,
    hasAutoplayAttribute: element.hasAttribute("autoplay"),
    preload: element.preload,
    ariaLabel: element.getAttribute("aria-label"),
  }));
  expect(mediaState).toEqual({
    controls: true,
    playsInline: true,
    autoplay: false,
    hasAutoplayAttribute: false,
    preload: "metadata",
    ariaLabel: "Video Fixture video 2",
  });
  await saveScreenshot(storefront, testInfo, "product-detail-mocked-video-390x844.png");
  await storefront.close();
});
