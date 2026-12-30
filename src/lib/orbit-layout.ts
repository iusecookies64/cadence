// Coordinates on the 620-unit sky plate. The innermost two tracks are closest.
export const compactLimit = 270;
export const plateSize = 620;
export const radii = { day0: 105, day3: 166, weekly: 229, solidified: 277 } as const;
const trackGap = radii.day3 - radii.day0;

/** Fit circular targets by chord length, including when adjacent rings line up.
 * On very small plates use three stationary, separated bearings instead. */
export function layoutOrbit<T>(items: T[], radius: number, width: number) {
  const compact = width < compactLimit;
  const target = compact ? 32 : Math.min(44, Math.floor((width * trackGap) / plateSize));
  const r = (radius * width) / plateSize;
  const capacity = compact
    ? 1
    : Math.floor(Math.PI / Math.asin((Math.max(40, target) + 4) / (2 * r)));
  // Leave extra space for numbered groups, their halos and the orbit behind them.
  const slots = items.length <= capacity ? items.length : Math.min(14, Math.ceil(capacity * 0.6));
  const spacing = slots < 2 ? Infinity : 2 * r * Math.sin(Math.PI / slots);
  const diameter = Math.min(32, target - 10, width * 0.066, spacing * 0.48);
  const groups = Array.from({ length: slots }, (_, i) =>
    items.slice(
      Math.floor((i * items.length) / slots),
      Math.floor(((i + 1) * items.length) / slots),
    ),
  );
  return { groups, target, diameter, compact };
}
