#!/usr/bin/env node
// Test films of the two-picture bench v2 (design-pip-v2.md section 4): made once, then published by copy so that the sources
// cost almost no processor. Both have the flash (white picture) and beep of fake-camera.mjs / fake-mic.mjs.
//   main.mp4   1920x1080, 25 fps, 5 Mbit/s constant, BT.709 limited range, colour bars with moving noise, key frame 2 s
//   small.mp4  1280x720, 30 fps, 2 Mbit/s, BT.709 FULL range (a phone), moving test pattern, key frame 1 s
// The pulse pattern repeats every 10 s, so a film whose length is a multiple of 10 s loops without a seam.
//
// CLI: node make-bench-sources.mjs --ffmpeg <exe> --dir <folder> [--seconds 60]

import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, renameSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { PULSE_EXPR, makeSpeechWav } from './fake-mic.mjs';

export function filmArgs(kind, { wav, out, seconds }) {
  const main = kind === 'main';
  const flash = `drawbox=enable='${PULSE_EXPR}':color=white:t=fill`;
  const source = main ? 'smptehdbars=s=1920x1080:r=25' : 'testsrc2=s=1280x720:r=30';
  const range = main ? 'tv' : 'pc';
  const vf = `${main ? 'noise=alls=12:allf=t,' : ''}${flash},scale=out_range=${range}:out_color_matrix=bt709,format=yuv420p`;
  const rate = main ? '5M' : '2M';
  const g = main ? '50' : '30';
  return ['-hide_banner', '-loglevel', 'error', '-nostdin', '-y', '-f', 'lavfi', '-i', source, '-i', wav, '-t', String(seconds),
    '-map', '0:v', '-map', '1:a', '-vf', vf,
    '-c:v', 'libx264', '-preset', 'veryfast', '-b:v', rate, '-minrate', rate, '-maxrate', rate, '-bufsize', rate,
    ...(main ? ['-x264-params', 'nal-hrd=cbr'] : []),
    '-g', g, '-keyint_min', g, '-sc_threshold', '0', '-bf', '0',
    '-color_range', range, '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709',
    '-c:a', 'aac', '-b:a', '128k', '-ar', '48000', '-f', 'mp4', out];
}

/**
 * Makes what is missing in `dir` and returns { main, small, wav }. `spawnFn` lets the bench keep track of the child
 * (it must stay asynchronous: the bench's guard against a live runs meanwhile).
 */
export async function makeSources({ ffmpeg, dir, seconds = 60, spawnFn }) {
  mkdirSync(dir, { recursive: true });
  const out = { wav: join(dir, `speech-${seconds}.wav`), main: join(dir, `main-${seconds}.mp4`), small: join(dir, `small-${seconds}.mp4`) };
  if (!existsSync(out.wav)) makeSpeechWav(out.wav, seconds);
  for (const kind of ['main', 'small']) {
    if (existsSync(out[kind])) continue;
    const part = `${out[kind]}.part`;
    const args = filmArgs(kind, { wav: out.wav, out: part, seconds });
    const c = (spawnFn ?? ((e, a) => spawn(e, a, { stdio: 'inherit', windowsHide: true })))(ffmpeg, args);
    const code = await new Promise((r) => { c.once('exit', r); c.once('error', () => r(-1)); });
    if (code !== 0) throw new Error(`making ${kind} film failed (ffmpeg ${code})`);
    renameSync(part, out[kind]);
  }
  return out;
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const a = {};
  const argv = process.argv.slice(2);
  for (let i = 0; i + 1 < argv.length; i += 2) a[argv[i].replace(/^--/, '')] = argv[i + 1];
  const seconds = Number(a.seconds ?? 60);
  if (!a.ffmpeg || !a.dir || !Number.isInteger(seconds) || seconds < 10 || seconds % 10 !== 0) {
    console.error('usage: make-bench-sources.mjs --ffmpeg <exe> --dir <folder> [--seconds 60 (a multiple of 10)]');
    process.exit(2);
  }
  console.log(await makeSources({ ffmpeg: a.ffmpeg, dir: a.dir, seconds }));
}
