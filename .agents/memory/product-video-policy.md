---
name: Product video upload policy
description: Approved media limits and storage behavior for DeeDo ZeeYo product videos.
---

New product-video uploads may be MOV, MP4, or WebM source files; every new stored video must be MP4. Keep the 50 MiB source-file limit, one video per upload request, and the existing two-request upload concurrency limit shared with images. Removing a video from a product removes only its product link; it does not delete the stored object.

**Why:** The user asked for MOV-to-MP4 conversion and confirmed WebM should remain accepted and also convert to MP4. They selected the 50 MiB, one-file policy and explicitly kept product editing separate from object deletion. Conversion is limited to one active job per app instance; a global limit or deployment scaling change was not approved.

**How to apply:** Keep client and server source limits aligned and ensure all newly stored files are MP4. Keep the per-instance conversion cap; autoscaling may increase aggregate concurrency. Do not add a global conversion limit, change instance counts, add other input formats, raise the size or request count, or delete stored video objects unless the user approves it.

Most product videos are portrait.

**Why:** The user explicitly stated that most of their product videos are portrait.

**How to apply:** Preserve portrait orientation and aspect ratio during conversion and in both admin and shopper previews; do not crop videos to fill landscape containers.
