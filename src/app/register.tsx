import FontAwesome5 from '@expo/vector-icons/FontAwesome5';
import { Link, useRouter, type Href } from 'expo-router';
import { createUserWithEmailAndPassword } from 'firebase/auth';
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

import { auth } from '@/config/firebase';
import {
    APPLE_COLORS,
    CARD_SHADOW,
    getPressFeedbackStyle,
} from '@/constants/appleDesign';
import { showAlert } from '@/utils/crossPlatform';

function getRegisterErrorMessage(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code: unknown }).code)
      : '';

  switch (code) {
    case 'auth/email-already-in-use':
      return 'Email ini sudah terdaftar. Silakan gunakan email lain atau login.';
    case 'auth/invalid-email':
      return 'Format alamat email tidak valid.';
    case 'auth/weak-password':
      return 'Password terlalu lemah. Gunakan minimal 6 karakter.';
    case 'auth/network-request-failed':
      return 'Koneksi internet bermasalah. Periksa jaringan Anda.';
    default:
      return 'Gagal mendaftarkan akun. Silakan coba lagi.';
  }
}

export default function RegisterScreen() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleRegister = async () => {
    const trimmedEmail = email.trim();

    if (!trimmedEmail || !password || !confirmPassword) {
      showAlert('Input Tidak Lengkap', 'Semua field wajib diisi.');
      return;
    }

    if (password.length < 6) {
      showAlert(
        'Password Terlalu Pendek',
        'Password harus terdiri dari minimal 6 karakter.'
      );
      return;
    }

    if (password !== confirmPassword) {
      showAlert(
        'Password Tidak Cocok',
        'Password dan konfirmasi password harus sama.'
      );
      return;
    }

    setLoading(true);
    try {
      await createUserWithEmailAndPassword(auth, trimmedEmail, password);
      showAlert('Registrasi Berhasil', 'Akun petugas berhasil dibuat.');
      router.replace('/(tabs)' as Href);
    } catch (error) {
      showAlert('Registrasi Gagal', getRegisterErrorMessage(error));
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
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.card}>
          <View style={styles.brandHeader}>
            <View style={styles.brandBadge}>
              <FontAwesome5 name="seedling" size={20} color="#FFFFFF" />
            </View>
            <Text style={styles.brandTitle}>ReclaimTrack</Text>
            <Text style={styles.brandSubtitle}>
              Registrasi Akun Petugas Lapangan
            </Text>
          </View>

          <View style={styles.divider} />

          <Text style={styles.heading}>Buat Akun Baru</Text>
          <Text style={styles.subheading}>
            Daftarkan email Anda untuk mulai mencatat dan memantau plot.
          </Text>

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Email</Text>
            <TextInput
              style={styles.input}
              placeholder="petugas@reclaimtrack.id"
              placeholderTextColor="#94A3B8"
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
                placeholder="Minimal 6 karakter"
                placeholderTextColor="#94A3B8"
                value={password}
                onChangeText={setPassword}
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                autoComplete="new-password"
                editable={!loading}
                returnKeyType="next"
              />
              <Pressable
                onPress={() => setShowPassword((prev) => !prev)}
                style={styles.eyeButton}
                accessibilityLabel={
                  showPassword ? 'Sembunyikan password' : 'Tampilkan password'
                }
                hitSlop={8}
              >
                <FontAwesome5
                  name={showPassword ? 'eye-slash' : 'eye'}
                  size={16}
                  color="#64748B"
                />
              </Pressable>
            </View>
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Konfirmasi Password</Text>
            <View style={styles.passwordContainer}>
              <TextInput
                style={styles.passwordInput}
                placeholder="Ulangi password"
                placeholderTextColor="#94A3B8"
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                secureTextEntry={!showConfirmPassword}
                autoCapitalize="none"
                autoComplete="new-password"
                editable={!loading}
                returnKeyType="done"
                onSubmitEditing={handleRegister}
              />
              <Pressable
                onPress={() => setShowConfirmPassword((prev) => !prev)}
                style={styles.eyeButton}
                accessibilityLabel={
                  showConfirmPassword
                    ? 'Sembunyikan konfirmasi password'
                    : 'Tampilkan konfirmasi password'
                }
                hitSlop={8}
              >
                <FontAwesome5
                  name={showConfirmPassword ? 'eye-slash' : 'eye'}
                  size={16}
                  color="#64748B"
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
            onPress={handleRegister}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Text style={styles.submitButtonText}>Daftar</Text>
            )}
          </Pressable>

          <View style={styles.footerRow}>
            <Text style={styles.footerText}>Sudah punya akun? </Text>
            <Link href={'/login' as Href} asChild>
              <Pressable disabled={loading}>
                <Text style={styles.footerLink}>Masuk di sini</Text>
              </Pressable>
            </Link>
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
    alignItems: 'center',
    padding: 24,
  },
  card: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: APPLE_COLORS.surface,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: APPLE_COLORS.borderSubtle,
    padding: 32,
    ...CARD_SHADOW,
  },
  brandHeader: {
    alignItems: 'center',
    marginBottom: 20,
  },
  brandBadge: {
    width: 56,
    height: 56,
    borderRadius: 16,
    backgroundColor: APPLE_COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
    ...Platform.select({
      web: {
        boxShadow: '0 4px 12px rgba(30, 86, 49, 0.2)',
      },
    }),
  },
  brandTitle: {
    fontSize: 26,
    fontWeight: '700',
    color: APPLE_COLORS.textPrimary,
    letterSpacing: -0.6,
  },
  brandSubtitle: {
    fontSize: 13,
    color: APPLE_COLORS.textTertiary,
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 20,
    letterSpacing: 0.1,
  },
  divider: {
    height: 1,
    backgroundColor: APPLE_COLORS.borderSubtle,
    marginVertical: 20,
  },
  heading: {
    fontSize: 20,
    fontWeight: '700',
    color: APPLE_COLORS.textPrimary,
    letterSpacing: -0.4,
    marginBottom: 5,
  },
  subheading: {
    fontSize: 14,
    color: APPLE_COLORS.textTertiary,
    marginBottom: 24,
    lineHeight: 20,
    letterSpacing: 0.1,
  },
  fieldGroup: {
    marginBottom: 16,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: APPLE_COLORS.textPrimary,
    marginBottom: 7,
    letterSpacing: 0.1,
  },
  input: {
    height: 48,
    borderWidth: 1,
    borderColor: APPLE_COLORS.borderSubtle,
    borderRadius: 12,
    paddingHorizontal: 14,
    fontSize: 15,
    color: APPLE_COLORS.textPrimary,
    backgroundColor: APPLE_COLORS.surfaceMuted,
  },
  passwordContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 48,
    borderWidth: 1,
    borderColor: APPLE_COLORS.borderSubtle,
    borderRadius: 12,
    backgroundColor: APPLE_COLORS.surfaceMuted,
    paddingRight: 12,
  },
  passwordInput: {
    flex: 1,
    height: '100%',
    paddingHorizontal: 14,
    fontSize: 15,
    color: APPLE_COLORS.textPrimary,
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
    marginTop: 12,
    ...CARD_SHADOW,
  },
  submitButtonDisabled: {
    opacity: 0.7,
  },
  submitButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: 0.1,
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 22,
  },
  footerText: {
    fontSize: 13,
    color: APPLE_COLORS.textTertiary,
  },
  footerLink: {
    fontSize: 13,
    fontWeight: '700',
    color: APPLE_COLORS.primary,
  },
});
