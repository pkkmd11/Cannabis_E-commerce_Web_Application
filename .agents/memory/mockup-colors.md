---
name: Mockup color compatibility
description: Non-obvious color-token compatibility when extracting this app into the isolated design sandbox.
---

Preserve the source color values, but adapt their representation to whichever token format the sandbox utilities expect.

**Why:** This app uses complete `hsl()` values, while the sandbox wraps token values in `hsl()` itself. Copying the values without adapting their representation creates invalid nested colors and makes the hero gradient disappear.

**How to apply:** For isolated extracted previews, use HSL channels in group-scoped token overrides when the sandbox utilities already supply `hsl()`. Do not change the main app’s tokens to match the sandbox.
