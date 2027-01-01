---
name: research
description: Web research through Sparti. Read a web page or document link, or research a topic and report with sources. Needs a Sparti account, plan and wallet balance.
argument-hint: "[a link, or a question]"
---

Read `${CLAUDE_PLUGIN_ROOT}/account.md` first and follow it.

## Read a link

Call `sparti_use_skill` with `{ "tool_slug": "read_link", "arguments": { "url": "..." } }`.

If the reply is `auth_required`, the file is private: ask the user to connect the account in the Sparti app or to share the file by link.

## Research a topic

1. Find the current research tool: call `sparti_search_tools` with `{ "query": "deep web research report with sources" }` and take the match that does that job.
2. Read its inputs with `sparti_get_tool_schemas`.
3. Run it with `sparti_use_skill`, passing the user's question as `query`.
4. If the reply is `queued` with a `job_id`, check `agent_job_status` until it completes or fails. Do not start it twice.

Give the findings with their source links. Say which points rest on a single source.
