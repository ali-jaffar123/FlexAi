/** One place for every colour/size so the whole app looks consistent. */
export const colors = {
  bg: '#0B1020',
  surface: '#131A2E',
  surface2: '#1B2440',
  border: '#263052',
  text: '#F1F5F9',
  muted: '#94A3B8',
  faint: '#64748B',
  primary: '#38BDF8',
  blue: '#2563EB',
  violet: '#7C3AED',
  green: '#22C55E',
  amber: '#FBBF24',
  orange: '#FB923C',
  red: '#EF4444',
  pink: '#F472B6',
};

export const radius = { sm: 10, md: 16, lg: 22, pill: 999 };

export const shadow = {
  shadowColor: '#000',
  shadowOpacity: 0.35,
  shadowRadius: 14,
  shadowOffset: { width: 0, height: 8 },
  elevation: 8,
} as const;

export const font = {
  h1: { fontSize: 28, fontWeight: '800', color: colors.text, letterSpacing: -0.5 },
  h2: { fontSize: 20, fontWeight: '800', color: colors.text },
  label: { fontSize: 11, fontWeight: '800', color: colors.muted, letterSpacing: 1.2 },
  body: { fontSize: 14, color: colors.text },
  muted: { fontSize: 13, color: colors.muted },
} as const;
