---
name: Administrator credential compatibility
description: Why existing administrator credentials must remain usable when authentication changes
---

Preserve existing application-managed administrator credentials during authentication work. Apply stronger password policies only to explicit password changes, not legacy logins; do not automatically migrate or reset credentials.

**Why:** The user explicitly required that the existing username and password continue working when server sessions replaced the browser-only gate. Supabase is the database provider, not the administrator identity provider.

**How to apply:** Keep legacy credential verification compatible when changing password formats or rolling back authentication code. A rollback after an explicit password change must retain verification support for the newly stored format.
