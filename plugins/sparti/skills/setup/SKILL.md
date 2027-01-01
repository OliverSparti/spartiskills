---
name: setup
description: Set up Sparti on this computer. Adds the /sparti command, checks sign-in and installs what local skills need.
disable-model-invocation: true
---

Set up Sparti. Ask before each change, and change only what the user agrees to.

1. Run `node --version`. If Node.js 20.11 or newer is missing, point the user to https://nodejs.org and stop.
2. Check the computer:
   `node "${CLAUDE_PLUGIN_ROOT}/scripts/setup.mjs" check --data "${CLAUDE_PLUGIN_DATA}"`
3. Offer the `/sparti` command. After a yes:
   `node "${CLAUDE_PLUGIN_ROOT}/scripts/setup.mjs" command --yes`
4. If `ffmpeg` is null, show `ffmpeg_install_command`. After a yes, run the same script with `ffmpeg --yes`. If it needs an administrator password, give the user the command to run themselves.
5. If `speech_model` is null and `can_transcribe` is true, offer captions support and state the download size. After a yes, run the script with `model --yes --data "${CLAUDE_PLUGIN_DATA}"`. The larger `--model small` (488 MB) is more accurate.
6. If `can_transcribe` is false, say that this FFmpeg build cannot transcribe, so captions need an SRT file from the user.
7. Sign-in: call `sparti_context` on the Sparti MCP. If it is not signed in, point to `/mcp`. Someone without an account can book a demo: https://sparti.ai/?demo=1. Local skills work without signing in.

Finish with one line on what works now and what does not.
