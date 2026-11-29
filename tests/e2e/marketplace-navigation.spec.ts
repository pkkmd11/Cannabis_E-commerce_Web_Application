import { expect, test, type Page } from "@playwright/test";

const sectionLinks = [
  { label: "Products", id: "products" },
  { label: "About Us", id: "about" },
  { label: "How To Order", id: "how-to-order" },
  { label: "FAQ", id: "faq" },
];

async function expectSectionHeadingVisibleBelowNavbar(
  page: Page,
  sectionId: string,
) {
  await expect
    .poll(
      async () =>
        page.evaluate((id) => {
          const navbar = document.querySelector<HTMLElement>(
            'header[aria-label="Marketplace navigation"]',
          );
          const section = document.getElementById(id);
          if (!navbar || !section) return false;

          const navbarBottom = navbar.getBoundingClientRect().bottom;
          const heading = section.querySelector<HTMLElement>("h1, h2");
          const target = heading ?? section;
          const targetRect = target.getBoundingClientRect();
          return (
            targetRect.top >= navbarBottom &&
            targetRect.top < window.innerHeight &&
            (!heading || targetRect.bottom <= window.innerHeight)
          );
        }, sectionId),
      { timeout: 10_000 },
    )
    .toBe(true);
}

test("desktop links keep section headings visible and track scrolling", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/");
  await page.getByRole("heading", { name: "DeeDo ZeeYo" }).waitFor();

  const mainNav = page.getByRole("navigation", { name: "Main navigation" });

  for (const { label, id } of sectionLinks) {
    const link = mainNav.getByRole("button", { name: label, exact: true });
    await link.click();
    await expect(link).toHaveAttribute("aria-current", "location");
    await expectSectionHeadingVisibleBelowNavbar(page, id);
  }

  await page.evaluate(() => {
    const navbar = document.querySelector<HTMLElement>(
      'header[aria-label="Marketplace navigation"]',
    );
    const section = document.getElementById("about");
    if (!navbar || !section) return;

    const targetTop =
      section.getBoundingClientRect().top +
      window.scrollY -
      navbar.getBoundingClientRect().height -
      8;
    window.scrollTo(0, targetTop);
  });
  await expect(
    mainNav.getByRole("button", { name: "About Us", exact: true }),
  ).toHaveAttribute("aria-current", "location");
});

test("mobile menu is a compact popover, closes outside, and navigates", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByRole("heading", { name: "DeeDo ZeeYo" }).waitFor();

  const menuButton = page.getByTestId("button-mobile-menu");
  const menu = page.getByRole("navigation", { name: "Mobile navigation" });

  await menuButton.click();
  await expect(menu).toBeVisible();

  const menuBox = await menu.boundingBox();
  const buttonBox = await menuButton.boundingBox();
  expect(menuBox).not.toBeNull();
  expect(buttonBox).not.toBeNull();
  expect(menuBox!.width).toBeLessThan(390);
  expect(
    Math.abs(
      menuBox!.x +
        menuBox!.width -
        (buttonBox!.x + buttonBox!.width),
    ),
  ).toBeLessThanOrEqual(2);

  await page.mouse.click(10, 500);
  await expect(menu).toBeHidden();

  for (const { label, id } of sectionLinks) {
    if (!(await menu.isVisible())) await menuButton.click();
    const link = menu.getByRole("button", { name: label, exact: true });
    await expect(link).toBeVisible();
    await link.click();
    await expect(menu).toBeHidden();
    await expectSectionHeadingVisibleBelowNavbar(page, id);

    await menuButton.click();
    await expect(
      menu.getByRole("button", { name: label, exact: true }),
    ).toHaveAttribute("aria-current", "location");
  }

  await menu.getByTestId("button-admin-login-mobile").click();
  await expect(menu).toBeHidden();
  await expect(page.getByRole("dialog")).toBeVisible();
});

test("navbar logo scales inside the fixed bar and favicon assets load", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("heading", { name: "DeeDo ZeeYo" }).waitFor();

  const navbar = page.locator('header[aria-label="Marketplace navigation"]');
  const logo = page.getByTestId("sticky-bar-logo");

  for (const { width, expectedLogoSize } of [
    { width: 390, expectedLogoSize: 32 },
    { width: 700, expectedLogoSize: 36 },
    { width: 1280, expectedLogoSize: 40 },
  ]) {
    await page.setViewportSize({ width, height: 900 });
    const navbarBox = await navbar.boundingBox();
    const logoBox = await logo.boundingBox();
    expect(navbarBox?.height).toBe(48);
    expect(logoBox?.height).toBe(expectedLogoSize);
    expect(logoBox!.height).toBeLessThan(navbarBox!.height);
    await expect(logo).toHaveJSProperty("naturalWidth", 512);
  }

  const faviconPaths = await page.locator('link[rel="icon"]').evaluateAll((links) =>
    links.map((link) => new URL((link as HTMLLinkElement).href).pathname),
  );
  expect(faviconPaths).toContain("/favicon.ico");
  expect(faviconPaths).toContain("/icons/icon-16.png");
  expect(faviconPaths).toContain("/icons/icon-32.png");
  expect(faviconPaths).toContain("/deedozeeyo-logo.png");

  for (const path of [
    "/favicon.ico",
    "/icons/icon-16.png",
    "/icons/icon-32.png",
    "/deedozeeyo-logo.png",
  ]) {
    const response = await page.request.get(path);
    expect(response.ok(), `${path} should load`).toBe(true);
  }

  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
  await page.getByRole("button", { name: "Scroll to top" }).click();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
});
