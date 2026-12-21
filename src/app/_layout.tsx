import {
    Stack,
    useRootNavigationState,
    useRouter,
    useSegments,
    type Href,
} from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { auth } from '@/config/firebase';

SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  const [user, setUser] = useState<User | null>(null);
  const [initializing, setInitializing] = useState(true);

  const segments = useSegments();
  const router = useRouter();
  const rootNavigationState = useRootNavigationState();

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setInitializing(false);
      SplashScreen.hideAsync().catch(() => {});
    });

    return unsubscribe;
  }, []);

  useEffect(() => {
    if (initializing || !rootNavigationState?.key) {
      return;
    }

    const currentRoute = segments[0] as string;
    const isLanding = currentRoute === 'landing';
    const inAuthScreen = currentRoute === 'login' || currentRoute === 'register';

    if (!user && !inAuthScreen && !isLanding) {
      router.replace('/login' as Href);
    } else if (user && inAuthScreen) {
      router.replace('/(tabs)' as Href);
    }
  }, [user, initializing, segments, rootNavigationState?.key, router]);

  if (initializing) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#FFFFFF" />
        <Text style={styles.loadingText}>Memuat ReclaimTrack...</Text>
      </View>
    );
  }

  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: '#FFFFFF' },
        headerTintColor: '#0F172A',
        headerTitleStyle: { fontWeight: '600' },
        contentStyle: { backgroundColor: '#F8FAF9' },
      }}
    >
      <Stack.Screen name="landing" options={{ headerShown: false }} />
      <Stack.Screen name="login" options={{ headerShown: false }} />
      <Stack.Screen name="register" options={{ headerShown: false }} />
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen
        name="forminputplot"
        options={{ title: 'Tambah Plot Baru' }}
      />
      <Stack.Screen
        name="formeditplot"
        options={{ title: 'Edit / Update Plot' }}
      />
      <Stack.Screen
        name="detailplot"
        options={{ title: 'Riwayat & Pertumbuhan Plot' }}
      />
    </Stack>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    backgroundColor: '#1E5631',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  loadingText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '600',
    letterSpacing: 0.3,
  },
});
