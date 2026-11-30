---
name: Database cancellation safety
description: Why login counter deadlines use pg timeouts instead of postgres.js cancellation
---

Do not assume a database query's cancellation method safely observes auxiliary connection errors.

**Why:** The installed postgres.js `Query.cancel()` discards its internal cancellation promise. Canceling an active query opens a separate connection; failure to open that connection can produce an unhandled rejection and terminate Node even when the original query is caught. Catching the return from `cancel()` cannot fix a promise discarded inside the driver.

**How to apply:** Prefer supported acquisition/read timeouts with failed sockets removed from the pool for bounded authentication database operations. Before changing that approach, verify cancellation behavior in the installed driver source and use a strict child-process test with an active stalled query and new connections unavailable. A database-down-before-request test does not cover this failure.
