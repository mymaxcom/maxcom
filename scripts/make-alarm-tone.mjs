// Regenerates the alarm tone of the TV display: three clean rising chimes (C5, E5, G5), original synthesis, no samples.
// Usage (from the repo root): node scripts/make-alarm-tone.mjs
// Writes apps/kiosk-display/src/assets/sounds/alarm.wav: mono, 22.05 kHz, 16-bit, peak normalised to -1 dBFS,
// with a 15 ms fade in and a 120 ms fade out so it never clicks.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'apps', 'kiosk-display', 'src', 'assets', 'sounds', 'alarm.wav');

const RATE = 22050;
const LENGTH_S = 2.7;
const NOTES = [
  { at: 0.0, hz: 523.25 },
  { at: 0.75, hz: 659.25 },
  { at: 1.5, hz: 783.99 },
];
// Soft bell: the note, its octave and a quiet twelfth, each fading a little faster than the one below it.
const PARTIALS = [
  { mult: 1, amp: 1, decay: 2.6 },
  { mult: 2, amp: 0.32, decay: 3.8 },
  { mult: 3, amp: 0.1, decay: 5.5 },
];

const n = Math.round(RATE * LENGTH_S);
const buf = new Float64Array(n);
for (const note of NOTES) {
  const start = Math.round(note.at * RATE);
  for (let i = start; i < n; i++) {
    const t = (i - start) / RATE;
    const attack = Math.min(1, t / 0.012);
    let s = 0;
    for (const p of PARTIALS) s += p.amp * Math.exp(-p.decay * t) * Math.sin(2 * Math.PI * note.hz * p.mult * t);
    buf[i] += attack * s;
  }
}

let peak = 0;
for (const v of buf) peak = Math.max(peak, Math.abs(v));
const gain = 0.891 / peak; // -1 dBFS
const fadeIn = Math.round(0.015 * RATE);
const fadeOut = Math.round(0.12 * RATE);
const pcm = Buffer.alloc(n * 2);
for (let i = 0; i < n; i++) {
  let v = buf[i] * gain;
  if (i < fadeIn) v *= i / fadeIn;
  if (i >= n - fadeOut) v *= (n - 1 - i) / fadeOut;
  pcm.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(v * 32767))), i * 2);
}

const head = Buffer.alloc(44);
head.write('RIFF', 0);
head.writeUInt32LE(36 + pcm.length, 4);
head.write('WAVEfmt ', 8);
head.writeUInt32LE(16, 16);
head.writeUInt16LE(1, 20); // PCM
head.writeUInt16LE(1, 22); // mono
head.writeUInt32LE(RATE, 24);
head.writeUInt32LE(RATE * 2, 28);
head.writeUInt16LE(2, 32);
head.writeUInt16LE(16, 34);
head.write('data', 36);
head.writeUInt32LE(pcm.length, 40);
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, Buffer.concat([head, pcm]));
console.log(`wrote ${out} (${head.length + pcm.length} bytes, ${LENGTH_S} s)`);
