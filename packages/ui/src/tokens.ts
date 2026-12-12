/**
 * Design tokens shared by the web app (Tailwind) and the native app (RN
 * styles). Colors are urgency-first: map markers and case cards are read by
 * colour before they are read by text.
 */
export const colors = {
  urgency: {
    critical: "#D7263D",
    high: "#F46036",
    medium: "#E0A800",
    low: "#2E86AB",
  },
  status: {
    reported: "#D7263D",
    dispatching: "#F46036",
    on_site_care: "#E0A800",
    in_transit: "#D98324",
    admitted: "#2E86AB",
    resolved: "#2A9D5C",
    unable_to_locate: "#6B7280",
    duplicate_report: "#6B7280",
    foster_care: "#2E86AB",
    deceased: "#6B7280",
    closed_unresolved: "#6B7280",
    other: "#6B7280",
  },
  brand: {
    primary: "#1B4332",
    accent: "#D98324",
    subtle: "#F4F1EA",
  },
  surface: {
    base: "#FFFFFF",
    raised: "#FAFAF8",
    sunken: "#F2F0EB",
    border: "#E3DFD6",
  },
  text: {
    primary: "#1A1A18",
    secondary: "#5C5A54",
    inverse: "#FFFFFF",
  },
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
} as const;

export const radius = {
  sm: 6,
  md: 12,
  lg: 20,
  pill: 999,
} as const;

export const typography = {
  display: { size: 32, lineHeight: 38, weight: "700" },
  title: { size: 24, lineHeight: 30, weight: "700" },
  heading: { size: 18, lineHeight: 24, weight: "600" },
  body: { size: 16, lineHeight: 24, weight: "400" },
  caption: { size: 13, lineHeight: 18, weight: "400" },
} as const;

export type Urgency = keyof typeof colors.urgency;
export type CaseStatus = keyof typeof colors.status;

export function urgencyColor(urgency: Urgency): string {
  return colors.urgency[urgency];
}

export function statusColor(status: CaseStatus): string {
  return colors.status[status];
}
