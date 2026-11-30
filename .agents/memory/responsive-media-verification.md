---
name: Responsive media verification
description: Safely verify admin media sizing without changing storefront presentation.
---

Check rendered media geometry instead of assuming a familiar CSS utility name guarantees its usual aspect ratio.

**Why:** Admin preview sizing required several attempts because an application-wide utility override imposed a portrait ratio. Changing the shared rule would have altered the storefront outside the approved scope.

**How to apply:** When changing admin media presentation, inspect computed dimensions at mobile sizes, use a locally explicit ratio when needed, and keep storefront media styling unchanged.
