---
name: captions
description: Transcribe speech from a video or audio file into subtitles (SRT) and burn captions into a video, on this computer. Nothing is uploaded.
---

1. Find the speech model:
   `node "${CLAUDE_PLUGIN_ROOT}/scripts/setup.mjs" check --data "${CLAUDE_PLUGIN_DATA}"`
   If `speech_model` is null or `can_transcribe` is false, tell the user to run `/sparti:setup`. With their own SRT file, skip to step 4.
2. Transcribe, using the `speech_model` path. Add `--language en` (or another code) when it is known:
   `node "${CLAUDE_PLUGIN_ROOT}/scripts/media.mjs" transcribe IN --model "<speech_model>"`
3. Read the SRT file. Show it to the user and offer to fix names and misheard words before burning.
4. Burn it in:
   `node "${CLAUDE_PLUGIN_ROOT}/scripts/media.mjs" burn IN --subs FILE.srt`

Cut silences before transcribing, never after, or the timing drifts.
