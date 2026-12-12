import type { NorthstarTheme } from "./themes";

export interface RgbColor {
  r: number;
  g: number;
  b: number;
}

export interface NorthstarSemanticTokens {
  pageBg: string;
  surfaceBg: string;
  headerBg: string;
  railBg: string;
  primaryText: string;
  secondaryText: string;
  mutedText: string;
  headingText: string;
  accentText: string;
  accentFill: string;
  accentFillText: string;
  linkText: string;
  border: string;
  separator: string;
  headerPrimaryText: string;
  headerSecondaryText: string;
  headerMutedText: string;
  headerHeadingText: string;
  railPrimaryText: string;
  railSecondaryText: string;
  railMutedText: string;
  railHeadingText: string;
  railBorder: string;
  railChipBg: string;
}

function clampByte(n: number): number {
  return Math.max(0, Math.min(255, Math.round(n)));
}

/**
 * Parses #RGB, #RRGGBB, rgb(r,g,b), or rgba(r,g,b,a) into an RGB tuple.
 * Alpha values are composited over `backdrop` (defaults to white).
 */
export function parseColor(
  input: string,
  backdrop: RgbColor = { r: 255, g: 255, b: 255 }
): RgbColor | null {
  const s = input.trim().toLowerCase();
  if (s.startsWith("#")) {
    const hex = s.slice(1);
    if (/^[0-9a-f]{3}$/.test(hex)) {
      return {
        r: parseInt(hex[0] + hex[0], 16),
        g: parseInt(hex[1] + hex[1], 16),
        b: parseInt(hex[2] + hex[2], 16),
      };
    }
    if (/^[0-9a-f]{6}$/.test(hex)) {
      return {
        r: parseInt(hex.slice(0, 2), 16),
        g: parseInt(hex.slice(2, 4), 16),
        b: parseInt(hex.slice(4, 6), 16),
      };
    }
    return null;
  }

  const rgbMatch = s.match(
    /^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})(?:\s*,\s*([0-9.]+))?\s*\)$/
  );
  if (rgbMatch) {
    const r = clampByte(Number(rgbMatch[1]));
    const g = clampByte(Number(rgbMatch[2]));
    const b = clampByte(Number(rgbMatch[3]));
    const a = rgbMatch[4] !== undefined ? Math.max(0, Math.min(1, Number(rgbMatch[4]))) : 1;
    return {
      r: clampByte(r * a + backdrop.r * (1 - a)),
      g: clampByte(g * a + backdrop.g * (1 - a)),
      b: clampByte(b * a + backdrop.b * (1 - a)),
    };
  }
  return null;
}

export function rgbToHex({ r, g, b }: RgbColor): string {
  return (
    "#" +
    [r, g, b]
      .map((v) => clampByte(v).toString(16).padStart(2, "0"))
      .join("")
  );
}

function srgbChannelToLinear(channel: number): number {
  const c = channel / 255;
  return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

/**
 * WCAG 2.1 relative luminance (0 = pure black, 1 = pure white).
 */
export function relativeLuminance(rgb: RgbColor): number {
  const r = srgbChannelToLinear(rgb.r);
  const g = srgbChannelToLinear(rgb.g);
  const b = srgbChannelToLinear(rgb.b);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/**
 * WCAG 2.1 contrast ratio between two HEX or RGB color strings (1..21).
 */
export function contrastRatio(foreground: string, background: string): number {
  const fg = parseColor(foreground);
  const bg = parseColor(background);
  if (!fg || !bg) return 1;
  const l1 = relativeLuminance(fg);
  const l2 = relativeLuminance(bg);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

function mixRgb(a: RgbColor, b: RgbColor, t: number): RgbColor {
  return {
    r: clampByte(a.r + (b.r - a.r) * t),
    g: clampByte(a.g + (b.g - a.g) * t),
    b: clampByte(a.b + (b.b - a.b) * t),
  };
}

/**
 * Preserves `preferredFg` if it already meets `minRatio` against `background`.
 * Otherwise progressively darkens (on light backgrounds) or lightens (on dark
 * backgrounds) within the same color family until `minRatio` is satisfied.
 */
export function ensureContrast(
  preferredFg: string,
  background: string,
  minRatio = 4.5
): string {
  const bg = parseColor(background) ?? { r: 255, g: 255, b: 255 };
  const fg = parseColor(preferredFg, bg) ?? { r: 15, g: 23, b: 42 };
  const bgHex = rgbToHex(bg);

  if (contrastRatio(rgbToHex(fg), bgHex) >= minRatio) {
    return rgbToHex(fg);
  }

  const bgLum = relativeLuminance(bg);
  // Choose whether darkening toward deep ink or lightening toward pure white gives higher headroom
  const target: RgbColor =
    bgLum >= 0.179 ? { r: 15, g: 23, b: 42 } : { r: 255, g: 255, b: 255 };

  for (let step = 1; step <= 20; step += 1) {
    const candidate = rgbToHex(mixRgb(fg, target, step / 20));
    if (contrastRatio(candidate, bgHex) >= minRatio) {
      return candidate;
    }
  }

  return contrastRatio("#0f172a", bgHex) >= contrastRatio("#ffffff", bgHex)
    ? "#0f172a"
    : "#ffffff";
}

export function resolveThemeTokens(theme: NorthstarTheme): NorthstarSemanticTokens {
  const pageBg = theme.paper;
  const surfaceBg = theme.soft;
  const headerBg = theme.headerBg || pageBg;
  const railBg =
    theme.layout === "sidebar-masthead" ? theme.headerBg || theme.soft : surfaceBg;

  const isDarkHeader =
    relativeLuminance(parseColor(headerBg) ?? { r: 255, g: 255, b: 255 }) < 0.35;
  const isDarkRail =
    relativeLuminance(parseColor(railBg) ?? { r: 255, g: 255, b: 255 }) < 0.35;

  const primaryText = ensureContrast(theme.ink, pageBg, 4.5);
  const secondaryText = ensureContrast("#334155", pageBg, 4.5);
  const mutedText = ensureContrast(theme.muted, pageBg, 4.5);
  const accentText = ensureContrast(theme.accent, pageBg, 4.5);
  const headingText = ensureContrast(theme.accent, pageBg, 4.5);
  const linkText = ensureContrast(theme.accent, pageBg, 4.5);

  let accentFill = theme.accent;
  let accentFillText = ensureContrast("#ffffff", accentFill, 4.5);
  if (contrastRatio(accentFillText, accentFill) < 4.5) {
    // Mid-tone accent where neither pure white nor deep ink hits 4.5:1;
    // slightly darken the fill within the same color family so white text passes AA.
    accentFill = ensureContrast(theme.accent, "#ffffff", 4.5);
    accentFillText = ensureContrast("#ffffff", accentFill, 4.5);
  }

  const headerPrimaryText = ensureContrast(
    isDarkHeader ? "#ffffff" : theme.ink,
    headerBg,
    4.5
  );
  const headerSecondaryText = ensureContrast(
    isDarkHeader ? "#e2e8f0" : theme.accent,
    headerBg,
    4.5
  );
  const headerMutedText = ensureContrast(
    isDarkHeader ? "#cbd5e1" : theme.muted,
    headerBg,
    4.5
  );
  const headerHeadingText = ensureContrast(
    isDarkHeader ? "#f1f5f9" : theme.accent,
    headerBg,
    4.5
  );

  const railPrimaryText = ensureContrast(
    isDarkRail ? "#ffffff" : theme.ink,
    railBg,
    4.5
  );
  const railSecondaryText = ensureContrast(
    isDarkRail ? "#e2e8f0" : "#334155",
    railBg,
    4.5
  );
  const railMutedText = ensureContrast(
    isDarkRail ? "#cbd5e1" : theme.muted,
    railBg,
    4.5
  );
  const railHeadingText = ensureContrast(
    isDarkRail ? "#e2d6f5" : theme.accent,
    railBg,
    4.5
  );

  return {
    pageBg,
    surfaceBg,
    headerBg,
    railBg,
    primaryText,
    secondaryText,
    mutedText,
    headingText,
    accentText,
    accentFill,
    accentFillText,
    linkText,
    border: theme.line,
    separator: theme.line,
    headerPrimaryText,
    headerSecondaryText,
    headerMutedText,
    headerHeadingText,
    railPrimaryText,
    railSecondaryText,
    railMutedText,
    railHeadingText,
    railBorder: isDarkRail ? "rgba(255,255,255,0.28)" : theme.line,
    railChipBg: isDarkRail ? "rgba(255,255,255,0.14)" : "#ffffff",
  };
}
