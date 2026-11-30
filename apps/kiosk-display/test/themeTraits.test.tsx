import { render } from '@testing-library/preact';
import { expect, it } from 'vitest';
import { KIOSK_TEMPLATE_IDS } from '@surau/core';
import { CLASSIC_TRAITS, THEME_TRAITS, ThemeTraitsContext, traitsOf, useThemeTraits } from '../src/themes/traits.ts';

it('the traits of the six existing themes are the classic ones', () => {
  for (const id of KIOSK_TEMPLATE_IDS.slice(0, 6)) expect(THEME_TRAITS[id], id).toEqual(CLASSIC_TRAITS);
  expect(CLASSIC_TRAITS).toEqual({ side: 'classic', digits: 'text', flip: false, barTag: false });
});
it('bar is persistent with a bar tag and text digits', () => {
  expect(THEME_TRAITS.bar).toEqual({ side: 'persistent', digits: 'text', flip: false, barTag: true });
});
it('flipboard is persistent with cells that flip', () => {
  expect(THEME_TRAITS.flipboard).toEqual({ side: 'persistent', digits: 'cells', flip: true, barTag: false });
});
it('every built-in has traits', () => {
  for (const id of KIOSK_TEMPLATE_IDS) expect(THEME_TRAITS[id], id).toBeTruthy();
});
it('traitsOf follows the base: a built-in as itself, a pack as its base', () => {
  expect(traitsOf({ base: 'flipboard' })).toBe(THEME_TRAITS.flipboard);
  expect(traitsOf({ base: 'bar' })).toBe(THEME_TRAITS.bar);
  expect(traitsOf({ base: 'minimal' })).toBe(THEME_TRAITS.minimal);
});
it('traitsOf an unknown base is classic', () => {
  expect(traitsOf({ base: 'neon' })).toBe(CLASSIC_TRAITS);
  expect(traitsOf({ base: '__proto__' })).toBe(CLASSIC_TRAITS);
  expect(traitsOf({ base: 'constructor' })).toBe(CLASSIC_TRAITS);
  expect(traitsOf({ base: undefined as never })).toBe(CLASSIC_TRAITS);
});
it('the context defaults to the classic traits and carries a provided value', () => {
  let seen: unknown = null;
  const Probe = () => {
    seen = useThemeTraits();
    return null;
  };
  render(<Probe />);
  expect(seen).toEqual(CLASSIC_TRAITS);
  render(
    <ThemeTraitsContext.Provider value={THEME_TRAITS.flipboard}>
      <Probe />
    </ThemeTraitsContext.Provider>,
  );
  expect(seen).toEqual(THEME_TRAITS.flipboard);
});
