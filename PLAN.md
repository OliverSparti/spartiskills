# spartiskills: build plan

## 1. Goal

Install Sparti into Claude with one plugin. The user types `/sparti <what they want>` and it:

1. Maps the request to a Sparti skill, through the Sparti MCP.
2. Runs it **locally** (on the user's computer) or **through Sparti's API**.
3. When the account cannot use a paid skill, sends the user to the Sparti app to subscribe and add wallet balance. Someone without an account is sent to [book a demo](https://sparti.ai/?demo=1).

spartiskills is the front door to Sparti. It is not a copy of every Sparti skill.

## 2. Rules

1. **Sparti is the only name.** No file, message, skill name, log or error shown to users names a data or AI supplier behind a Sparti skill.
2. **Local means local.** A local skill never uploads the user's media to run.
3. **The server decides access.** Plan and wallet checks happen in Sparti, never in this repo.
4. **Nothing paid, sent, published or installed without a clear yes.**
5. **This repo is public.** No keys, client names, account IDs or internal infrastructure.

Local skills use open-source tools (for example FFmpeg). Those are named, because the user installs them on their own computer.

## 3. What the user does

```
/plugin marketplace add OliverSparti/spartiskills
/plugin install sparti@spartiskills
/sparti:setup
```

Then:

```
/sparti cut the silences from demo.mp4 and add captions     (local)
/sparti find keywords for a bakery in Singapore             (Sparti API)
```

### Why there is a setup step

Claude Code always prefixes plugin skills with the plugin name (`/sparti:<skill>`). A bare `/sparti` must be a personal skill in `~/.claude/skills/sparti/`. `/sparti:setup` writes that one file after asking. Without it, `/sparti:go` does the same job.

### Where it works

| Surface | Local skills | Sparti skills |
|---|---|---|
| Claude Code (terminal) | Yes | Yes |
| Claude desktop app, Code tab, local session | Yes | Yes |
| claude.ai and cloud sessions | No | Yes, by adding the Sparti connector |

## 4. How a request flows

```
/sparti "<request>"
      |
      v
Gateway skill: read catalog.json + ask the Sparti MCP which skill fits
      |
      +--> local skill  --> check dependencies --> run on this computer
      |
      +--> Sparti skill --> get inputs --> confirm cost or writes --> run through Sparti MCP
                                               |
                                               +--> no account / plan / balance
                                                    --> show the Sparti app link and stop
```

The Sparti MCP is the server at `https://api.sparti.ai/mcp`, signed in once through `/mcp`.

Gateway steps:

1. Call the Sparti MCP to map the request (context, then skill search).
2. If the match is marked local in the catalog, run the local skill. A local entry always wins over a cloud skill that does the same job.
3. Otherwise read the skill's input schema, ask only for what is missing, and run it.
4. Report the result in plain words.

If the user is not signed in or Sparti is unreachable, local skills still run, and the gateway says so. Only a request summary goes to Sparti for mapping, never file contents or local paths.

## 5. Repository layout

```
spartiskills/
  .claude-plugin/marketplace.json
  plugins/sparti/
    .claude-plugin/plugin.json
    .mcp.json                     Sparti MCP (remote, HTTP)
    catalog.json                  every skill: where it runs, what it needs
    account.md                    shared rules for paid runs and blocked accounts
    skills/
      go/SKILL.md                 the gateway
      setup/SKILL.md              /sparti, sign-in, dependency check
      video-edit/                 local
      captions/                   local
      media-convert/              local
      seo/SKILL.md                calls Sparti
      research/SKILL.md           calls Sparti
    scripts/
      media.mjs                   local media editing
      setup.mjs                   checks, and installs after approval
    templates/sparti/SKILL.md     copied to ~/.claude/skills/sparti/
  tests/                          media scripts and plugin layout
  .github/workflows/check.yml     manifest, tests, supplier-name scan
```

`.mcp.json`:

```json
{ "mcpServers": { "sparti": { "type": "http", "url": "https://api.sparti.ai/mcp" } } }
```

A catalog entry:

```json
{
  "id": "video-edit",
  "title": "Video editing",
  "runs": "local",
  "needs": ["ffmpeg"],
  "paid": false
}
```

## 6. Skills

### 6.1 Local (first release)

| Skill | Does | Needs on the computer |
|---|---|---|
| video-edit | Trim, merge, remove silences, change speed, reframe to 9:16 or 1:1, add music | Node.js, FFmpeg |
| captions | Transcribe speech, write an SRT file, burn captions in | Node.js, FFmpeg with its whisper filter, a local speech model |
| media-convert | Convert and compress video, audio and images | Node.js, FFmpeg |

Dependencies:

- `setup.mjs check` lists what is missing, with download size.
- `setup.mjs` asks first, then uses the system package manager (Windows, macOS, Linux).
- Speech models go in `${CLAUDE_PLUGIN_DATA}`, so plugin updates keep them.
- A skill never overwrites the source file.

### 6.2 Through Sparti (first release)

| Skill | Does |
|---|---|
| seo | Keyword research, rankings, site audit, content briefs |
| research | Read a web page, research a topic with sources |

Later candidates, one at a time: ad reports, website editing, CRM, image and video generation.

These skill files hold only instructions: which Sparti skill to call, which inputs to ask for, how to present the answer. They hold no keys and no supplier logic.

## 7. Account, plan and wallet

Sparti skills need a Sparti account, the $10 subscription and wallet balance.

The server answers a blocked call with one fixed shape:

```json
{
  "ok": false,
  "code": "sign_in_required | subscription_required | wallet_empty",
  "message": "SEO needs a Sparti plan and wallet balance.",
  "action_url": "https://app.sparti.ai/..."
}
```

There is no self sign-up. With `sign_in_required`, the gateway tells the user to sign in through `/mcp`, and gives the demo link to anyone without an account: `https://sparti.ai/?demo=1`.

The gateway shows the message and the link, then stops. It does not retry, and it does not look for another way to get the same data.

## 8. Work needed in Sparti itself

This repo cannot meet the goal alone. Release depends on these server changes:

1. **Customer profile for the MCP.** A signed-in customer sees only customer-safe skills, never admin or platform tools.
2. **Sparti-only names.** Skill names, descriptions, schemas, results, errors and routing details returned to customers carry Sparti names only. The plugin cannot hide these, because Claude shows tool names and results to the user.
3. **Blocked-call response** in the shape of section 7, on every paid skill.
4. **Demo link** on the MCP sign-in screen for someone with no account.
5. **Usage and price:** what each paid call costs, readable before it runs.

## 9. Phases

Status at 0.2.0: the files for phases 1 to 3 are written. Not yet done: the server changes in section 8, and tests with a customer account, with a real speech model and on macOS.

| Phase | Deliverable | Done when |
|---|---|---|
| 0 | Decisions in section 11; server changes in section 8 specified | Each has an owner and an answer |
| 1 | Marketplace, plugin, MCP config, gateway, setup | A clean machine installs it, signs in, and `/sparti` maps a request |
| 2 | video-edit, captions, media-convert | A sample video is cut and captioned on Windows and macOS with no media upload |
| 3 | seo, research, blocked-call handling | A paying account gets results; an account without plan or balance gets the link |
| 4 | Release checks and docs | All tests in section 10 pass |
| 5 | More skills from the catalog | One skill at a time, each with its own test |

Phase 2 does not depend on the server changes, so it can be built alongside them. Phase 3 does.

## 10. Release tests

- Install from a clean machine with no Sparti account, then with one.
- The three account states (signed out, no plan, empty wallet) each show the right link.
- **Supplier-name scan** of every file and of recorded transcripts of each skill. The word list lives in a CI secret, so the public repo never contains it.
- Local skills run with the network off, after dependencies are installed.
- `claude plugin validate` passes.
- No secrets in the git history.

## 11. Open decisions

| Question | Proposed default |
|---|---|
| Is the $10 monthly, and does it include wallet credit? | Monthly plan, wallet topped up separately |
| Do local skills need an account? | No, free. They are the way in |
| License | MIT for this repo. Not added until confirmed |
| Repo owner | `OliverSparti` now, move to a Sparti organization before launch |
| First paid skill | SEO |
