#!/usr/bin/env node
// Checks and installs what local skills need. Installs only with --yes.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { parseArgs } from 'node:util';

const MODELS = {
  base: { file: 'ggml-base.bin', size: '148 MB' },
  small: { file: 'ggml-small.bin', size: '488 MB' },
};
const MODEL_URL = 'https://huggingface.co/ggerganov/whisper.cpp/resolve/main/';

const INSTALLERS = {
  win32: [['winget', ['install', '--id', 'Gyan.FFmpeg', '-e']]],
  darwin: [['brew', ['install', 'ffmpeg']]],
  linux: [
    ['apt-get', ['install', '-y', 'ffmpeg']],
    ['dnf', ['install', '-y', 'ffmpeg']],
  ],
};

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { data: { type: 'string' }, model: { type: 'string', default: 'base' }, yes: { type: 'boolean' } },
});

const output = (bin, args) => {
  const r = spawnSync(bin, args, { encoding: 'utf8' });
  return r.error || r.status !== 0 ? null : r.stdout;
};

function dataDir() {
  return values.data || path.join(os.homedir(), '.sparti');
}

function installedModel() {
  for (const { file } of Object.values(MODELS).reverse()) {
    const full = path.join(dataDir(), 'models', file);
    if (fs.existsSync(full)) return full;
  }
  return null;
}

function installCommand() {
  const found = (INSTALLERS[process.platform] || []).find(([bin]) => output(bin, ['--version']) !== null);
  if (!found) return null;
  const [bin, args] = found;
  const needsRoot = process.platform === 'linux' && process.getuid?.() !== 0;
  return needsRoot ? ['sudo', [bin, ...args]] : [bin, args];
}

function check() {
  const version = output('ffmpeg', ['-hide_banner', '-version']);
  const filters = version ? output('ffmpeg', ['-hide_banner', '-filters']) || '' : '';
  const install = installCommand();
  return {
    ffmpeg: version ? version.split('\n')[0].trim() : null,
    ffprobe: output('ffprobe', ['-version']) !== null,
    can_transcribe: /\swhisper\s/.test(filters),
    can_burn_captions: /\ssubtitles\s/.test(filters),
    speech_model: installedModel(),
    ffmpeg_install_command: version ? null : install && [install[0], ...install[1]].join(' '),
    model_download: installedModel() ? null : MODELS.base.size,
  };
}

function needYes(what) {
  if (!values.yes) {
    console.error(`${what}\nRun again with --yes to do it.`);
    process.exit(2);
  }
}

async function installModel() {
  const model = MODELS[values.model];
  if (!model) throw new Error(`--model is one of: ${Object.keys(MODELS).join(', ')}`);
  const target = path.join(dataDir(), 'models', model.file);
  if (fs.existsSync(target)) return { speech_model: target };
  needYes(`This downloads ${model.file} (${model.size}) from ${MODEL_URL} to ${target}.`);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  const res = await fetch(MODEL_URL + model.file);
  if (!res.ok) throw new Error(`Download failed: HTTP ${res.status}`);
  const part = `${target}.part`;
  try {
    await fs.promises.writeFile(part, res.body);
    const expected = Number(res.headers.get('content-length'));
    if (expected && fs.statSync(part).size !== expected) throw new Error('Download was cut short. Try again.');
    fs.renameSync(part, target);
  } finally {
    fs.rmSync(part, { force: true });
  }
  return { speech_model: target };
}

function installFfmpeg() {
  const install = installCommand();
  if (!install) throw new Error('No supported package manager. Install FFmpeg from https://ffmpeg.org/download.html');
  const [bin, args] = install;
  needYes(`This runs: ${bin} ${args.join(' ')}`);
  const r = spawnSync(bin, args, { stdio: 'inherit' });
  if (r.status !== 0) throw new Error('The install did not finish.');
  return { installed: 'ffmpeg', note: 'Open a new terminal if ffmpeg is not found yet.' };
}

// A plugin skill is always /sparti:<name>. The bare /sparti is a personal skill.
function installCommandFile() {
  const source = path.join(import.meta.dirname, '..', 'templates', 'sparti', 'SKILL.md');
  const target = path.join(process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude'), 'skills', 'sparti', 'SKILL.md');
  const wanted = fs.readFileSync(source, 'utf8');
  if (fs.existsSync(target)) {
    if (fs.readFileSync(target, 'utf8') === wanted) return { command: '/sparti', file: target };
    throw new Error(`${target} already exists with other content. It was left as it is.`);
  }
  needYes(`This creates ${target} so that /sparti works.`);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, wanted, { flag: 'wx' });
  return { command: '/sparti', file: target };
}

const actions = { check, model: installModel, ffmpeg: installFfmpeg, command: installCommandFile };
const action = actions[positionals[0] || 'check'];

try {
  if (!action) throw new Error(`setup.mjs ${Object.keys(actions).join('|')} [--data dir] [--model base|small] [--yes]`);
  console.log(JSON.stringify(await action(), null, 2));
} catch (err) {
  console.error(err.message);
  process.exit(1);
}
