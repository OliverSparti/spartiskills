# spartiskills

Sparti for Claude. Type `/sparti` and Claude picks the right skill, then runs it on your computer or through Sparti.

**Status: early preview (0.2.0).** Local media, SEO and web research skills. The Sparti skills have not been tested with a customer account yet. The full plan is in [PLAN.md](PLAN.md).

## Install

In Claude Code:

```
/plugin marketplace add OliverSparti/spartiskills
/plugin install sparti@spartiskills
/sparti:setup
```

You need [Node.js](https://nodejs.org) 20.11 or newer. Setup checks for FFmpeg and asks before it installs or downloads anything.

Then, for example:

```
/sparti cut the silences from demo.mp4 and add captions
```

## Two kinds of skills

| Kind | Where it runs | What you need | Skills |
|---|---|---|---|
| Local | Your computer | Node.js and FFmpeg | Video editing, captions, media conversion |
| Sparti | Sparti's API | A Sparti account, a plan and wallet balance | SEO, web research |

No Sparti account yet? [Book a demo](https://sparti.ai/?demo=1). Local skills work without one.
