import FontAwesome5 from '@expo/vector-icons/FontAwesome5';
import { Link, useRouter, type Href } from 'expo-router';
import { signInWithEmailAndPassword } from 'firebase/auth';
import { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';

import { auth } from '@/config/firebase';
import {
  APPLE_COLORS,
  CARD_SHADOW,
  SYSTEM_FONT_STACK,
  getPressFeedbackStyle,
} from '@/constants/appleDesign';
import { showAlert } from '@/utils/crossPlatform';

const FEATURES = [
  {
    icon: 'map-marked-alt',
    title: 'Pemetaan & Digitasi Plot',
    desc: 'Tandai titik maupun poligon area reklamasi langsung di atas peta interaktif dengan hitung luas otomatis.',
  },
  {
    icon: 'chart-line',
    title: 'Riwayat & Grafik Pertumbuhan',
    desc: 'Pantau perubahan tinggi tanaman, tutupan kanopi, dan status vegetasi dari waktu ke waktu secara real-time.',
  },
  {
    icon: 'route',
    title: 'Navigasi Lapangan Cepat',
    desc: 'Arahkan tim langsung menuju lokasi plot kritis menggunakan integrasi rute Google Maps.',
  },
] as const;

const METRICS = [
  { value: 'Real-Time', label: 'Sinkronisasi Cloud' },
  { value: 'Point & Area', label: 'Dukungan Geometri' },
  { value: 'Web & Mobile', label: 'Lintas Platform' },
] as const;

function getLoginErrorMessage(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code: unknown }).code)
      : '';

  switch (code) {
    case 'auth/invalid-email':
      return 'Format alamat email tidak valid.';
    case 'auth/user-disabled':
      return 'Akun ini telah dinonaktifkan. Hubungi administrator.';
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return 'Email atau password salah. Silakan periksa kembali.';
    case 'auth/too-many-requests':
      return 'Terlalu banyak percobaan login. Silakan coba beberapa saat lagi.';
    case 'auth/network-request-failed':
      return 'Koneksi internet bermasalah. Periksa jaringan Anda.';
    default:
      return 'Gagal masuk. Silakan coba lagi.';
  }
}

export default function LoginScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const isWide = width >= 960;

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleLogin = async () => {
    const trimmedEmail = email.trim();

    if (!trimmedEmail || !password) {
      showAlert('Input Tidak Lengkap', 'Email dan password wajib diisi.');
      return;
    }

    setLoading(true);
    try {
      await signInWithEmailAndPassword(auth, trimmedEmail, password);
      router.replace('/(tabs)' as Href);
    } catch (error) {
      showAlert('Login Gagal', getLoginErrorMessage(error));
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          isWide && styles.scrollContentWide,
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={[styles.pageContainer, isWide && styles.pageContainerWide]}>
          {/* Left / Top: Landing Page Hero */}
          <View style={[styles.heroSection, isWide && styles.heroSectionWide]}>
            <View style={styles.topBrandRow}>
              <View style={styles.brandBadgeSmall}>
                <FontAwesome5 name="seedling" size={16} color="#FFFFFF" />
              </View>
              <Text style={styles.topBrandName}>ReclaimTrack</Text>
              <View style={styles.pillTag}>
                <Text style={styles.pillTagText}>GIS Field Monitoring</Text>
              </View>
            </View>

            <Text style={[styles.heroTitle, isWide && styles.heroTitleWide]}>
              Pantau Pemulihan{'\n'}Vegetasi dengan Presisi.
            </Text>

            <Text style={styles.heroSubtitle}>
              Platform monitoring titik dan poligon rehabilitasi lahan untuk
              mencatat progres tumbuh tanaman, memetakan status vegetasi, dan
              mengkoordinasikan tim lapangan dalam satu ruang kerja.
            </Text>

            <View style={styles.metricsStrip}>
              {METRICS.map((item, idx) => (
                <View key={item.label} style={styles.metricItem}>
                  <Text style={styles.metricValue}>{item.value}</Text>
                  <Text style={styles.metricLabel}>{item.label}</Text>
                  {idx < METRICS.length - 1 && isWide ? null : null}
                </View>
              ))}
            </View>

            <View style={styles.featureList}>
              {FEATURES.map((feat) => (
                <View key={feat.title} style={styles.featureCard}>
                  <View style={styles.featureIconWrap}>
                    <FontAwesome5
                      name={feat.icon}
                      size={15}
                      color={APPLE_COLORS.primary}
                    />
                  </View>
                  <View style={styles.featureTextWrap}>
                    <Text style={styles.featureTitle}>{feat.title}</Text>
                    <Text style={styles.featureDesc}>{feat.desc}</Text>
                  </View>
                </View>
              ))}
            </View>
          </View>

          {/* Right / Bottom: Login Card */}
          <View style={[styles.authSection, isWide && styles.authSectionWide]}>
            <View style={styles.card}>
              <View style={styles.brandHeader}>
                <View style={styles.brandBadge}>
                  <FontAwesome5 name="seedling" size={22} color="#FFFFFF" />
                </View>
                <Text style={styles.heading}>Masuk ke Akun</Text>
                <Text style={styles.subheading}>
                  Gunakan akun petugas untuk mengakses data plot lapangan.
                </Text>
              </View>

              <View style={styles.divider} />

              <View style={styles.fieldGroup}>
                <Text style={styles.label}>Email</Text>
                <TextInput
                  style={styles.input}
                  placeholder="petugas@reclaimtrack.id"
                  placeholderTextColor={APPLE_COLORS.searchPlaceholder}
                  value={email}
                  onChangeText={setEmail}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoComplete="email"
                  editable={!loading}
                  returnKeyType="next"
                />
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.label}>Password</Text>
                <View style={styles.passwordContainer}>
                  <TextInput
                    style={styles.passwordInput}
                    placeholder="Masukkan password"
                    placeholderTextColor={APPLE_COLORS.searchPlaceholder}
                    value={password}
                    onChangeText={setPassword}
                    secureTextEntry={!showPassword}
                    autoCapitalize="none"
                    autoComplete="password"
                    editable={!loading}
                    returnKeyType="done"
                    onSubmitEditing={handleLogin}
                  />
                  <Pressable
                    onPress={() => setShowPassword((prev) => !prev)}
                    style={styles.eyeButton}
                    accessibilityLabel={
                      showPassword
                        ? 'Sembunyikan password'
                        : 'Tampilkan password'
                    }
                    hitSlop={10}
                  >
                    <FontAwesome5
                      name={showPassword ? 'eye-slash' : 'eye'}
                      size={16}
                      color={APPLE_COLORS.textSecondary}
                    />
                  </Pressable>
                </View>
              </View>

              <Pressable
                style={({ pressed }) => [
                  styles.submitButton,
                  loading && styles.submitButtonDisabled,
                  !loading && getPressFeedbackStyle(pressed, 0.98),
                ]}
                onPress={handleLogin}
                disabled={loading}
              >
                {loading ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.submitButtonText}>Masuk</Text>
                )}
              </Pressable>

              <View style={styles.footerRow}>
                <Text style={styles.footerText}>Belum punya akun? </Text>
                <Link href={'/register' as Href} asChild>
                  <Pressable disabled={loading}>
                    <Text style={styles.footerLink}>Daftar di sini</Text>
                  </Pressable>
                </Link>
              </View>
            </View>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: APPLE_COLORS.canvas,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 20,
    paddingVertical: 32,
  },
  scrollContentWide: {
    paddingHorizontal: 40,
    paddingVertical: 48,
  },
  pageContainer: {
    width: '100%',
    maxWidth: 1140,
    alignSelf: 'center',
    gap: 32,
  },
  pageContainerWide: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 56,
  },

  // Hero / Landing Section
  heroSection: {
    gap: 20,
  },
  heroSectionWide: {
    flex: 1.15,
    paddingRight: 12,
  },
  topBrandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 10,
  },
  brandBadgeSmall: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: APPLE_COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topBrandName: {
    fontSize: 18,
    fontWeight: '700',
    color: APPLE_COLORS.textPrimary,
    letterSpacing: -0.3,
    ...Platform.select({
      web: { fontFamily: SYSTEM_FONT_STACK },
    }),
  },
  pillTag: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(36, 138, 61, 0.12)',
  },
  pillTagText: {
    fontSize: 11,
    fontWeight: '600',
    color: APPLE_COLORS.primary,
    letterSpacing: 0.2,
    ...Platform.select({
      web: { fontFamily: SYSTEM_FONT_STACK },
    }),
  },
  heroTitle: {
    fontSize: 34,
    lineHeight: 40,
    fontWeight: '700',
    color: APPLE_COLORS.textPrimary,
    letterSpacing: -0.9,
    ...Platform.select({
      web: { fontFamily: SYSTEM_FONT_STACK },
    }),
  },
  heroTitleWide: {
    fontSize: 44,
    lineHeight: 50,
    letterSpacing: -1.1,
  },
  heroSubtitle: {
    fontSize: 15,
    lineHeight: 24,
    color: APPLE_COLORS.textSecondary,
    maxWidth: 520,
    ...Platform.select({
      web: { fontFamily: SYSTEM_FONT_STACK },
    }),
  },
  metricsStrip: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  metricItem: {
    backgroundColor: APPLE_COLORS.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: APPLE_COLORS.borderSubtle,
    paddingHorizontal: 14,
    paddingVertical: 10,
    minWidth: 120,
    gap: 2,
  },
  metricValue: {
    fontSize: 14,
    fontWeight: '700',
    color: APPLE_COLORS.textPrimary,
    ...Platform.select({
      web: { fontFamily: SYSTEM_FONT_STACK },
    }),
  },
  metricLabel: {
    fontSize: 11,
    color: APPLE_COLORS.textSecondary,
    ...Platform.select({
      web: { fontFamily: SYSTEM_FONT_STACK },
    }),
  },
  featureList: {
    gap: 12,
    marginTop: 4,
  },
  featureCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 14,
    backgroundColor: APPLE_COLORS.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: APPLE_COLORS.borderSubtle,
    padding: 16,
  },
  featureIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 11,
    backgroundColor: 'rgba(36, 138, 61, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  featureTextWrap: {
    flex: 1,
    gap: 3,
  },
  featureTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: APPLE_COLORS.textPrimary,
    letterSpacing: -0.2,
    ...Platform.select({
      web: { fontFamily: SYSTEM_FONT_STACK },
    }),
  },
  featureDesc: {
    fontSize: 13,
    lineHeight: 19,
    color: APPLE_COLORS.textSecondary,
    ...Platform.select({
      web: { fontFamily: SYSTEM_FONT_STACK },
    }),
  },

  // Login Card Section
  authSection: {
    width: '100%',
    alignItems: 'center',
  },
  authSectionWide: {
    flex: 0.85,
    maxWidth: 440,
  },
  card: {
    width: '100%',
    maxWidth: 440,
    backgroundColor: APPLE_COLORS.surface,
    borderRadius: 28,
    borderWidth: 1,
    borderColor: APPLE_COLORS.borderSubtle,
    padding: 32,
    ...CARD_SHADOW,
  },
  brandHeader: {
    alignItems: 'center',
  },
  brandBadge: {
    width: 58,
    height: 58,
    borderRadius: 16,
    backgroundColor: APPLE_COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
    ...Platform.select({
      web: {
        boxShadow: '0 4px 16px rgba(36, 138, 61, 0.24)',
      },
    }),
  },
  heading: {
    fontSize: 22,
    fontWeight: '700',
    color: APPLE_COLORS.textPrimary,
    letterSpacing: -0.4,
    marginBottom: 6,
    textAlign: 'center',
    ...Platform.select({
      web: { fontFamily: SYSTEM_FONT_STACK },
    }),
  },
  subheading: {
    fontSize: 14,
    color: APPLE_COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
    ...Platform.select({
      web: { fontFamily: SYSTEM_FONT_STACK },
    }),
  },
  divider: {
    height: 1,
    backgroundColor: APPLE_COLORS.separator,
    marginVertical: 22,
  },
  fieldGroup: {
    marginBottom: 18,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: APPLE_COLORS.textPrimary,
    marginBottom: 8,
    letterSpacing: 0.1,
    ...Platform.select({
      web: { fontFamily: SYSTEM_FONT_STACK },
    }),
  },
  input: {
    height: 48,
    borderWidth: 1,
    borderColor: APPLE_COLORS.separator,
    borderRadius: 12,
    paddingHorizontal: 16,
    fontSize: 15,
    color: APPLE_COLORS.textPrimary,
    backgroundColor: APPLE_COLORS.surfaceMuted,
    ...Platform.select({
      web: { fontFamily: SYSTEM_FONT_STACK },
    }),
  },
  passwordContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 48,
    borderWidth: 1,
    borderColor: APPLE_COLORS.separator,
    borderRadius: 12,
    backgroundColor: APPLE_COLORS.surfaceMuted,
    paddingRight: 14,
  },
  passwordInput: {
    flex: 1,
    height: '100%',
    paddingHorizontal: 16,
    fontSize: 15,
    color: APPLE_COLORS.textPrimary,
    ...Platform.select({
      web: { fontFamily: SYSTEM_FONT_STACK },
    }),
  },
  eyeButton: {
    padding: 6,
    justifyContent: 'center',
    alignItems: 'center',
  },
  submitButton: {
    height: 52,
    borderRadius: 14,
    backgroundColor: APPLE_COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
    ...CARD_SHADOW,
  },
  submitButtonDisabled: {
    opacity: 0.5,
  },
  submitButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
    letterSpacing: 0.1,
    ...Platform.select({
      web: { fontFamily: SYSTEM_FONT_STACK },
    }),
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 22,
  },
  footerText: {
    fontSize: 14,
    color: APPLE_COLORS.textSecondary,
    ...Platform.select({
      web: { fontFamily: SYSTEM_FONT_STACK },
    }),
  },
  footerLink: {
    fontSize: 14,
    fontWeight: '600',
    color: APPLE_COLORS.primary,
    ...Platform.select({
      web: { fontFamily: SYSTEM_FONT_STACK },
    }),
  },
});