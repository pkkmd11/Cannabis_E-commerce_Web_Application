---
name: Playwright suite concurrency
description: Guidance for the full end-to-end suite and order-sensitive storefront scrolling checks.
---

Run the full browser suite with one worker in this workspace; higher concurrency has caused page-load timeouts. If a desktop section-scroll check fails only in the full suite but passes by itself, investigate the timing and measured heading/navbar positions before treating it as a user-facing regression. Keep the assertion intact.

**Why:** the development storefront loads a large catalog, and the full run has shown an order-sensitive About-section offset failure even though the storefront navigation tests pass when isolated.

**How to apply:** use a single worker for full regression runs. If the desktop navigation assertion fails, rerun the storefront-navigation tests separately and inspect layout timing without weakening the check.
