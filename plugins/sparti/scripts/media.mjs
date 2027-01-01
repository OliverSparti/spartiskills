#!/usr/bin/env node
// Local media editing with FFmpeg. Nothing leaves this computer.
// A source file is never overwritten.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { parseArgs } from 'node:util';

const VIDEO = ['-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-pix_fmt', 'yuv420p'];
const AUDIO = ['-c:a', 'aac', '-b:a', '160k'];
const EVEN = 'scale=trunc(iw/2)*2:trunc(ih/2)*2';
const IMAGE_EXT = new Set(['.jpg', '.jpeg', '.png', '.webp']);
const AUDIO_EXT = new Set(['.mp3', '.wav', '.m4a', '.aac', '.flac', '.ogg']);

const USAGE = `media.mjs <command> <input...> [options]
  probe <in>
  trim <in> [--start S] [--end S]
  merge <in> <in> ...
  cut-silence <in> [--db -30] [--min 0.5] [--pad 0.1]
  speed <in> --factor 1.25
  reframe <in> --aspect 9:16
  music <in> --track <audio> [--volume 0.25] [--replace]
  convert <in> --to mp4|webm|mov|gif|mp3|wav|m4a|jpg|png|webp
  compress <in> [--crf 28]
  transcribe <in> --model <file> [--language auto]
  burn <in> --subs <file.srt>
Every command that writes accepts --out <file>.`;

class UserError extends Error {}

function run(bin, args, opts = {}) {
  const r = spawnSync(bin, args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, ...opts });
  if (r.error) {
    if (r.error.code === 'ENOENT') throw new UserError(`${bin} is not installed. Run /sparti:setup.`);
    throw r.error;
  }
  if (r.status !== 0) throw new UserError(`${bin} failed:\n${(r.stderr || '').trim().split('\n').slice(-12).join('\n')}`);
  return r;
}

const ffmpeg = (args, opts) => run('ffmpeg', ['-hide_banner', '-nostdin', '-n', ...args], opts);

export function probe(file) {
  if (!fs.existsSync(file)) throw new UserError(`File not found: ${file}`);
  const r = run('ffprobe', ['-v', 'error', '-show_format', '-show_streams', '-of', 'json', file]);
  const data = JSON.parse(r.stdout);
  const v = data.streams.find((s) => s.codec_type === 'video' && !s.disposition?.attached_pic);
  const a = data.streams.find((s) => s.codec_type === 'audio');
  const [num, den] = (v?.avg_frame_rate || '0/1').split('/').map(Number);
  return {
    duration: Number(data.format.duration) || 0,
    size: Number(data.format.size) || 0,
    width: v?.width || 0,
    height: v?.height || 0,
    fps: den && num ? Math.round((num / den) * 100) / 100 : 30,
    hasVideo: Boolean(v),
    hasAudio: Boolean(a),
  };
}

// The default name sits beside the source and never replaces a file.
function outPath(input, tag, ext, wanted) {
  if (wanted) {
    const out = path.resolve(wanted);
    if (fs.existsSync(out)) throw new UserError(`${out} already exists. Pick another --out.`);
    return out;
  }
  const { dir, name, ext: srcExt } = path.parse(path.resolve(input));
  const e = ext || srcExt || '.mp4';
  let out = path.join(dir, `${name}.${tag}${e}`);
  for (let i = 2; fs.existsSync(out); i += 1) out = path.join(dir, `${name}.${tag}-${i}${e}`);
  return out;
}

function num(value, name, fallback) {
  if (value === undefined) return fallback;
  const n = Number(value);
  if (!Number.isFinite(n)) throw new UserError(`--${name} must be a number.`);
  return n;
}

// "90", "1:30" and "00:01:30.5" all mean seconds.
export function seconds(value) {
  const parts = String(value).split(':').map(Number);
  if (parts.length > 3 || parts.some((p) => !Number.isFinite(p) || p < 0)) throw new UserError(`Not a time: ${value}`);
  return parts.reduce((total, p) => total * 60 + p, 0);
}

export function keepSegments(silences, duration, pad) {
  const keep = [];
  let cursor = 0;
  for (const { start, end } of silences) {
    const cutFrom = start <= 0 ? 0 : start + pad;
    const cutTo = end >= duration ? duration : end - pad;
    if (cutTo <= cutFrom) continue;
    if (cutFrom - cursor > 0.05) keep.push([cursor, cutFrom]);
    cursor = cutTo;
  }
  if (duration - cursor > 0.05) keep.push([cursor, duration]);
  return keep;
}

// FFmpeg numbers subtitles from 0. SRT starts at 1, and some editors insist.
export function renumber(srt) {
  let n = 0;
  return srt.replace(/^\d+(?=\r?\n\d\d:\d\d:\d\d,\d{3} -->)/gm, () => String((n += 1)));
}

function detectSilence(input, db, min) {
  const r = ffmpeg(['-i', input, '-vn', '-af', `silencedetect=noise=${db}dB:d=${min}`, '-f', 'null', '-']);
  const out = [];
  let start = null;
  for (const m of r.stderr.matchAll(/silence_(start|end): (-?[\d.]+)/g)) {
    if (m[1] === 'start') start = Math.max(0, Number(m[2]));
    else if (start !== null) {
      out.push({ start, end: Number(m[2]) });
      start = null;
    }
  }
  if (start !== null) out.push({ start, end: Infinity });
  return out;
}

const commands = {
  probe([input]) {
    return probe(input);
  },

  trim([input], o) {
    const info = probe(input);
    const start = o.start === undefined ? 0 : seconds(o.start);
    const end = o.end === undefined ? info.duration : seconds(o.end);
    if (end <= start) throw new UserError('--end must be after --start.');
    const out = outPath(input, 'trim', null, o.out);
    const codec = info.hasVideo ? ['-vf', EVEN, ...VIDEO, ...AUDIO] : [];
    ffmpeg(['-ss', String(start), '-i', input, '-t', String(end - start), ...codec, out]);
    return { out };
  },

  merge(inputs, o) {
    if (inputs.length < 2) throw new UserError('merge needs two files or more.');
    const infos = inputs.map(probe);
    if (infos.some((i) => !i.hasVideo)) throw new UserError('merge takes video files only.');
    const W = infos[0].width - (infos[0].width % 2);
    const H = infos[0].height - (infos[0].height % 2);
    const args = inputs.flatMap((f) => ['-i', f]);
    const filters = [];
    let extra = inputs.length;
    const pads = infos.map((info, i) => {
      filters.push(`[${i}:v]scale=${W}:${H}:force_original_aspect_ratio=decrease,pad=${W}:${H}:(ow-iw)/2:(oh-ih)/2,setsar=1,fps=${infos[0].fps}[v${i}]`);
      let source = `${i}:a`;
      if (!info.hasAudio) {
        args.push('-f', 'lavfi', '-t', String(info.duration), '-i', 'anullsrc=r=48000:cl=stereo');
        source = `${extra}:a`;
        extra += 1;
      }
      filters.push(`[${source}]aresample=48000,aformat=channel_layouts=stereo[a${i}]`);
      return `[v${i}][a${i}]`;
    });
    filters.push(`${pads.join('')}concat=n=${inputs.length}:v=1:a=1[v][a]`);
    const out = outPath(inputs[0], 'merged', '.mp4', o.out);
    ffmpeg([...args, '-filter_complex', filters.join(';'), '-map', '[v]', '-map', '[a]', ...VIDEO, ...AUDIO, out]);
    return { out };
  },

  'cut-silence'([input], o) {
    const info = probe(input);
    if (!info.hasAudio) throw new UserError('This file has no audio, so there are no silences to find.');
    const db = num(o.db, 'db', -30);
    const min = num(o.min, 'min', 0.5);
    const pad = num(o.pad, 'pad', 0.1);
    const keep = keepSegments(detectSilence(input, db, min), info.duration, pad);
    if (!keep.length) throw new UserError('The whole file is below the silence level. Try a lower --db, such as -45.');
    const kept = keep.reduce((t, [a, b]) => t + (b - a), 0);
    if (info.duration - kept < 0.1) return { out: null, message: 'No silence to cut.' };
    const filters = [];
    const pads = keep.map(([a, b], i) => {
      if (info.hasVideo) filters.push(`[0:v]trim=${a}:${b},setpts=PTS-STARTPTS[v${i}]`);
      filters.push(`[0:a]atrim=${a}:${b},asetpts=PTS-STARTPTS[a${i}]`);
      return info.hasVideo ? `[v${i}][a${i}]` : `[a${i}]`;
    });
    filters.push(`${pads.join('')}concat=n=${keep.length}:v=${info.hasVideo ? 1 : 0}:a=1${info.hasVideo ? '[vc]' : ''}[a]`);
    if (info.hasVideo) filters.push(`[vc]${EVEN}[v]`);
    const out = outPath(input, 'nosilence', null, o.out);
    const maps = info.hasVideo ? ['-map', '[v]', '-map', '[a]', ...VIDEO, ...AUDIO] : ['-map', '[a]'];
    const graph = filters.join(';');
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'sparti-'));
    try {
      // Windows limits command length, so a long cut list goes through a file (FFmpeg 7 or newer).
      let graphArgs = ['-filter_complex', graph];
      if (graph.length > 20000) {
        const script = path.join(tmp, 'graph.txt');
        fs.writeFileSync(script, graph);
        graphArgs = ['-/filter_complex', script];
      }
      ffmpeg(['-i', input, ...graphArgs, ...maps, out]);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
    return { out, before: info.duration, after: probe(out).duration };
  },

  speed([input], o) {
    const factor = num(o.factor, 'factor');
    if (!(factor >= 0.5 && factor <= 4)) throw new UserError('--factor must be between 0.5 and 4.');
    const info = probe(input);
    const out = outPath(input, `x${factor}`, null, o.out);
    const args = ['-i', input];
    if (info.hasVideo) args.push('-vf', `setpts=PTS/${factor},${EVEN}`, ...VIDEO);
    if (info.hasAudio) args.push('-af', `atempo=${factor}`, ...(info.hasVideo ? AUDIO : []));
    ffmpeg([...args, out]);
    return { out };
  },

  reframe([input], o) {
    const m = /^(\d+):(\d+)$/.exec(o.aspect || '');
    if (!m || !Number(m[1]) || !Number(m[2])) throw new UserError('--aspect looks like 9:16, 1:1 or 16:9.');
    const [, w, h] = m;
    const out = outPath(input, `${w}x${h}`, null, o.out);
    const crop = `crop='min(iw,ih*${w}/${h})':'min(ih,iw*${h}/${w})',${EVEN}`;
    ffmpeg(['-i', input, '-vf', crop, ...VIDEO, '-c:a', 'copy', out]);
    return { out };
  },

  music([input], o) {
    if (!o.track) throw new UserError('--track <audio file> is required.');
    const info = probe(input);
    if (!probe(o.track).hasAudio) throw new UserError('The track has no audio.');
    const volume = num(o.volume, 'volume', 0.25);
    const out = outPath(input, 'music', null, o.out);
    const mix = !o.replace && info.hasAudio
      ? `[1:a]volume=${volume}[m];[0:a][m]amix=inputs=2:duration=first:normalize=0[a]`
      : `[1:a]volume=${o.replace ? 1 : volume}[a]`;
    ffmpeg(['-i', input, '-stream_loop', '-1', '-i', o.track, '-filter_complex', mix,
      '-map', '0:v?', '-map', '[a]', '-c:v', 'copy', ...AUDIO, '-t', String(info.duration), out]);
    return { out };
  },

  convert([input], o) {
    if (!o.to) throw new UserError('--to <format> is required.');
    const ext = `.${o.to.replace(/^\./, '').toLowerCase()}`;
    probe(input);
    const out = outPath(input, 'converted', ext, o.out);
    let codec;
    if (IMAGE_EXT.has(ext)) codec = ['-frames:v', '1', '-update', '1'];
    else if (AUDIO_EXT.has(ext)) codec = ['-vn'];
    else if (ext === '.mp4' || ext === '.mov') codec = ['-vf', EVEN, ...VIDEO, ...AUDIO];
    else if (ext === '.webm') codec = ['-c:v', 'libvpx-vp9', '-crf', '32', '-b:v', '0', '-c:a', 'libopus'];
    else if (ext === '.gif') codec = ['-vf', 'fps=12,scale=min(720\\,iw):-2:flags=lanczos'];
    else throw new UserError(`Unsupported format: ${o.to}`);
    ffmpeg(['-i', input, ...codec, out]);
    return { out };
  },

  compress([input], o) {
    const info = probe(input);
    const ext = path.extname(input).toLowerCase();
    let out;
    if (IMAGE_EXT.has(ext)) {
      out = outPath(input, 'small', '.jpg', o.out);
      ffmpeg(['-i', input, '-frames:v', '1', '-update', '1', '-q:v', '5', out]);
    } else if (AUDIO_EXT.has(ext) || !info.hasVideo) {
      out = outPath(input, 'small', '.mp3', o.out);
      ffmpeg(['-i', input, '-vn', '-b:a', '96k', out]);
    } else {
      out = outPath(input, 'small', '.mp4', o.out);
      const crf = String(num(o.crf, 'crf', 28));
      ffmpeg(['-i', input, '-vf', EVEN, '-c:v', 'libx264', '-crf', crf, '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '128k', out]);
    }
    return { out, before_bytes: info.size, after_bytes: fs.statSync(out).size };
  },

  transcribe([input], o) {
    if (!o.model || !fs.existsSync(o.model)) throw new UserError('No speech model found. Run /sparti:setup.');
    if (!probe(input).hasAudio) throw new UserError('This file has no audio to transcribe.');
    const language = o.language || 'auto';
    if (!/^[a-z]{2,4}$/i.test(language)) throw new UserError('--language is a short code such as en or fr.');
    const out = outPath(input, 'captions', '.srt', o.out);
    // Filter options cannot hold Windows paths safely, so FFmpeg runs in the model folder with plain names.
    const modelDir = path.dirname(path.resolve(o.model));
    const modelName = path.basename(o.model);
    const tmpName = `transcript-${process.pid}-${Date.now()}.srt`;
    const tmp = path.join(modelDir, tmpName);
    try {
      ffmpeg(['-i', path.resolve(input), '-vn', '-af',
        `aresample=16000,whisper=model=${modelName}:language=${language}:queue=10:destination=${tmpName}:format=srt`,
        '-f', 'null', '-'], { cwd: modelDir });
      if (!fs.existsSync(tmp) || !fs.statSync(tmp).size) throw new UserError('No speech was found.');
      fs.writeFileSync(out, renumber(fs.readFileSync(tmp, 'utf8')), { flag: 'wx' });
    } finally {
      fs.rmSync(tmp, { force: true });
    }
    return { out };
  },

  burn([input], o) {
    if (!o.subs || !fs.existsSync(o.subs)) throw new UserError('--subs <file.srt> is required.');
    if (!probe(input).hasVideo) throw new UserError('Captions can only be burned into a video.');
    const out = outPath(input, 'captioned', '.mp4', o.out);
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'sparti-'));
    try {
      fs.copyFileSync(o.subs, path.join(tmp, 'subs.srt'));
      ffmpeg(['-i', path.resolve(input), '-vf', `subtitles=subs.srt,${EVEN}`, ...VIDEO, '-c:a', 'copy', out], { cwd: tmp });
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
    return { out };
  },
};

const OPTIONS = Object.fromEntries(
  ['start', 'end', 'db', 'min', 'pad', 'factor', 'aspect', 'track', 'volume', 'to', 'crf', 'model', 'language', 'subs', 'out']
    .map((name) => [name, { type: 'string' }]),
);

export function main(argv) {
  // "--db -30" is a value, not a flag.
  const args = [];
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i].startsWith('--') && /^-\d/.test(argv[i + 1] || '')) {
      args.push(`${argv[i]}=${argv[i + 1]}`);
      i += 1;
    } else args.push(argv[i]);
  }
  const { values, positionals } = parseArgs({ args, allowPositionals: true, options: { ...OPTIONS, replace: { type: 'boolean' } } });
  const [name, ...inputs] = positionals;
  if (!Object.hasOwn(commands, name || '') || !inputs.length) throw new UserError(USAGE);
  return commands[name](inputs, values);
}

if (import.meta.filename === path.resolve(process.argv[1] || '')) {
  try {
    console.log(JSON.stringify(main(process.argv.slice(2)), null, 2));
  } catch (err) {
    console.error(err instanceof UserError || err.code?.startsWith('ERR_PARSE_ARGS') ? err.message : err.stack);
    process.exit(1);
  }
}
