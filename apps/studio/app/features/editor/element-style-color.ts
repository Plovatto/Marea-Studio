const RGBA = /^rgba\((\d{1,3}), ?(\d{1,3}), ?(\d{1,3}), ?([\d.]+)\)$/;

const FULL = 100;

const BASE = 16;

const CHANNEL = 2;

const toHex = (channels: readonly number[]) =>
  `#${channels
    .map((channel) => channel.toString(BASE).padStart(CHANNEL, '0'))
    .join('')
    .toUpperCase()}`;

export interface ColorParts {
  hex: string;
  alpha: number;
}

export function colorParts(value: string): ColorParts {
  const match = RGBA.exec(value);
  if (!match) return { hex: value.toUpperCase(), alpha: FULL };
  const [red = 0, green = 0, blue = 0] = match.slice(1, 4).map(Number);
  return { hex: toHex([red, green, blue]), alpha: Math.round(Number(match[4]) * FULL) };
}

export function composeColor(hex: string, alpha: number): string {
  if (alpha >= FULL) return hex.toUpperCase();
  const channels = [1, 3, 5].map((start) =>
    Number.parseInt(hex.slice(start, start + CHANNEL), BASE),
  );
  return `rgba(${channels.join(', ')}, ${String(Math.max(0, alpha) / FULL)})`;
}
