import assert from "node:assert/strict";
import { test } from "node:test";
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
  assert.ok(html.includes(DEFAULT_SITE_DESCRIPTION));
  assert.ok(html.includes(DEFAULT_SITE_IMAGE_URL));
  assert.ok(!html.includes("__SITE_"));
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
