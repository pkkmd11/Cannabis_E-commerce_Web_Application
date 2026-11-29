---
name: PWA image precaching
description: Keep imported client images within the Workbox service-worker precache size limit.
---

Imported client assets that match the PWA precache patterns must remain below Workbox's default 2 MiB per-file limit, or the production build fails.

**Why:** A high-resolution logo exceeded the default limit and stopped the PWA build.

**How to apply:** Before importing a large local image into the client bundle, resize and compress it while preserving transparency, then verify the built asset is below 2 MiB. Change the PWA limit only when intentionally needed.
