import { MD3LightTheme, MD3Theme, configureFonts } from 'react-native-paper';
import { Platform, ViewStyle } from 'react-native';

/**
 * Font Rounded Aesthetic — Nunito (400–900)
 * Pada Web menggunakan family 'Nunito' dari Google Fonts agar fontWeight 400–900 otomatis tajam.
 * Pada Android/iOS menggunakan font hasil bundling @expo-google-fonts/nunito.
 */
export const FontFamily = {
  regular: Platform.OS === 'web' ? 'Nunito, system-ui, sans-serif' : 'Nunito_400Regular',
  medium: Platform.OS === 'web' ? 'Nunito, system-ui, sans-serif' : 'Nunito_500Medium',
  semiBold: Platform.OS === 'web' ? 'Nunito, system-ui, sans-serif' : 'Nunito_600SemiBold',
  bold: Platform.OS === 'web' ? 'Nunito, system-ui, sans-serif' : 'Nunito_700Bold',
  extraBold: Platform.OS === 'web' ? 'Nunito, system-ui, sans-serif' : 'Nunito_800ExtraBold',
  black: Platform.OS === 'web' ? 'Nunito, system-ui, sans-serif' : 'Nunito_900Black',
};

const fontConfig = {
  displayLarge: { fontFamily: FontFamily.black, fontWeight: '900' as const },
  displayMedium: { fontFamily: FontFamily.extraBold, fontWeight: '800' as const },
  displaySmall: { fontFamily: FontFamily.extraBold, fontWeight: '800' as const },
  headlineLarge: { fontFamily: FontFamily.extraBold, fontWeight: '800' as const },
  headlineMedium: { fontFamily: FontFamily.bold, fontWeight: '700' as const },
  headlineSmall: { fontFamily: FontFamily.bold, fontWeight: '700' as const },
  titleLarge: { fontFamily: FontFamily.extraBold, fontWeight: '800' as const },
  titleMedium: { fontFamily: FontFamily.bold, fontWeight: '700' as const },
  titleSmall: { fontFamily: FontFamily.semiBold, fontWeight: '600' as const },
  bodyLarge: { fontFamily: FontFamily.regular, fontWeight: '400' as const },
  bodyMedium: { fontFamily: FontFamily.regular, fontWeight: '400' as const },
  bodySmall: { fontFamily: FontFamily.medium, fontWeight: '500' as const },
  labelLarge: { fontFamily: FontFamily.bold, fontWeight: '700' as const },
  labelMedium: { fontFamily: FontFamily.semiBold, fontWeight: '600' as const },
  labelSmall: { fontFamily: FontFamily.semiBold, fontWeight: '600' as const },
};

/**
 * MyHRIS — Warm Espresso Brown & Cream Material 3 Palette
 * Rounded, organic, modern, dan tetap kontras tinggi untuk keterbacaan kerja.
 */
export const Palette = {
  // Primary dark & accent keys (kept compatible across screens)
  navy: '#2C1A12',         // Deep Espresso (sidebar, hero cards, THP box)
  navyLight: '#432B1F',    // Roasted Cocoa (secondary dark pills)
  indigo: '#6F442C',       // Warm Chestnut Brown (primary action color)
  primary: '#B06A3E',      // Toasted Caramel / Terracotta (warm highlight)
  primaryLight: '#F4E6D8', // Soft Latte Foam (active chip/banner bg)

  // Semantic accents harmonized with brown & cream
  emerald: '#3D7A5A',      // Botanical Sage Green (success / approved)
  emeraldLight: '#E3F1E8', // Soft Sage Cream
  amber: '#C47B2B',        // Warm Honey Amber (warning / pending)
  amberLight: '#FBEED7',   // Soft Butter Cream
  rose: '#B5453C',         // Muted Clay Red (destructive / rejected)
  roseLight: '#F8E3E0',    // Soft Blush Cream

  // Warm Cream surfaces & inks
  bg: '#FAF3EB',           // Warm Cream canvas
  surface: '#FFFDF9',      // Ivory Cream elevated card
  surfaceAlt: '#F2E7DA',   // Soft Oatmeal inset well
  border: '#E5D5C3',       // Warm Sand hairline border
  text: '#2C1A12',         // Deep Espresso text
  textMuted: '#6F5647',    // Warm Taupe muted text
  textSubtle: '#9B8271',   // Soft Mocha subtle text
  white: '#FFFFFF',

  // Extra semantic helpers for warm dark hero readability
  onDarkMuted: '#E6D6C6',
  onDarkSubtle: '#C8B29F',
  heroAccent: '#F3C794',
  sageText: '#23533A',
  amberText: '#854D0E',
  roseText: '#882922',
  sandLine: '#D7C3AE',
};

/**
 * Soft warm Material 3 card elevation (cross-platform web/native).
 */
export const softCardShadow: ViewStyle = Platform.select({
  web: {
    boxShadow: '0 8px 24px rgba(44, 26, 18, 0.06), 0 1px 3px rgba(44, 26, 18, 0.04)',
  } as any,
  default: {
    shadowColor: '#2C1A12',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.07,
    shadowRadius: 14,
    elevation: 2,
  },
});

export const heroShadow: ViewStyle = Platform.select({
  web: {
    boxShadow: '0 14px 34px rgba(44, 26, 18, 0.18)',
  } as any,
  default: {
    shadowColor: '#2C1A12',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.18,
    shadowRadius: 20,
    elevation: 5,
  },
});

export const AppTheme: MD3Theme = {
  ...MD3LightTheme,
  roundness: 20,
  fonts: configureFonts({ config: fontConfig }),
  colors: {
    ...MD3LightTheme.colors,
    primary: Palette.indigo,
    onPrimary: Palette.white,
    primaryContainer: Palette.primaryLight,
    onPrimaryContainer: Palette.navy,
    secondary: Palette.primary,
    onSecondary: Palette.white,
    secondaryContainer: Palette.surfaceAlt,
    onSecondaryContainer: Palette.navy,
    tertiary: Palette.emerald,
    background: Palette.bg,
    surface: Palette.surface,
    surfaceVariant: Palette.surfaceAlt,
    onSurface: Palette.text,
    onSurfaceVariant: Palette.textMuted,
    outline: Palette.border,
    error: Palette.rose,
  },
};

export const formatRupiah = (val: number | string | undefined | null): string => {
  const num = Number(val || 0);
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(num);
};

export const formatShortDate = (dateStr?: string | null): string => {
  if (!dateStr) return '-';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return String(dateStr);
  return d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });
};

export const formatDistance = (meters: number | null): string => {
  if (meters === null || Number.isNaN(meters)) return '-';
  if (meters >= 1000) {
    return `${(meters / 1000).toFixed(1).replace('.', ',')} km`;
  }
  return `${Math.round(meters)} m`;
};

export const formatClockTime = (dateStr?: string | null): string => {
  if (!dateStr) return '--:--';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return String(dateStr);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
};

export const formatRoleLabel = (role?: string | null, jabatan?: string | null): string => {
  const r = (role || '').trim();
  const j = (jabatan || '').trim();
  if (!j || j.toLowerCase() === r.toLowerCase()) return r || '-';
  return `${j} • ${r}`;
};
