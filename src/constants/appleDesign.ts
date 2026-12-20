import { Platform, type TextStyle, type ViewStyle } from 'react-native';

/**
 * Apple Design System — Liquid Glass Era
 * Semantic color palette matching iOS & macOS visual language.
 */
export const APPLE_COLORS = {
  // Environment Accent
  primary: '#248A3D',
  primaryTint: 'rgba(52, 199, 89, 0.14)',

  // Semantic Status
  critical: '#FF3B30',
  criticalTint: 'rgba(255, 59, 48, 0.12)',
  warning: '#FF9500',
  warningTint: 'rgba(255, 149, 0, 0.14)',
  success: '#34C759',
  successTint: 'rgba(52, 199, 89, 0.14)',

  // Typography
  textPrimary: '#1D1D1F',
  textSecondary: '#6E6E73',
  textTertiary: '#AEAEB2',

  // Surfaces
  canvas: '#F5F5F7',
  surface: '#FFFFFF',
  surfaceMuted: '#F2F2F7',

  // Borders & Separators
  separator: 'rgba(60, 60, 67, 0.12)',
  borderSubtle: 'rgba(0, 0, 0, 0.06)',

  // iOS Search Bar & Segmented Track
  searchBackground: 'rgba(118, 118, 128, 0.12)',
  searchText: '#1D1D1F',
  searchPlaceholder: 'rgba(60, 60, 67, 0.6)',

  // Liquid Glass (Web only)
  glassBase: 'rgba(255, 255, 255, 0.58)',
  glassSheet: 'rgba(255, 255, 255, 0.74)',
  glassChip: 'rgba(255, 255, 255, 0.64)',
  glassRim: 'rgba(255, 255, 255, 0.68)',
  glassActivePill: '#FFFFFF',
} as const;

export const APPLE_RADIUS = {
  card: 22,
  sheet: 26,
  control: 12,
  button: 14,
  pill: 999,
} as const;

/**
 * System font stack for optical sizing & platform consistency.
 */
export const SYSTEM_FONT_STACK = Platform.select({
  web: '-apple-system, BlinkMacSystemFont, system-ui, sans-serif',
  default: 'System',
}) as string;

/**
 * Optical typography tokens — size-specific tracking & leading.
 * Large text uses negative tracking & tight leading; small text loosens slightly.
 */
export const APPLE_TYPOGRAPHY: Record<
  'largeTitle' | 'title' | 'kpi' | 'sectionHeader' | 'body' | 'bodyMedium' | 'caption' | 'micro',
  TextStyle
> = {
  largeTitle: {
    fontFamily: Platform.OS === 'web' ? SYSTEM_FONT_STACK : undefined,
    fontSize: 32,
    lineHeight: 36,
    fontWeight: '700',
    letterSpacing: -0.64,
    color: APPLE_COLORS.textPrimary,
  },
  title: {
    fontFamily: Platform.OS === 'web' ? SYSTEM_FONT_STACK : undefined,
    fontSize: 22,
    lineHeight: 26,
    fontWeight: '700',
    letterSpacing: -0.44,
    color: APPLE_COLORS.textPrimary,
  },
  kpi: {
    fontFamily: Platform.OS === 'web' ? SYSTEM_FONT_STACK : undefined,
    fontSize: 34,
    lineHeight: 38,
    fontWeight: '700',
    letterSpacing: -0.7,
    fontVariant: ['tabular-nums'],
    color: APPLE_COLORS.textPrimary,
  },
  sectionHeader: {
    fontFamily: Platform.OS === 'web' ? SYSTEM_FONT_STACK : undefined,
    fontSize: 17,
    lineHeight: 22,
    fontWeight: '600',
    letterSpacing: -0.3,
    color: APPLE_COLORS.textPrimary,
  },
  body: {
    fontFamily: Platform.OS === 'web' ? SYSTEM_FONT_STACK : undefined,
    fontSize: 15,
    lineHeight: 22,
    fontWeight: '400',
    letterSpacing: 0,
    color: APPLE_COLORS.textPrimary,
  },
  bodyMedium: {
    fontFamily: Platform.OS === 'web' ? SYSTEM_FONT_STACK : undefined,
    fontSize: 15,
    lineHeight: 22,
    fontWeight: '500',
    letterSpacing: 0,
    color: APPLE_COLORS.textPrimary,
  },
  caption: {
    fontFamily: Platform.OS === 'web' ? SYSTEM_FONT_STACK : undefined,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '400',
    letterSpacing: 0.1,
    color: APPLE_COLORS.textSecondary,
  },
  micro: {
    fontFamily: Platform.OS === 'web' ? SYSTEM_FONT_STACK : undefined,
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '500',
    letterSpacing: 0.15,
    color: APPLE_COLORS.textSecondary,
  },
};

/**
 * Clean card shadow for white surfaces on #F5F5F7 canvas.
 */
export const CARD_SHADOW: ViewStyle = Platform.select({
  web: {
    boxShadow: '0 2px 12px rgba(0, 0, 0, 0.04), 0 0 0 1px rgba(0, 0, 0, 0.04)',
  } as unknown as ViewStyle,
  default: {
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
}) as ViewStyle;

/**
 * Prominent shadow for floating UI: FABs, Liquid Glass chrome, bottom sheets.
 */
export const FLOATING_SHADOW: ViewStyle = Platform.select({
  web: {
    boxShadow: '0 12px 32px rgba(0, 0, 0, 0.10), 0 2px 8px rgba(0, 0, 0, 0.04)',
  } as unknown as ViewStyle,
  default: {
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.12,
    shadowRadius: 12,
    elevation: 8,
  },
}) as ViewStyle;

export type GlassVariant = 'chrome' | 'sheet' | 'chip';

/**
 * Apple Liquid Glass material with crystal transparency, specular rim, and inner lensing.
 * Bigger surfaces ('sheet') read thicker than smaller ones ('chip').
 */
export function getLiquidGlassStyle(variant: GlassVariant = 'chrome'): ViewStyle {
  if (Platform.OS === 'web') {
    const config = {
      chrome: {
        bg: APPLE_COLORS.glassBase,
        filter: 'blur(24px) saturate(190%) brightness(1.04)',
        shadow:
          '0 10px 30px rgba(0, 0, 0, 0.09), inset 0 1px 1px rgba(255, 255, 255, 0.92), inset 0 -1px 1px rgba(0, 0, 0, 0.04)',
      },
      sheet: {
        bg: APPLE_COLORS.glassSheet,
        filter: 'blur(28px) saturate(185%) brightness(1.04)',
        shadow:
          '0 16px 40px rgba(0, 0, 0, 0.13), inset 0 1px 1.5px rgba(255, 255, 255, 0.95), inset 0 -1px 1px rgba(0, 0, 0, 0.05)',
      },
      chip: {
        bg: APPLE_COLORS.glassChip,
        filter: 'blur(18px) saturate(180%) brightness(1.03)',
        shadow:
          '0 6px 18px rgba(0, 0, 0, 0.07), inset 0 1px 1px rgba(255, 255, 255, 0.9)',
      },
    }[variant];

    return {
      backgroundColor: config.bg,
      backdropFilter: config.filter,
      WebkitBackdropFilter: config.filter,
      borderWidth: 1,
      borderColor: APPLE_COLORS.glassRim,
      boxShadow: config.shadow,
    } as unknown as ViewStyle;
  }

  return {
    backgroundColor: variant === 'sheet' ? 'rgba(255, 255, 255, 0.96)' : 'rgba(255, 255, 255, 0.92)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.6)',
    ...FLOATING_SHADOW,
  };
}

/**
 * Recessed track style for Apple Segmented Controls.
 */
export function getSegmentedTrackStyle(): ViewStyle {
  return {
    backgroundColor: APPLE_COLORS.searchBackground,
    borderRadius: APPLE_RADIUS.control,
    padding: 3,
    flexDirection: 'row',
    alignItems: 'center',
  };
}

/**
 * Active pill background inside Liquid Glass tracks (tabs, segmented controls).
 */
export function getActivePillStyle(): ViewStyle {
  if (Platform.OS === 'web') {
    return {
      backgroundImage:
        'linear-gradient(180deg, rgba(255,255,255,0.98) 0%, rgba(255,255,255,0.82) 100%)',
      boxShadow:
        '0 2px 8px rgba(0, 0, 0, 0.08), inset 0 0.5px 0.5px rgba(255, 255, 255, 1)',
    } as unknown as ViewStyle;
  }

  return {
    backgroundColor: APPLE_COLORS.glassActivePill,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  };
}

/**
 * Instant press feedback on pointer-down (scale + subtle opacity).
 */
export function getPressFeedbackStyle(
  pressed: boolean,
  scale = 0.97
): ViewStyle {
  const webTransition =
    Platform.OS === 'web'
      ? ({
          cursor: 'pointer',
          transitionProperty: 'transform, opacity',
          transitionDuration: '100ms',
          transitionTimingFunction: 'cubic-bezier(0.2, 0, 0, 1)',
        } as unknown as ViewStyle)
      : {};

  if (!pressed) {
    return webTransition;
  }

  return {
    ...webTransition,
    opacity: 0.92,
    transform: [{ scale }],
  };
}

/**
 * Critically damped spring (zeta ≈ 1.0, response ≈ 0.35s, no overshoot).
 * Default for UI state changes, panels, segmented pills.
 */
export const SPRING_CONFIG = {
  damping: 36,
  mass: 1,
  stiffness: 320,
  overshootClamping: true,
  restDisplacementThreshold: 0.01,
  restSpeedThreshold: 0.01,
} as const;

/**
 * Slightly under-damped spring (zeta ≈ 0.8, response ≈ 0.35s).
 * Reserve strictly for momentum-driven interactions (drag release / flick).
 */
export const SPRING_MOMENTUM_CONFIG = {
  damping: 28,
  mass: 1,
  stiffness: 320,
  overshootClamping: false,
  restDisplacementThreshold: 0.01,
  restSpeedThreshold: 0.01,
} as const;