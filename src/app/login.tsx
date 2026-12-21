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
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { auth } from '@/config/firebase';
import {
    APPLE_COLORS,
    CARD_SHADOW,
    getLiquidGlassStyle,
    getPressFeedbackStyle,
    SYSTEM_FONT_STACK,
} from '@/constants/appleDesign';
import { showAlert } from '@/utils/crossPlatform';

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
  const insets = useSafeAreaInsets();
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
    <View style={styles.root}>
      {/* Ambient Background */}
      <View style={styles.ambientBackground} />

      <KeyboardAvoidingView
        style={styles.keyboardView}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          contentContainerStyle={[
            styles.scrollContent,
            {
              paddingTop: Math.max(insets.top, 16) + 20,
              paddingBottom: Math.max(insets.bottom, 16) + 20,
            },
          ]}
          keyboardShouldPersistTaps="handled"
        >
          {/* Back to Home Button */}
          <Pressable
            onPress={() => router.replace('/landing' as Href)}
            style={({ pressed }) => [
              styles.backButton,
              getPressFeedbackStyle(pressed, 0.97),
            ]}
          >
            <FontAwesome5 name="arrow-left" size={14} color={APPLE_COLORS.textSecondary} />
            <Text style={styles.backButtonText}>Beranda</Text>
          </Pressable>

          <View style={styles.card}>
            <View style={styles.brandHeader}>
              <View style={styles.brandBadge}>
                <FontAwesome5 name="seedling" size={24} color="#FFFFFF" />
              </View>
              <Text style={styles.brandTitle}>Masuk ke ReclaimTrack</Text>
              <Text style={styles.brandSubtitle}>
                Gunakan akun petugas untuk mengakses dashboard dan data lapangan.
              </Text>
            </View>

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
                    showPassword ? 'Sembunyikan password' : 'Tampilkan password'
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
        </ScrollView>
      </KeyboardAvoidingView>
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
    height: 400,
    ...Platform.select({
      web: {
        background: 'radial-gradient(ellipse 70% 40% at 50% 0%, rgba(52, 199, 89, 0.06), transparent 70%)',
      },
      default: {
        backgroundColor: 'rgba(52, 199, 89, 0.02)',
      },
    }),
  },
  keyboardView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 999,
    backgroundColor: APPLE_COLORS.surface,
    borderWidth: 1,
    borderColor: APPLE_COLORS.separator,
    marginBottom: 24,
    ...CARD_SHADOW,
  },
  backButtonText: {
    fontSize: 14,
    fontWeight: '500',
    color: APPLE_COLORS.textSecondary,
    ...Platform.select({
      web: { fontFamily: SYSTEM_FONT_STACK },
    }),
  },
  card: {
    width: '100%',
    maxWidth: 440,
    ...getLiquidGlassStyle(),
    borderRadius: 28,
    padding: 36,
  },
  brandHeader: {
    alignItems: 'center',
    marginBottom: 32,
  },
  brandBadge: {
    width: 64,
    height: 64,
    borderRadius: 18,
    backgroundColor: APPLE_COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 18,
    ...Platform.select({
      web: {
        boxShadow: '0 4px 16px rgba(36, 138, 61, 0.24)',
      },
    }),
  },
  brandTitle: {
    fontSize: 24,
    fontWeight: '600',
    color: APPLE_COLORS.textPrimary,
    letterSpacing: -0.5,
    marginBottom: 8,
    ...Platform.select({
      web: { fontFamily: SYSTEM_FONT_STACK },
    }),
  },
  brandSubtitle: {
    fontSize: 14,
    color: APPLE_COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 21,
    letterSpacing: 0.05,
    ...Platform.select({
      web: { fontFamily: SYSTEM_FONT_STACK },
    }),
  },
  fieldGroup: {
    marginBottom: 20,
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
    height: 54,
    borderRadius: 14,
    backgroundColor: APPLE_COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 14,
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
    marginTop: 24,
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