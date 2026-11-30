import { expect, it } from 'vitest';
import { packsError, sanitizePacks } from '../src/index.ts';

const pack = () => ({ assetId: 'b'.repeat(64), version: 1, title: 'Tema', base: 'creative', contract: 1, bytes: 1000, fonts: [], screens: [], images: {}, defaults: { semua: {}, skrin: {} } });

it('a tombstone under a built-in name is a valid packs map', () => {
  for (const name of ['bar', 'flipboard', 'default', 'arabic']) expect(packsError({ [name]: { removed: true } }), name).toBeNull();
  expect(packsError({ bar: { removed: true }, 'hijau-siti': pack() })).toBeNull();
});
it('a live record under a built-in name is refused', () => {
  for (const name of ['bar', 'flipboard', 'creative']) expect(packsError({ [name]: pack() }), name).not.toBeNull();
  expect(packsError({ bar: { removed: false } })).not.toBeNull();
  expect(packsError({ bar: { removed: true, version: 1 } })).not.toBeNull();
});
it('sanitizePacks hides a record named like a built-in', () => {
  const out = sanitizePacks({ bar: pack(), flipboard: { removed: true }, 'hijau-siti': pack() });
  expect(Object.keys(out)).toEqual(['hijau-siti']);
});
