---
name: video-edit
description: Edit an existing video or audio file on this computer. Trim, merge, remove silences, change speed, reframe to vertical or square, add or replace music. Nothing is uploaded.
---

Run one command per step, and feed each output into the next step.

`node "${CLAUDE_PLUGIN_ROOT}/scripts/media.mjs" <command> <input...> [options]`

| Job | Command |
|---|---|
| Length, size, audio | `probe IN` |
| Keep a part | `trim IN --start 0:05 --end 1:30` |
| Join clips | `merge A B C` |
| Remove silences | `cut-silence IN` (`--db -30 --min 0.5 --pad 0.1`) |
| Faster or slower | `speed IN --factor 1.25` |
| Vertical or square | `reframe IN --aspect 9:16` |
| Background music | `music IN --track SONG --volume 0.25` (`--replace` removes the original sound) |

- Probe first.
- Source files are never overwritten. Each command prints the new file path. Use `--out` to choose one.
- `reframe` crops the centre. Say so, because people at the edges can be cut off.
- If FFmpeg is missing, tell the user to run `/sparti:setup`.
