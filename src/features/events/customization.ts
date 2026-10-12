/**
 * Pure functions for event customization, color contrast calculation (WCAG AA),
 * and CSS token generation.
 */

export const HEX_COLOR_REGEX = /^#[0-9A-Fa-f]{6}$/;

export const PRESET_ACCENT_COLORS = [
  { name: "Indigo", hex: "#4F46E5" },
  { name: "Violet", hex: "#7C3AED" },
  { name: "Emerald", hex: "#059669" },
  { name: "Rose", hex: "#E11D48" },
  { name: "Amber", hex: "#D97706" },
  { name: "Sky", hex: "#0284C7" },
] as const;

export const DEFAULT_ACCENT_COLOR = "#4F46E5";

/**
 * Validates that a string is strictly a 6-digit hex color format (#RRGGBB).
 * Prevents CSS injection and malformed color values.
 */
export function isValidHexColor(color: string | null | undefined): boolean {
  if (!color || typeof color !== "string") return false;
  return HEX_COLOR_REGEX.test(color.trim());
}

/**
 * Computes the relative luminance of a color per WCAG 2.1 specs.
 * https://www.w3.org/WAI/GL/wiki/Relative_luminance
 *
 * @param hex Color string in #RRGGBB format
 * @returns Relative luminance between 0.0 (pure black) and 1.0 (pure white)
 */
export function getRelativeLuminance(hex: string): number {
  if (!isValidHexColor(hex)) {
    throw new Error(`Invalid hex color: "${hex}". Expected #RRGGBB format.`);
  }

  const cleanHex = hex.trim();
  const r = parseInt(cleanHex.slice(1, 3), 16) / 255;
  const g = parseInt(cleanHex.slice(3, 5), 16) / 255;
  const b = parseInt(cleanHex.slice(5, 7), 16) / 255;

  const toLinear = (c: number): number => {
    return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  };

  const rLin = toLinear(r);
  const gLin = toLinear(g);
  const bLin = toLinear(b);

  return 0.2126 * rLin + 0.7152 * gLin + 0.0722 * bLin;
}

/**
 * Computes contrast ratio between two hex colors per WCAG 2.1.
 * Ratio formula: (L1 + 0.05) / (L2 + 0.05)
 *
 * @returns Contrast ratio from 1.0 to 21.0, rounded to 2 decimal places.
 */
export function calculateContrastRatio(hex1: string, hex2: string): number {
  const lum1 = getRelativeLuminance(hex1);
  const lum2 = getRelativeLuminance(hex2);

  const lighter = Math.max(lum1, lum2);
  const darker = Math.min(lum1, lum2);

  const ratio = (lighter + 0.05) / (darker + 0.05);
  return Math.round(ratio * 100) / 100;
}

export interface ContrastEvaluation {
  contrastRatio: number;
  isAccessibleWhite: boolean;
  recommendedTextColor: "#ffffff" | "#0f172a";
  warningMessage?: string;
}

/**
 * Evaluates the accessibility of white text against a chosen accent color.
 * If contrast ratio is under 4.5:1 (WCAG AA requirement for normal text),
 * automatically recommends dark text (#0f172a) and provides a warning.
 */
export function evaluateAccentContrast(
  accentHex: string | null | undefined
): ContrastEvaluation {
  const effectiveAccent = isValidHexColor(accentHex)
    ? accentHex!.trim()
    : DEFAULT_ACCENT_COLOR;

  const ratioWithWhite = calculateContrastRatio("#FFFFFF", effectiveAccent);
  const isAccessibleWhite = ratioWithWhite >= 4.5;

  if (isAccessibleWhite) {
    return {
      contrastRatio: ratioWithWhite,
      isAccessibleWhite: true,
      recommendedTextColor: "#ffffff",
    };
  }

  return {
    contrastRatio: ratioWithWhite,
    isAccessibleWhite: false,
    recommendedTextColor: "#0f172a",
    warningMessage: `Contrast ratio with white text is ${ratioWithWhite}:1 (below WCAG AA minimum of 4.5:1). Dark text will automatically be used for high legibility.`,
  };
}

/**
 * Generates inline CSS custom properties for public event pages, order pages,
 * and ticket pages without any CSS/HTML injection vulnerability.
 */
export function getEventThemeCssVariables(
  accentColor?: string | null
): Record<string, string> {
  const validAccent = isValidHexColor(accentColor)
    ? accentColor!.trim()
    : DEFAULT_ACCENT_COLOR;

  const evaluation = evaluateAccentContrast(validAccent);

  return {
    "--event-accent": validAccent,
    "--event-accent-foreground": evaluation.recommendedTextColor,
  };
}
