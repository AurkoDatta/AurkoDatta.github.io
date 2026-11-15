export type Rgb = [number, number, number];

const probe = document.createElement('canvas').getContext('2d');

/** A colour token as sRGB components in 0..1, exactly as CSS resolves it. */
export function readColor(token: string): Rgb {
  const value = getComputedStyle(document.documentElement).getPropertyValue(token).trim();
  if (!probe) return [0, 0, 0];
  probe.fillStyle = '#000';
  probe.fillStyle = value;
  const hex = probe.fillStyle; // normalised to #rrggbb
  return [
    parseInt(hex.slice(1, 3), 16) / 255,
    parseInt(hex.slice(3, 5), 16) / 255,
    parseInt(hex.slice(5, 7), 16) / 255,
  ];
}
