---
name: go
description: The Sparti gateway. Use when the user types /sparti or /sparti:go, or asks for Sparti to do something. Maps the request to a Sparti skill and runs it.
argument-hint: "[what you want done]"
allowed-tools: Read, mcp__plugin_sparti_sparti__sparti_context, mcp__plugin_sparti_sparti__sparti_search_tools
---

Request: $ARGUMENTS

If the request is empty, list what is in the catalog in plain words and ask what they want.

## 1. Map

1. Read `${CLAUDE_PLUGIN_ROOT}/catalog.json`.
2. Call `sparti_search_tools` on the Sparti MCP with a short summary of the job, such as "cut silences from a video". Send no file names, paths or file contents.
3. Pick from the catalog. A local entry always wins over a Sparti skill that does the same job.

If the Sparti tools are missing or ask for sign-in, still run local skills. Say once: "You're not signed in to Sparti. Sign in with /mcp. No account yet? Book a demo: https://sparti.ai/?demo=1"

## 2. Run

- Local entry: use the matching skill (`sparti:video-edit`, `sparti:captions`, `sparti:media-convert`).
- Sparti entry: use the matching skill (`sparti:seo`, `sparti:research`). It confirms cost first and handles a blocked account.
- Anything with `"available": false` or outside the catalog: say it is not open in this version of the plugin, and stop. Do not run it through another Sparti tool.

## Always

- Call the product Sparti. Never name a data or AI supplier, and never repeat internal tool names or routing details from a Sparti reply.
- Ask before anything that costs money, sends, publishes or installs.
- Report the result in plain words, with the output file path.
