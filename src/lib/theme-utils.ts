import type { ThemeItem } from "@/db/schema";
import type { PublicThemeSettings } from "@/db/defaults";

/**
 * Parses an ISO date/time string entered in Asia/Kolkata (IST, UTC+05:30)
 * e.g. "2026-11-01T00:00" or "2026-11-01"
 */
export function parseIstTimestamp(dateStr: string | null | undefined): number {
  if (!dateStr || !dateStr.trim()) return NaN;
  const trimmed = dateStr.trim();
  // If no timezone offset is specified, append +05:30 (India Standard Time)
  if (!trimmed.includes("Z") && !trimmed.includes("+") && !trimmed.match(/-\d{2}:\d{2}$/)) {
    const withTime = trimmed.includes("T") ? trimmed : `${trimmed}T00:00:00`;
    const fullIso = withTime.length === 16 ? `${withTime}:00+05:30` : `${withTime}+05:30`;
    return Date.parse(fullIso);
  }
  return Date.parse(trimmed);
}

/**
 * Checks whether a theme schedule is currently active according to Asia/Kolkata time
 */
export function isScheduleActive(
  settings: PublicThemeSettings,
  nowMs: number = Date.now()
): boolean {
  if (settings.manualOverride) return false;
  if (!settings.scheduledThemeId) return false;
  if (!settings.scheduleStartDate || !settings.scheduleEndDate) return false;

  const start = parseIstTimestamp(settings.scheduleStartDate);
  const end = parseIstTimestamp(settings.scheduleEndDate);

  if (Number.isNaN(start) || Number.isNaN(end)) return false;
  return nowMs >= start && nowMs <= end;
}

/**
 * Returns the effective theme ID taking into account schedule and manual override
 */
export function resolveEffectiveThemeId(
  settings: PublicThemeSettings,
  nowMs: number = Date.now()
): string {
  if (isScheduleActive(settings, nowMs)) {
    return settings.scheduledThemeId || settings.activeThemeId || "default";
  }
  return settings.activeThemeId || "default";
}

/**
 * Returns true if a hex color has high perceived luminance (light background),
 * so overlays and banners can switch to high-contrast dark foreground text.
 */
export function isLightHexColor(color: string | undefined | null): boolean {
  if (!color) return false;
  const hex = color.trim().replace(/^#/, "");
  const expanded =
    hex.length === 3
      ? hex
          .split("")
          .map((ch) => ch + ch)
          .join("")
      : hex.length === 6
        ? hex
        : null;
  if (!expanded || !/^[0-9a-fA-F]{6}$/.test(expanded)) return false;

  const r = parseInt(expanded.slice(0, 2), 16) / 255;
  const g = parseInt(expanded.slice(2, 4), 16) / 255;
  const b = parseInt(expanded.slice(4, 6), 16) / 255;
  const toLinear = (v: number) =>
    v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);

  const luminance =
    0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
  return luminance > 0.45;
}

/**
 * Generates clean CSS variables string to be injected in SSR <head> or preview container
 */
export function generateThemeCssVariables(theme: ThemeItem): string {
  const c = theme.colors;
  const btn = theme.buttonStyle;
  const isDefault = theme.id === "default";

  return `
    :root:not(.dark), [data-theme="${theme.id}"]:not(.dark) {
      --canva-forest: ${c.primary};
      --canva-forest-deep: ${c.primary};
      --canva-olive: ${c.secondary};
      --canva-olive-dark: ${c.secondary};
      --canva-sage: ${c.secondary};
      --canva-camel: ${c.accent};
      --canva-camel-hover: ${c.accentHover || c.accent};
      --canva-sand: ${c.surfaceElevated || "#F2ECE2"};
      --canva-cream: ${c.background};
      --canva-charcoal: ${c.text};

      --eden-primary: ${c.primary};
      --eden-secondary: ${c.secondary};
      --eden-accent: ${c.accent};
      --eden-accent-hover: ${c.accentHover || c.accent};
      --eden-bg: ${c.background};
      --eden-surface: ${c.surface};
      --eden-inset: ${c.surfaceElevated || "#F2ECE2"};
      --eden-input: ${c.surface};
      --eden-border: ${c.borderColor};
      --eden-line: ${c.borderColor};
      --eden-ink: ${c.text};
      --eden-ink-soft: ${c.text};
      --eden-muted: ${c.mutedText};
      --eden-btn: ${c.buttonBg || c.accent};
      --eden-btn-hover: ${c.buttonHoverBg || c.accentHover};
      --eden-btn-text: ${c.buttonText || "#ffffff"};
      --eden-btn-radius: ${btn?.buttonRadius || "4px"};
    }

    ${
      !isDefault
        ? `
    .dark[data-theme="${theme.id}"],
    .dark [data-theme="${theme.id}"] {
      ${
        theme.id === "christmas"
          ? `
      --eden-bg: #071324;
      --eden-surface: #0B192C;
      --eden-inset: #11223B;
      --eden-border: rgba(112, 163, 216, 0.28);
      --eden-line: rgba(112, 163, 216, 0.18);
      `
          : ""
      }
      --canva-camel: ${c.accent};
      --canva-camel-hover: ${c.accentHover || c.accent};
      --eden-accent: ${c.accent};
      --eden-accent-hover: ${c.accentHover || c.accent};
      --eden-btn: ${c.buttonBg || c.accent};
      --eden-btn-hover: ${c.buttonHoverBg || c.accentHover};
      --eden-btn-radius: ${btn?.buttonRadius || "4px"};
    }

    ${
      theme.id === "christmas"
        ? `
    :root:not(.dark) body, [data-theme="christmas"]:not(.dark) body {
      background: radial-gradient(circle at 18% 12%, rgba(112, 163, 216, 0.18) 0%, transparent 45%),
                  radial-gradient(circle at 82% 65%, rgba(30, 62, 98, 0.10) 0%, transparent 50%),
                  radial-gradient(circle at 50% 92%, rgba(197, 160, 89, 0.08) 0%, transparent 40%),
                  #F2F7FC !important;
    }

    .dark[data-theme="christmas"] body,
    .dark [data-theme="christmas"] body {
      background: radial-gradient(circle at 20% 12%, rgba(112, 163, 216, 0.18) 0%, transparent 45%),
                  radial-gradient(circle at 85% 65%, rgba(30, 62, 98, 0.32) 0%, transparent 55%),
                  radial-gradient(circle at 50% 95%, rgba(197, 160, 89, 0.08) 0%, transparent 45%),
                  #071324 !important;
    }

    @media (min-width: 768px) {
      :root:not(.dark) body,
      [data-theme="christmas"]:not(.dark) body,
      .dark[data-theme="christmas"] body,
      .dark [data-theme="christmas"] body {
        background-attachment: fixed !important;
      }
    }
    `
        : ""
    }

    .canva-btn-camel {
      background-color: var(--canva-camel) !important;
      color: var(--eden-btn-text) !important;
      border-radius: var(--eden-btn-radius, 4px) !important;
    }
    .canva-btn-camel:hover {
      background-color: var(--canva-camel-hover) !important;
    }
    .canva-btn-outline-camel {
      color: var(--canva-camel) !important;
      border-color: var(--canva-camel) !important;
      border-radius: var(--eden-btn-radius, 4px) !important;
    }
    .canva-btn-outline-camel:hover {
      background-color: var(--canva-camel) !important;
      color: var(--eden-btn-text) !important;
    }
    .canva-card-forest {
      background-color: var(--canva-forest) !important;
    }
    .canva-card-olive {
      background-color: var(--canva-olive) !important;
    }
    `
        : ""
    }
  `.trim();
}
