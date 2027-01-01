// Needs ffmpeg and ffprobe on the PATH. Run: node --test tests/
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { keepSegments, main, probe, renumber, seconds } from '../plugins/sparti/scripts/media.mjs';

let dir;
let clip;
let mute;

const make = (args) => {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', ...args], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
};
const near = (actual, expected, slack = 0.35) =>
  assert.ok(Math.abs(actual - expected) <= slack, `expected about ${expected}, got ${actual}`);

before(() => {
  // A folder with a space and a quote, to catch path escaping.
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "sparti test's "));
  clip = path.join(dir, 'clip.mp4');
  mute = path.join(dir, 'mute.mp4');
  // 6 seconds with a silent gap from second 2 to second 4.
  make(['-f', 'lavfi', '-i', 'testsrc=s=640x360:r=30:d=6', '-f', 'lavfi', '-i', 'sine=f=440:d=6',
    '-af', "volume=0:enable='between(t,2,4)'", '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', clip]);
  make(['-f', 'lavfi', '-i', 'testsrc=s=320x240:r=25:d=2', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', mute]);
});

after(() => fs.rmSync(dir, { recursive: true, force: true }));

test('times parse', () => {
  assert.equal(seconds('90'), 90);
  assert.equal(seconds('1:30'), 90);
  assert.equal(seconds('00:01:30.5'), 90.5);
  assert.throws(() => seconds('soon'));
});

test('silences at both ends and in the middle are cut', () => {
  const keep = keepSegments([{ start: 0, end: 1 }, { start: 3, end: 5 }, { start: 9, end: Infinity }], 10, 0);
  assert.deepEqual(keep, [[1, 3], [5, 9]]);
});

test('subtitles are numbered from 1, and spoken numbers stay', () => {
  const srt = '0\n00:00:00,000 --> 00:00:01,000\n2027\n\n1\n00:00:01,000 --> 00:00:02,000\nHi\n';
  assert.equal(renumber(srt), '1\n00:00:00,000 --> 00:00:01,000\n2027\n\n2\n00:00:01,000 --> 00:00:02,000\nHi\n');
});

test('trim', () => near(probe(main(['trim', clip, '--start', '1', '--end', '3']).out).duration, 2));

test('cut-silence', () => near(main(['cut-silence', clip, '--db', '-40']).after, 4.2, 0.5));

test('merge, with one clip that has no audio', () => {
  const info = probe(main(['merge', clip, mute]).out);
  near(info.duration, 8);
  assert.equal(info.width, 640);
  assert.ok(info.hasAudio);
});

test('speed', () => near(probe(main(['speed', clip, '--factor', '2']).out).duration, 3));

test('reframe to vertical', () => {
  const info = probe(main(['reframe', clip, '--aspect', '9:16']).out);
  assert.ok(info.height > info.width);
});

test('music is mixed and keeps the length', () => {
  const song = main(['convert', clip, '--to', 'mp3']).out;
  near(probe(main(['music', mute, '--track', song]).out).duration, 2);
});

test('convert and compress', () => {
  assert.ok(fs.existsSync(main(['convert', clip, '--to', 'gif']).out));
  const jpg = main(['convert', clip, '--to', 'jpg']).out;
  assert.ok(fs.existsSync(main(['compress', jpg]).out));
  assert.ok(main(['compress', clip]).after_bytes > 0);
});

test('burn captions', () => {
  const srt = path.join(dir, 'my subs.srt');
  fs.writeFileSync(srt, '1\n00:00:00,000 --> 00:00:02,000\nHello\n');
  near(probe(main(['burn', clip, '--subs', srt]).out).duration, 6);
});

test('a source file is never overwritten', () => {
  assert.throws(() => main(['trim', clip, '--end', '1', '--out', clip]), /already exists/);
  const first = main(['trim', clip, '--end', '1']).out;
  assert.notEqual(main(['trim', clip, '--end', '1']).out, first);
});
