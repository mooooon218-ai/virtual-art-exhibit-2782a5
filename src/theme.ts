export interface Theme {
  background: string;
  primary: string;
  accent: string;
  text: string;
}

export const DEFAULT_THEME: Theme = {
  background: "#F7F5F0",
  primary: "#163D4A",
  accent: "#B86B4B",
  text: "#252B30",
};

export const THEME_KEYS = ["background", "primary", "accent", "text"] as const;

export function isHexColor(value: unknown): value is string {
  return typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value);
}

// Older settings have no theme. Missing or invalid colors use the new defaults.
export function normalizeTheme(value: unknown): Theme {
  const theme = { ...DEFAULT_THEME };
  if (!value || typeof value !== "object") return theme;
  for (const key of THEME_KEYS) {
    const color = (value as Record<string, unknown>)[key];
    if (isHexColor(color)) theme[key] = color.toUpperCase();
  }
  return theme;
}

export function mixColor(first: string, second: string, weight: number): string {
  const channels = [1, 3, 5].map((offset) => {
    const a = parseInt(first.slice(offset, offset + 2), 16);
    const b = parseInt(second.slice(offset, offset + 2), 16);
    return Math.round(a * (1 - weight) + b * weight).toString(16).padStart(2, "0");
  });
  return `#${channels.join("")}`;
}

function luminance(color: string): number {
  const channels = [1, 3, 5].map((offset) => {
    const channel = parseInt(color.slice(offset, offset + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
}

export function foregroundColor(background: string): string {
  return luminance(background) > 0.179 ? "#111111" : "#FFFFFF";
}

export function applyTheme(value: unknown): void {
  const theme = normalizeTheme(value);
  const pattern = `<svg xmlns="http://www.w3.org/2000/svg" width="72" height="72" viewBox="0 0 72 72"><g fill="none" stroke="${theme.accent}" stroke-width="1" opacity=".55"><path d="M36 6l9 21 21 9-21 9-9 21-9-21-21-9 21-9z"/><path d="M36 22l5 9 9 5-9 5-5 9-5-9-9-5 9-5z"/></g></svg>`;
  const variables = {
    "--pattern-image": `url("data:image/svg+xml,${encodeURIComponent(pattern)}")`,
    "--plaster": theme.background,
    "--plaster-2": mixColor(theme.background, theme.primary, 0.08),
    "--sand": mixColor(theme.background, theme.accent, 0.32),
    "--sand-deep": theme.accent,
    "--wood": theme.primary,
    "--wood-deep": mixColor(theme.primary, "#000000", 0.2),
    "--henna": theme.primary,
    "--henna-deep": mixColor(theme.primary, "#000000", 0.16),
    "--gold": theme.accent,
    "--teal": theme.primary,
    "--ink": theme.text,
    "--muted": mixColor(theme.text, theme.background, 0.25),
    "--line": mixColor(theme.background, theme.text, 0.22),
    "--card": mixColor(theme.background, "#FFFFFF", 0.65),
    "--on-primary": foregroundColor(theme.primary),
  };
  for (const [name, color] of Object.entries(variables)) {
    document.documentElement.style.setProperty(name, color);
  }
}
