# Sparti plugin

Sparti for Claude Code: one command that picks a skill and runs it.

## Skills

| Skill | Does |
|---|---|
| `/sparti:go` | Maps your request to a skill |
| `/sparti:setup` | Adds the `/sparti` command, checks sign-in, installs what local skills need |
| `/sparti:video-edit` | Trim, merge, remove silences, change speed, reframe, add music |
| `/sparti:captions` | Transcribe speech to SRT and burn captions in |
| `/sparti:media-convert` | Convert and compress video, audio and images |
| `/sparti:seo` | Keywords, rankings, competitors, site audit, reports, briefs (paid) |
| `/sparti:research` | Read a link, or research a topic with sources (paid) |

The paid skills need a Sparti account, plan and wallet balance, and ask before each run.

## Setup

Needs Node.js 20.11 or newer and FFmpeg. Run `/sparti:setup`; it asks before each change. Captions also need a speech model (148 MB or 488 MB), downloaded only after you agree. Transcription needs an FFmpeg build that includes the `whisper` filter; without it, bring your own SRT file.

## Your files

Media is processed on your computer and is not uploaded. Source files are never overwritten. The plugin connects to the Sparti server at `api.sparti.ai` to map requests. No account yet? [Book a demo](https://sparti.ai/?demo=1).
