import FontAwesome5 from '@expo/vector-icons/FontAwesome5';
import { Tabs, useRouter, type Href } from 'expo-router';
import { type ComponentProps } from 'react';
import {
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  APPLE_COLORS,
  APPLE_RADIUS,
  SYSTEM_FONT_STACK,
  getActivePillStyle,
  getLiquidGlassStyle,
  getPressFeedbackStyle,
} from '@/constants/appleDesign';

type CustomTabBarProps = Parameters<
  NonNullable<ComponentProps<typeof Tabs>['tabBar']>
>[0];

function FloatingLiquidTabBar({
  state,
  descriptors,
}: CustomTabBarProps) {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const isDesktop = Platform.OS === 'web' && width >= 768;
  const bottomOffset = isDesktop ? 22 : Math.max(insets.bottom, 12);

  return (
    <View
      pointerEvents="box-none"
      style={[styles.tabBarOuter, { bottom: bottomOffset }]}
    >
      <View
        style={[
          styles.tabBarPill,
          isDesktop ? styles.tabBarPillDesktop : styles.tabBarPillMobile,
          getLiquidGlassStyle('chrome'),
        ]}
      >
        {state.routes.map((route, index) => {
          const { options } = descriptors[route.key];
          const isFocused = state.index === index;

          const label =
            typeof options.tabBarLabel === 'string'
              ? options.tabBarLabel
              : options.title ?? route.name;

          const tintColor = isFocused
            ? APPLE_COLORS.primary
            : APPLE_COLORS.textSecondary;

          const onPress = () => {
            if (!isFocused) {
              const target =
                route.name === 'index'
                  ? '/(tabs)'
                  : `/(tabs)/${route.name}`;
              router.navigate(target as Href);
            }
          };

          return (
            <Pressable
              key={route.key}
              accessibilityRole="button"
              accessibilityState={isFocused ? { selected: true } : {}}
              accessibilityLabel={options.tabBarAccessibilityLabel}
              onPress={onPress}
              style={({ pressed }) => [
                styles.tabItem,
                isDesktop ? styles.tabItemDesktop : styles.tabItemMobile,
                isFocused && getActivePillStyle(),
                getPressFeedbackStyle(pressed, 0.95),
              ]}
            >
              {options.tabBarIcon?.({
                focused: isFocused,
                color: tintColor,
                size: isDesktop ? 15 : 16,
              })}
              <Text
                numberOfLines={1}
                style={[
                  styles.tabLabel,
                  isDesktop ? styles.tabLabelDesktop : styles.tabLabelMobile,
                  {
                    color: tintColor,
                    fontWeight: isFocused ? '600' : '500',
                  },
                ]}
              >
                {label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export default function TabsLayout() {
  return (
    <Tabs
      tabBar={(props) => <FloatingLiquidTabBar {...props} />}
      screenOptions={{
        headerStyle: {
          backgroundColor: APPLE_COLORS.canvas,
          borderBottomColor: APPLE_COLORS.separator,
          borderBottomWidth: StyleSheet.hairlineWidth,
        },
        headerShadowVisible: false,
        headerTintColor: APPLE_COLORS.textPrimary,
        headerTitleStyle: {
          fontFamily: Platform.OS === 'web' ? SYSTEM_FONT_STACK : undefined,
          fontWeight: '700',
          fontSize: 18,
          letterSpacing: -0.4,
          color: APPLE_COLORS.textPrimary,
        },
        sceneStyle: {
          backgroundColor: APPLE_COLORS.canvas,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Dashboard',
          headerShown: false,
          tabBarIcon: ({ color, size }) => (
            <FontAwesome5 name="th-large" size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="peta"
        options={{
          title: 'Peta',
          tabBarIcon: ({ color, size }) => (
            <FontAwesome5 name="map" size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="plots"
        options={{
          title: 'Daftar Plot',
          headerShown: false,
          tabBarIcon: ({ color, size }) => (
            <FontAwesome5 name="list-ul" size={size} color={color} />
          ),
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  tabBarOuter: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
    paddingHorizontal: 16,
    zIndex: 50,
  },
  tabBarPill: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: APPLE_RADIUS.pill,
    padding: 5,
  },
  tabBarPillDesktop: {
    gap: 4,
  },
  tabBarPillMobile: {
    width: '100%',
    maxWidth: 420,
    justifyContent: 'space-between',
    gap: 4,
  },
  tabItem: {
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: APPLE_RADIUS.pill,
  },
  tabItemDesktop: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 20,
    paddingVertical: 11,
  },
  tabItemMobile: {
    flex: 1,
    flexDirection: 'column',
    gap: 3,
    paddingVertical: 8,
    paddingHorizontal: 8,
  },
  tabLabel: {
    fontFamily: Platform.OS === 'web' ? SYSTEM_FONT_STACK : undefined,
  },
  tabLabelDesktop: {
    fontSize: 14,
    letterSpacing: -0.1,
  },
  tabLabelMobile: {
    fontSize: 11,
    letterSpacing: 0.1,
  },
});