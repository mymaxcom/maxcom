// What a built-in theme needs from the markup that CSS alone cannot give. The six first themes are pure CSS over one
// shared DOM (the classic traits); Bar and Flipboard each name what they add. An uploaded pack wears its base theme's traits.
import { createContext } from 'preact';
import { useContext } from 'preact/hooks';
import type { KioskTemplateId } from '@surau/core';

export interface ThemeTraits {
  /** 'persistent': the clock, the dates, the next-prayer countdown and the prayer strip stay on every screen. */
  side: 'classic' | 'persistent';
  /** 'cells': the clock and next-prayer countdown digits are separate elements. */
  digits: 'text' | 'cells';
  /** A changed digit cell flips. */
  flip: boolean;
  /** The highlighted prayer cell carries a short tag line. */
  barTag: boolean;
}

export const CLASSIC_TRAITS: ThemeTraits = { side: 'classic', digits: 'text', flip: false, barTag: false };

export const THEME_TRAITS: Readonly<Record<KioskTemplateId, ThemeTraits>> = {
  default: CLASSIC_TRAITS,
  colourful: CLASSIC_TRAITS,
  creative: CLASSIC_TRAITS,
  oldschool: CLASSIC_TRAITS,
  minimal: CLASSIC_TRAITS,
  arabic: CLASSIC_TRAITS,
  bar: { side: 'persistent', digits: 'text', flip: false, barTag: true },
  flipboard: { side: 'persistent', digits: 'cells', flip: true, barTag: false },
};

/** The traits of a theme (or of the base of an uploaded pack). An unknown base is classic; never throws. */
export function traitsOf(theme: { base: string }): ThemeTraits {
  const base = theme?.base;
  return typeof base === 'string' && Object.prototype.hasOwnProperty.call(THEME_TRAITS, base)
    ? THEME_TRAITS[base as KioskTemplateId]
    : CLASSIC_TRAITS;
}

export const ThemeTraitsContext = createContext<ThemeTraits>(CLASSIC_TRAITS);

export function useThemeTraits(): ThemeTraits {
  return useContext(ThemeTraitsContext);
}
