/**
 * "Information off" (`liveOnKiosk.showStrip` false): nothing is written over or beside the live picture. One rule for
 * the TV page and for the picture the box makes for YouTube.
 */
export function liveInfoOff(settings: { showStrip?: unknown } | null | undefined): boolean {
  return settings?.showStrip === false;
}
