import FontAwesome5 from '@expo/vector-icons/FontAwesome5';
import { useRouter, type Href } from 'expo-router';
import { Fragment } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  APPLE_COLORS,
  CARD_SHADOW,
  SYSTEM_FONT_STACK,
  getLiquidGlassStyle,
  getPressFeedbackStyle,
} from '@/constants/appleDesign';

const CAPABILITIES = [
  {
    icon: 'map-marked-alt' as const,
    title: 'Pemetaan & Digitasi Plot',
    description:
      'Rekam lokasi titik atau poligon dengan akurasi GNSS tinggi langsung dari lapangan.',
  },
  {
    icon: 'chart-line' as const,
    title: 'Riwayat & Grafik Pertumbuhan',
    description:
      'Lacak perubahan tinggi tanaman dan tutupan kanopi dari waktu ke waktu.',
  },
  {
    icon: 'route' as const,
    title: 'Navigasi Lapangan Cepat',
    description:
      'Temukan dan arahkan ke lokasi plot dengan petunjuk arah real-time.',
  },
];

export default function LandingPage() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const isWide = width >= 768;

  const navHeight = Math.max(insets.top, 12) + 56;

  return (
    <View style={styles.root}>
      {/* Ambient Liquid Glass Background */}
      <View style={styles.ambientBackground} pointerEvents="none" />

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingTop: navHeight + (isWide ? 48 : 32),
            paddingBottom: Math.max(insets.bottom, 24) + 48,
          },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Hero Section */}
        <View style={styles.heroSection}>
          <View style={styles.brandBadge}>
            <FontAwesome5 name="seedling" size={34} color="#FFFFFF" />
          </View>

          <Text style={[styles.heroTitle, !isWide && styles.heroTitleMobile]}>
            ReclaimTrack
          </Text>
          <Text style={styles.heroSubtitle}>
            Sistem Monitoring Titik Rehabilitasi & Kesehatan Vegetasi untuk
            Petugas Lapangan
          </Text>

          <View style={[styles.ctaRow, !isWide && styles.ctaRowMobile]}>
            <Pressable
              style={({ pressed }) => [
                styles.ctaPrimary,
                !isWide && styles.ctaFlex,
                getPressFeedbackStyle(pressed, 0.98),
              ]}
              onPress={() => router.push('/login' as Href)}
            >
              <Text style={styles.ctaPrimaryText}>Masuk ke Dashboard</Text>
            </Pressable>

            <Pressable
              style={({ pressed }) => [
                styles.ctaSecondary,
                !isWide && styles.ctaFlex,
                getPressFeedbackStyle(pressed, 0.98),
              ]}
              onPress={() => router.push('/register' as Href)}
            >
              <Text style={styles.ctaSecondaryText}>Buat Akun</Text>
            </Pressable>
          </View>
        </View>

        {/* Capabilities Section */}
        <View
          style={[
            styles.capabilitiesCard,
            isWide ? styles.capabilitiesRow : styles.capabilitiesCol,
          ]}
        >
          {CAPABILITIES.map((cap, idx) => (
            <Fragment key={cap.title}>
              {idx > 0 && (
                <View
                  style={
                    isWide
                      ? styles.capabilitySeparatorVertical
                      : styles.capabilitySeparatorHorizontal
                  }
                />
              )}
              <View style={[styles.capabilityItem, isWide && styles.capabilityItemWide]}>
                <View style={styles.capabilityIconCircle}>
                  <FontAwesome5
                    name={cap.icon}
                    size={22}
                    color={APPLE_COLORS.primary}
                  />
                </View>
                <Text style={styles.capabilityTitle}>{cap.title}</Text>
                <Text style={styles.capabilityDescription}>
                  {cap.description}
                </Text>
              </View>
            </Fragment>
          ))}
        </View>
      </ScrollView>

      {/* Top Navigation Bar */}
      <View
        style={[
          styles.topNav,
          {
            paddingTop: Math.max(insets.top, 12),
            height: navHeight,
          },
        ]}
      >
        <View style={styles.topNavContent}>
          <View style={styles.brandNav}>
            <FontAwesome5
              name="seedling"
              size={18}
              color={APPLE_COLORS.primary}
            />
            <Text style={styles.brandNavText}>ReclaimTrack</Text>
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: APPLE_COLORS.canvas,
  },
  ambientBackground: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 600,
    ...Platform.select({
      web: {
        backgroundImage:
          'radial-gradient(ellipse 80% 50% at 50% 0%, rgba(52, 199, 89, 0.08), transparent 70%)',
      } as object,
      default: {
        backgroundColor: 'rgba(52, 199, 89, 0.03)',
      },
    }),
  },
  scrollContent: {
    paddingHorizontal: 24,
    alignItems: 'center',
  },
  topNav: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 100,
    ...getLiquidGlassStyle(),
    borderTopWidth: 0,
    borderLeftWidth: 0,
    borderRightWidth: 0,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  topNavContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    height: 56,
    width: '100%',
    maxWidth: 1120,
    alignSelf: 'center',
  },
  brandNav: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  brandNavText: {
    fontSize: 17,
    fontWeight: '600',
    color: APPLE_COLORS.textPrimary,
    letterSpacing: -0.3,
    ...Platform.select({
      web: { fontFamily: SYSTEM_FONT_STACK },
    }),
  },
  heroSection: {
    width: '100%',
    maxWidth: 640,
    alignItems: 'center',
    marginBottom: 48,
  },
  brandBadge: {
    width: 84,
    height: 84,
    borderRadius: 24,
    backgroundColor: APPLE_COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 24,
    ...Platform.select({
      web: {
        boxShadow: '0 8px 24px rgba(36, 138, 61, 0.28)',
      },
      default: {
        shadowColor: APPLE_COLORS.primary,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 12,
        elevation: 8,
      },
    }),
  },
  heroTitle: {
    fontSize: 44,
    lineHeight: 50,
    fontWeight: '700',
    color: APPLE_COLORS.textPrimary,
    letterSpacing: -0.9,
    marginBottom: 14,
    textAlign: 'center',
    ...Platform.select({
      web: { fontFamily: SYSTEM_FONT_STACK },
    }),
  },
  heroTitleMobile: {
    fontSize: 34,
    lineHeight: 40,
  },
  heroSubtitle: {
    fontSize: 17,
    fontWeight: '400',
    color: APPLE_COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 26,
    marginBottom: 32,
    maxWidth: 520,
    ...Platform.select({
      web: { fontFamily: SYSTEM_FONT_STACK },
    }),
  },
  ctaRow: {
    flexDirection: 'row',
    gap: 12,
    justifyContent: 'center',
  },
  ctaRowMobile: {
    width: '100%',
  },
  ctaFlex: {
    flex: 1,
    minWidth: 0,
    paddingHorizontal: 16,
  },
  ctaPrimary: {
    minWidth: 184,
    height: 52,
    borderRadius: 14,
    backgroundColor: APPLE_COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 26,
    ...CARD_SHADOW,
  },
  ctaPrimaryText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#FFFFFF',
    letterSpacing: 0.1,
    ...Platform.select({
      web: { fontFamily: SYSTEM_FONT_STACK },
    }),
  },
  ctaSecondary: {
    minWidth: 140,
    height: 52,
    borderRadius: 14,
    backgroundColor: APPLE_COLORS.surface,
    borderWidth: 1,
    borderColor: APPLE_COLORS.separator,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 26,
    ...CARD_SHADOW,
  },
  ctaSecondaryText: {
    fontSize: 15,
    fontWeight: '600',
    color: APPLE_COLORS.primary,
    letterSpacing: 0.1,
    ...Platform.select({
      web: { fontFamily: SYSTEM_FONT_STACK },
    }),
  },
  capabilitiesCard: {
    width: '100%',
    maxWidth: 1040,
    ...getLiquidGlassStyle(),
    borderRadius: 24,
    overflow: 'hidden',
  },
  capabilitiesRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    paddingVertical: 36,
    paddingHorizontal: 12,
  },
  capabilitiesCol: {
    flexDirection: 'column',
    paddingVertical: 12,
    paddingHorizontal: 24,
  },
  capabilityItem: {
    alignItems: 'center',
    paddingVertical: 20,
    paddingHorizontal: 8,
  },
  capabilityItemWide: {
    flex: 1,
    paddingVertical: 0,
    paddingHorizontal: 24,
  },
  capabilitySeparatorVertical: {
    width: StyleSheet.hairlineWidth,
    alignSelf: 'stretch',
    backgroundColor: APPLE_COLORS.separator,
  },
  capabilitySeparatorHorizontal: {
    width: '100%',
    height: StyleSheet.hairlineWidth,
    backgroundColor: APPLE_COLORS.separator,
  },
  capabilityIconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: APPLE_COLORS.primaryTint,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  capabilityTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: APPLE_COLORS.textPrimary,
    textAlign: 'center',
    letterSpacing: -0.2,
    marginBottom: 8,
    ...Platform.select({
      web: { fontFamily: SYSTEM_FONT_STACK },
    }),
  },
  capabilityDescription: {
    fontSize: 14,
    fontWeight: '400',
    color: APPLE_COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 21,
    maxWidth: 280,
    ...Platform.select({
      web: { fontFamily: SYSTEM_FONT_STACK },
    }),
  },
});