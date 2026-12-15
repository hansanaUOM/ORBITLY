import { Colors, type ColorSchemeName, type ThemeColor } from '@/constants/theme';

// WCAG 2.x contrast (relative luminance), so a palette change that drops readable text below the
// AA minimum fails here instead of only on a device. The documented guarantees are in theme.ts.

function luminance(hex: string): number {
  const channels = [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16) / 255);
  const [r, g, b] = channels.map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(foreground: string, background: string): number {
  const [light, dark] = [luminance(foreground), luminance(background)].sort((a, b) => b - a);
  return (light + 0.05) / (dark + 0.05);
}

const SCHEMES: ColorSchemeName[] = ['dark', 'light'];
const TEXT_COLOURS: ThemeColor[] = [
  'text',
  'textSecondary',
  'textMuted',
  'primary',
  'accent',
  'success',
  'warning',
  'danger',
];
const SURFACES: ThemeColor[] = ['background', 'surface', 'surfaceElevated'];
const AA_TEXT = 4.5;

describe('theme contrast (WCAG AA)', () => {
  it('computes the reference ratios correctly', () => {
    expect(contrast('#000000', '#FFFFFF')).toBeCloseTo(21, 5);
    expect(contrast('#777777', '#FFFFFF')).toBeCloseTo(4.48, 2);
    expect(contrast('#FFFFFF', '#FFFFFF')).toBe(1);
  });

  describe.each(SCHEMES)('%s palette', (scheme) => {
    const palette = Colors[scheme];

    it.each(TEXT_COLOURS.flatMap((text) => SURFACES.map((surface) => [text, surface] as const)))(
      '%s text on %s is at least 4.5:1',
      (text, surface) => {
        expect(contrast(palette[text], palette[surface])).toBeGreaterThanOrEqual(AA_TEXT);
      }
    );

    it('onPrimary text on a primary button is at least 4.5:1', () => {
      expect(contrast(palette.onPrimary, palette.primary)).toBeGreaterThanOrEqual(AA_TEXT);
    });
  });
});
