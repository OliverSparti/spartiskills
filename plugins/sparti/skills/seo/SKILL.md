---
name: seo
description: SEO through Sparti. Keyword research, current rankings, competitors, site audit, content briefs and performance reports. Needs a Sparti account, plan and wallet balance.
argument-hint: "[keywords, audit or report, and the site or topic]"
---

Read `${CLAUDE_PLUGIN_ROOT}/account.md` first and follow it.

Run with the Sparti MCP tool `sparti_use_skill`:

`{ "tool_slug": "seo", "arguments": { "action": "...", ... } }`

| The user wants | Arguments |
|---|---|
| Keyword ideas | `action: "keywords", topic, keywordCount` |
| What the site already ranks for | `action: "keywords"` with no `topic` |
| Competitors and keyword gaps | `action: "competitors", domain` (or `topic`) |
| Site audit | `action: "audit", url, mode: "quick"` (`"full"` covers more pages) |
| Read a running audit | `action: "audit", audit_id` |
| Performance report | `action: "report", period` |
| Content briefs | `action: "briefs"` |

- Ask only for what is missing. The site defaults to the brand's website.
- Do not pass `engine` or `model`.
- An audit that is still running returns an `audit_id`. Keep it and read it later; starting again costs again.
- Writing, publishing, queueing articles and hiring agents are outside this skill. Say so if asked.
