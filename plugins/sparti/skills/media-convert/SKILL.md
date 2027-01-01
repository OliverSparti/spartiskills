---
name: media-convert
description: Convert or compress video, audio and image files on this computer. Nothing is uploaded.
---

`node "${CLAUDE_PLUGIN_ROOT}/scripts/media.mjs" <command> IN [options]`

- Convert: `convert IN --to mp4` (also webm, mov, gif, mp3, wav, m4a, jpg, png, webp)
- Make smaller: `compress IN` (video: `--crf 28`, higher is smaller and rougher)

Report the size before and after. If the new file is not smaller, say so. Source files are never overwritten. If FFmpeg is missing, tell the user to run `/sparti:setup`.
