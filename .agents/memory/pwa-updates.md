---
name: PWA updates
description: Keep installed app tabs from continuing to show an old version after a service worker update.
---

Use the PWA plugin's update-aware registration path together with automatic activation. A bare `navigator.serviceWorker.register()` can install a new worker without reloading an already-open page.

**Why:** The app shell and its scripts are precached; without an update-triggered reload, an open installed app can keep running old JavaScript after the worker cache has been replaced.

**How to apply:** When changing the PWA plugin or service-worker setup, verify that activated updates reload controlled tabs as well as that the new worker claims clients.
