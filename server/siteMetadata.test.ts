import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { getImageContentType } from "@shared/siteMetadata";
import {
  DEFAULT_SITE_DESCRIPTION,
  DEFAULT_SITE_IMAGE_URL,
  DEFAULT_SITE_PAGE_TITLE,
  DEFAULT_SITE_NAME,
  renderSiteMetadata,
} from "./siteMetadata";

const template = [
  "<title>__SITE_PAGE_TITLE__</title>",
  '<meta name="description" content="__SITE_DESCRIPTION__">',
  '<meta property="og:site_name" content="__SITE_NAME__">',
  '<meta property="og:title" content="__SITE_PAGE_TITLE__">',
  '<meta property="og:description" content="__SITE_DESCRIPTION__">',
  '<meta property="og:image" content="__SITE_IMAGE_URL__">',
  '<meta property="og:image:alt" content="__SITE_IMAGE_ALT__">',
  '<meta name="twitter:title" content="__SITE_PAGE_TITLE__">',
  '<meta name="twitter:description" content="__SITE_DESCRIPTION__">',
  '<meta name="twitter:image" content="__SITE_IMAGE_URL__">',
].join("");

test("uses current site branding for crawler-visible metadata", () => {
  const html = renderSiteMetadata(template, {
    siteName: "Green House",
    tagline: "Fresh arrivals and quality products",
    logoUrl: "https://cdn.example.com/green-house.jpg",
  });

  assert.match(html, /<title>Green House<\/title>/);
  assert.match(html, /name="description" content="Fresh arrivals and quality products"/);
  assert.match(html, /property="og:site_name" content="Green House"/);
  assert.match(html, /property="og:image" content="https:\/\/cdn\.example\.com\/green-house\.jpg"/);
  assert.match(html, /property="og:image:alt" content="Green House logo"/);
  assert.match(html, /name="twitter:image" content="https:\/\/cdn\.example\.com\/green-house\.jpg"/);
});

test("uses DeeDo ZeeYo defaults when settings are absent", () => {
  const html = renderSiteMetadata(template);

  assert.ok(html.includes(DEFAULT_SITE_NAME));
  assert.ok(html.includes(DEFAULT_SITE_PAGE_TITLE));
  assert.ok(html.includes(DEFAULT_SITE_DESCRIPTION.replaceAll("'", "&#39;")));
  assert.ok(html.includes(DEFAULT_SITE_IMAGE_URL));
  assert.ok(!html.includes("__SITE_"));
});

test("serves the requested Open Graph and Twitter metadata in the initial HTML", () => {
  const html = readFileSync(new URL("../client/index.html", import.meta.url), "utf8");
  const description =
    "Discover DeeDoZeeYo's collection of premium cannabis products and accessories. Explore our curated selection and browse our online store.";
  assert.ok(description.length >= 100);
  const values = [
    ['name="description"', description],
    ['property="og:type"', "website"],
    ['property="og:title"', "DeeDoZeeYo | Premium Cannabis Products"],
    ['property="og:description"', description],
    ['property="og:url"', "https://deedozeeyo.com/"],
    ['property="og:image"', "https://deedozeeyo.com/og-image.png"],
    ['property="og:image:type"', "image/png"],
    ['property="og:image:width"', "1200"],
    ['property="og:image:height"', "630"],
    ['property="og:image:alt"', "DeeDoZeeYo - Premium Cannabis Products"],
    ['name="twitter:card"', "summary_large_image"],
    ['name="twitter:title"', "DeeDoZeeYo | Premium Cannabis Products"],
    ['name="twitter:description"', description],
    ['name="twitter:image"', "https://deedozeeyo.com/og-image.png"],
  ] as const;

  for (const [selector, expectedContent] of values) {
    const escapedSelector = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const matches = html.match(new RegExp(`<meta\\s+${escapedSelector}\\s+content="([^"]*)"`, "g")) ?? [];
    assert.equal(matches.length, 1, `expected exactly one ${selector} tag`);
    assert.ok(matches[0].includes(`content="${expectedContent}"`), `${selector} should be exact`);
  }
});

test("detects the right image type for product share previews", () => {
  assert.equal(getImageContentType("https://cdn.example.com/share.png?size=large"), "image/png");
  assert.equal(getImageContentType("https://cdn.example.com/product.webp"), "image/webp");
  assert.equal(getImageContentType("https://cdn.example.com/product.jpg"), "image/jpeg");
});

test("uses the built-in share image when the custom image is removed", () => {
  const html = renderSiteMetadata(template, {
    siteName: "Green House",
    tagline: "Fresh arrivals and quality products",
    logoUrl: null,
  });

  assert.ok(html.includes(DEFAULT_SITE_IMAGE_URL));
  assert.ok(!html.includes("green-house.jpg"));
});

test("escapes admin-provided text and falls back from unsafe image URLs", () => {
  const html = renderSiteMetadata(template, {
    siteName: 'Store "A" <script>',
    tagline: "Fish & chips",
    logoUrl: "javascript:alert(1)",
  });

  assert.ok(html.includes('Store &quot;A&quot; &lt;script&gt;'));
  assert.ok(html.includes("Fish &amp; chips"));
  assert.ok(html.includes(DEFAULT_SITE_IMAGE_URL));
  assert.ok(!html.includes("javascript:"));
});
