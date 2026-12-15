/**
 * Orbitly design tokens — the single source of truth for colours, spacing, radii and typography.
 * Components must use these tokens instead of hard-coded values.
 *
 * Contrast (WCAG 2.x, checked with the relative-luminance formula): every text and semantic colour
 * (text, textSecondary, textMuted, primary, accent, success, warning, danger) is ≥ 4.5:1 against
 * background, surface and surfaceElevated in both palettes; onPrimary on primary is ≥ 4.5:1.
 * `border` is decorative only (< 3:1) — controls whose border is their only boundary need a
 * stronger colour (see CLAUDE.md §3.13).
 */

import '@/global.css';

import { Platform } from 'react-native';

export type ColorSchemeName = 'dark' | 'light';

/** Dark is Orbitly's default and currently only active scheme (decision D8). */
export const DefaultColorScheme: ColorSchemeName = 'dark';

type Palette = {
  /** Screen background (deep space). Matches the splash/adaptive-icon colour in app.json. */
  background: string;
  /** Cards, inputs, tab bar. */
  surface: string;
  /** Raised surfaces: modals, pressed/selected states, surfaces on top of cards. */
  surfaceElevated: string;
  /** Decorative dividers and card outlines. */
  border: string;
  text: string;
  textSecondary: string;
  /** Captions, timestamps, placeholders. */
  textMuted: string;
  /** Nebula violet: primary actions, active states, links. */
  primary: string;
  /** Text/icons drawn on top of `primary`. */
  onPrimary: string;
  /** Cyan highlight: badges, secondary emphasis. */
  accent: string;
  success: string;
  /** Warnings, including the offline banner. */
  warning: string;
  danger: string;
  /** Scrim over imagery and behind modals. */
  overlay: string;
};

export const Colors = {
  dark: {
    background: '#0B0D17',
    surface: '#151A2D',
    surfaceElevated: '#1F2640',
    border: '#2E3654',
    text: '#F4F6FF',
    textSecondary: '#B6BED8',
    textMuted: '#8F97B5',
    primary: '#8C7CFF',
    onPrimary: '#0B0D17',
    accent: '#3DD6F5',
    success: '#34D399',
    warning: '#FBBF24',
    danger: '#F87171',
    overlay: 'rgba(11, 13, 23, 0.72)',
  },
  light: {
    background: '#F5F6FB',
    surface: '#FFFFFF',
    surfaceElevated: '#ECEFF7',
    border: '#D3D8E8',
    text: '#0B0D17',
    textSecondary: '#3B4360',
    textMuted: '#5B6380',
    primary: '#5A45DB',
    onPrimary: '#FFFFFF',
    accent: '#0B6F8A',
    success: '#04775A',
    warning: '#9A5B04',
    danger: '#B42323',
    overlay: 'rgba(11, 13, 23, 0.5)',
  },
} as const satisfies Record<ColorSchemeName, Palette>;

export type ThemeColors = Palette;
export type ThemeColor = keyof Palette;

/** 4-pt based spacing scale. */
export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

/** Corner radii. `full` makes pills (any width) and circles (square elements). */
export const Radius = {
  sm: 8,
  md: 12,
  lg: 20,
  full: 9999,
} as const;

/** Type scale using the platform system font. */
export const Typography = {
  display: { fontSize: 34, lineHeight: 41, fontWeight: 700 },
  title: { fontSize: 28, lineHeight: 34, fontWeight: 700 },
  heading: { fontSize: 20, lineHeight: 26, fontWeight: 600 },
  body: { fontSize: 16, lineHeight: 24, fontWeight: 400 },
  caption: { fontSize: 13, lineHeight: 18, fontWeight: 400 },
  label: { fontSize: 14, lineHeight: 20, fontWeight: 600 },
} as const;

export type TypographyVariant = keyof typeof Typography;

/** System font families (web values come from src/global.css). */
export const Fonts = Platform.select({
  ios: {
    sans: 'system-ui',
    serif: 'ui-serif',
    rounded: 'ui-rounded',
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: 'var(--font-display)',
    serif: 'var(--font-serif)',
    rounded: 'var(--font-rounded)',
    mono: 'var(--font-mono)',
  },
});

/** Minimum touch target size (dp / pt) for every interactive element. */
export const TouchTarget = 48;

/** Shared opacity values for interactive states. Disabled controls are exempt from WCAG contrast. */
export const Opacity = {
  pressed: 0.85,
  disabled: 0.4,
} as const;

/**
 * Motion (T42): short, subtle feedback animations. Every animation ends at scale 1, so an
 * interrupted or skipped animation (reduced motion) always leaves the control at its normal size.
 */
export const Motion = {
  /** Card scale while a finger is down. */
  pressScale: 0.97,
  pressInMs: 90,
  pressOutMs: 140,
  /** Favourite heart: grows when added, dips when removed, then settles back to 1. */
  favouriteAddScale: 1.25,
  favouriteRemoveScale: 0.85,
  favouriteOutMs: 110,
  favouriteBackMs: 170,
} as const;

/** Border widths for outlined controls. `focused` gives a visibly thicker focus/error outline. */
export const BorderWidth = {
  default: 1,
  focused: 2,
} as const;

/** Maximum width of main content on large screens (tablets, web). */
export const MaxContentWidth = 800;
