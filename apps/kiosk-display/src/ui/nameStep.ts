/**
 * The surau name is always shown in full. A long one steps its size and its tracking down by its length and wraps; it is
 * never cut. The steps are classes on the brand block (`.region-brand`), the sizes are in contract.css (`--bn-fk`,
 * `--bn-lk`) and a theme only sets the size it starts from. The settings take names of up to 80 letters, the last step.
 */
const STEPS: ReadonlyArray<readonly [over: number, cls: string]> = [
  [60, ' name-t4'],
  [40, ' name-t3'],
  [22, ' name-t2'],
  [16, ' name-t1'],
];
const isArabic = (c: string): boolean => c.charCodeAt(0) >= 0x600 && c.charCodeAt(0) <= 0x6ff;

/** The classes of a brand block for this name, each with its leading space; '' for a short Latin name. */
export function nameStepClass(name: string): string {
  const letters = Array.from(name);
  const step = STEPS.find(([over]) => letters.length > over)?.[1] ?? '';
  // Tracking would break the joined letters of an Arabic name.
  return step + (letters.some(isArabic) ? ' name-ar' : '');
}

/** The speaker's name on the live strip: one large line; a longer name is set smaller and may take a second line. */
export function speakerStepClass(name: string): string {
  return Array.from(name).length > 44 ? ' is-long' : '';
}
