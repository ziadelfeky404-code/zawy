import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

type Hsl = [number, number, number];

const css = readFileSync(resolve(process.cwd(), 'src/app/globals.css'), 'utf8');

function token(name: string, scope: 'light' | 'dark' = 'light'): Hsl {
  const rootBlock =
    scope === 'light'
      ? css.slice(css.indexOf(':root {'), css.indexOf('.dark {'))
      : css.slice(css.indexOf('.dark {'), css.indexOf('}', css.indexOf('.dark {')));
  const match = rootBlock.match(new RegExp(`--${name}:\\s*([\\d.]+)\\s+([\\d.]+)%\\s+([\\d.]+)%`));
  if (!match) throw new Error(`Missing HSL token --${name} in ${scope} scope`);
  return [Number(match[1]), Number(match[2]), Number(match[3])];
}

function toRgb([h, sPercent, lPercent]: Hsl): [number, number, number] {
  const s = sPercent / 100;
  const l = lPercent / 100;
  const k = (n: number) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const channel = (n: number) => {
    const value = l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
    return Math.round(value * 255);
  };
  return [channel(0), channel(8), channel(4)];
}

function relativeLuminance([r, g, b]: [number, number, number]): number {
  const [rl, gl, bl] = [r, g, b].map((value) => {
    const channel = value / 255;
    return channel <= 0.03928
      ? channel / 12.92
      : Math.pow((channel + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * rl + 0.7152 * gl + 0.0722 * bl;
}

function contrast(a: Hsl, b: Hsl): number {
  const [lighter, darker] = [
    relativeLuminance(toRgb(a)),
    relativeLuminance(toRgb(b)),
  ].sort((x, y) => y - x);
  return (lighter + 0.05) / (darker + 0.05);
}

describe('design token contrast', () => {
  it('keeps light-theme text and UI tokens at WCAG AA or above', () => {
    const background = token('background');
    expect(contrast(token('foreground'), background)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(token('primary'), background)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(token('muted-foreground'), background)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(token('destructive'), background)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(token('ring'), background)).toBeGreaterThanOrEqual(3);
    expect(contrast(token('secondary-foreground'), token('secondary'))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(token('primary-foreground'), token('primary'))).toBeGreaterThanOrEqual(4.5);
  });

  it('keeps dark-theme foreground and interactive tokens at AA or above', () => {
    const background = token('background', 'dark');
    expect(contrast(token('foreground', 'dark'), background)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(token('muted-foreground', 'dark'), background)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(token('primary', 'dark'), background)).toBeGreaterThanOrEqual(4.5);
    expect(
      contrast(token('secondary-foreground', 'dark'), token('secondary', 'dark')),
    ).toBeGreaterThanOrEqual(4.5);
  });

  it('disables motion for reduced-motion users', () => {
    expect(css).toMatch(/@media\s*\(prefers-reduced-motion:\s*reduce\)/);
    expect(css).toMatch(/animation-duration:\s*0\.01ms\s*!important/);
  });
});
