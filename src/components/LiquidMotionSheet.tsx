import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
    Animated,
    Platform,
    StyleSheet,
    type StyleProp,
    type ViewStyle,
} from 'react-native';

import { SPRING_CONFIG } from '@/constants/appleDesign';

interface LiquidMotionSheetProps {
    visible: boolean;
    children: ReactNode;
    style?: StyleProp<ViewStyle>;
    /** Jarak slide masuk/keluar (px). Positif = dari/ke bawah, negatif = dari/ke atas */
    slideOffset?: number;
    /** Jika true, tetap render saat animasi exit selesai baru unmount */
    keepMountedWhenHidden?: boolean;
}

function prefersReducedMotionWeb(): boolean {
    if (Platform.OS !== 'web' || typeof window === 'undefined') {
        return false;
    }
    return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
}

export function LiquidMotionSheet({
    visible,
    children,
    style,
    slideOffset = 28,
    keepMountedWhenHidden = false,
}: LiquidMotionSheetProps) {
    const [shouldRender, setShouldRender] = useState(visible);
    const progress = useRef(new Animated.Value(visible ? 1 : 0)).current;

    useEffect(() => {
        if (visible) {
            setShouldRender(true);
        }

        const reduced = prefersReducedMotionWeb();

        if (reduced) {
            Animated.timing(progress, {
                toValue: visible ? 1 : 0,
                duration: 160,
                useNativeDriver: true,
            }).start(({ finished }) => {
                if (finished && !visible && !keepMountedWhenHidden) {
                    setShouldRender(false);
                }
            });
            return;
        }

        Animated.spring(progress, {
            toValue: visible ? 1 : 0,
            damping: SPRING_CONFIG.damping,
            mass: SPRING_CONFIG.mass,
            stiffness: SPRING_CONFIG.stiffness,
            overshootClamping: SPRING_CONFIG.overshootClamping,
            restDisplacementThreshold: SPRING_CONFIG.restDisplacementThreshold,
            restSpeedThreshold: SPRING_CONFIG.restSpeedThreshold,
            useNativeDriver: true,
        }).start(({ finished }) => {
            if (finished && !visible && !keepMountedWhenHidden) {
                setShouldRender(false);
            }
        });
    }, [visible, keepMountedWhenHidden, progress]);

    if (!shouldRender && !keepMountedWhenHidden) {
        return null;
    }

    const translateY = progress.interpolate({
        inputRange: [0, 1],
        outputRange: [slideOffset, 0],
    });

    const scale = progress.interpolate({
        inputRange: [0, 1],
        outputRange: [0.97, 1],
    });

    return (
        <Animated.View
            pointerEvents={visible ? 'auto' : 'none'}
            style={[
                styles.base,
                style,
                {
                    opacity: progress,
                    transform: [{ translateY }, { scale }],
                },
            ]}
        >
            {children}
        </Animated.View>
    );
}

const styles = StyleSheet.create({
    base: {
        willChange: Platform.OS === 'web' ? 'transform, opacity' : undefined,
    } as ViewStyle,
});