import { useMemo, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
} from 'react-native';

import { APPLE_COLORS, CARD_SHADOW } from '@/constants/appleDesign';
import type { PlotLog } from '@/types/plot';

export type GrowthMetric = 'tinggi_cm' | 'tutupan_kanopi';

interface GrowthChartProps {
  logs: PlotLog[];
}

const CHART_HEIGHT = 170;
const PADDING_TOP = 24;
const PADDING_BOTTOM = 16;
const PADDING_LEFT = 22;
const PADDING_RIGHT = 22;

function formatShortDate(iso: string): string {
  if (!iso) {
    return '-';
  }
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return '-';
  }
  try {
    return new Intl.DateTimeFormat('id-ID', {
      day: '2-digit',
      month: 'short',
    }).format(date);
  } catch {
    return `${date.getDate()}/${date.getMonth() + 1}`;
  }
}

export function GrowthChart({ logs }: GrowthChartProps) {
  const [metric, setMetric] = useState<GrowthMetric>('tinggi_cm');
  const [containerWidth, setContainerWidth] = useState(300);

  const handleLayout = (event: LayoutChangeEvent) => {
    const width = event.nativeEvent.layout.width;
    if (width > 0) {
      setContainerWidth(width);
    }
  };

  const chartData = useMemo(() => {
    if (logs.length < 2) {
      return null;
    }

    const values = logs.map((log) =>
      metric === 'tinggi_cm' ? log.tinggi_cm : log.tutupan_kanopi
    );
    const minVal = Math.min(...values);
    const maxVal = Math.max(...values);
    const range = maxVal - minVal;

    const plotWidth = Math.max(containerWidth - PADDING_LEFT - PADDING_RIGHT, 80);
    const plotHeight = CHART_HEIGHT - PADDING_TOP - PADDING_BOTTOM;

    const points = logs.map((log, index) => {
      const value = values[index];
      const x =
        PADDING_LEFT + (index / (logs.length - 1)) * plotWidth;
      const normalizedY = range === 0 ? 0.5 : (value - minVal) / range;
      const y = PADDING_TOP + (1 - normalizedY) * plotHeight;

      return {
        x,
        y,
        value,
        dateLabel: formatShortDate(log.tanggal),
      };
    });

    const segments = points.slice(0, -1).map((p1, idx) => {
      const p2 = points[idx + 1];
      const dx = p2.x - p1.x;
      const dy = p2.y - p1.y;
      const length = Math.hypot(dx, dy);
      const angleRad = Math.atan2(dy, dx);
      const midX = (p1.x + p2.x) / 2;
      const midY = (p1.y + p2.y) / 2;

      return {
        key: `seg-${idx}`,
        left: midX - length / 2,
        top: midY - 1.5,
        width: length,
        angleRad,
      };
    });

    return {
      points,
      segments,
      minVal,
      maxVal,
    };
  }, [logs, metric, containerWidth]);

  const accentColor = metric === 'tinggi_cm' ? '#1E5631' : '#0284C7';
  const unit = metric === 'tinggi_cm' ? 'cm' : '%';

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <Text style={styles.title}>Grafik Tren Pertumbuhan</Text>
        <View style={styles.toggleGroup}>
          <Pressable
            style={[
              styles.toggleBtn,
              metric === 'tinggi_cm' && styles.toggleBtnActive,
            ]}
            onPress={() => setMetric('tinggi_cm')}
          >
            <Text
              style={[
                styles.toggleText,
                metric === 'tinggi_cm' && styles.toggleTextActive,
              ]}
            >
              Tinggi (cm)
            </Text>
          </Pressable>
          <Pressable
            style={[
              styles.toggleBtn,
              metric === 'tutupan_kanopi' && styles.toggleBtnActiveBlue,
            ]}
            onPress={() => setMetric('tutupan_kanopi')}
          >
            <Text
              style={[
                styles.toggleText,
                metric === 'tutupan_kanopi' && styles.toggleTextActive,
              ]}
            >
              Kanopi (%)
            </Text>
          </Pressable>
        </View>
      </View>

      {!chartData ? (
        <View style={styles.emptyBox}>
          <Text style={styles.emptyText}>
            Minimal 2 catatan riwayat diperlukan untuk menampilkan tren grafik
          </Text>
        </View>
      ) : (
        <View style={styles.chartWrapper} onLayout={handleLayout}>
          <View style={styles.canvas}>
            <View style={[styles.gridLine, { top: PADDING_TOP }]} />
            <View
              style={[
                styles.gridLine,
                { top: (PADDING_TOP + CHART_HEIGHT - PADDING_BOTTOM) / 2 },
              ]}
            />
            <View
              style={[
                styles.gridLine,
                { top: CHART_HEIGHT - PADDING_BOTTOM },
              ]}
            />

            {chartData.segments.map((seg) => (
              <View
                key={seg.key}
                style={[
                  styles.segment,
                  {
                    left: seg.left,
                    top: seg.top,
                    width: seg.width,
                    backgroundColor: accentColor,
                    transform: [{ rotate: `${seg.angleRad}rad` }],
                  },
                ]}
              />
            ))}

            {chartData.points.map((pt, idx) => {
              const showLabelAbove = pt.y > PADDING_TOP + 16;
              return (
                <View key={`pt-${idx}`}>
                  <Text
                    style={[
                      styles.valueLabel,
                      {
                        left: pt.x - 24,
                        top: showLabelAbove ? pt.y - 20 : pt.y + 10,
                        color: accentColor,
                      },
                    ]}
                  >
                    {pt.value}
                    {unit}
                  </Text>
                  <View
                    style={[
                      styles.dot,
                      {
                        left: pt.x - 5,
                        top: pt.y - 5,
                        backgroundColor: accentColor,
                      },
                    ]}
                  />
                </View>
              );
            })}
          </View>

          <View style={styles.xAxisRow}>
            {chartData.points.map((pt, idx) => {
              const showTick =
                chartData.points.length <= 6 ||
                idx === 0 ||
                idx === chartData.points.length - 1 ||
                idx % Math.ceil(chartData.points.length / 4) === 0;

              return (
                <Text
                  key={`x-${idx}`}
                  style={[
                    styles.xAxisLabel,
                    { left: pt.x - 22, opacity: showTick ? 1 : 0 },
                  ]}
                  numberOfLines={1}
                >
                  {pt.dateLabel}
                </Text>
              );
            })}
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: APPLE_COLORS.surface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: APPLE_COLORS.borderSubtle,
    padding: 18,
    gap: 14,
    ...CARD_SHADOW,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
    color: APPLE_COLORS.textPrimary,
    letterSpacing: -0.2,
  },
  toggleGroup: {
    flexDirection: 'row',
    backgroundColor: '#EEF2EF',
    borderRadius: 10,
    padding: 3,
    gap: 4,
  },
  toggleBtn: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 8,
  },
  toggleBtnActive: {
    backgroundColor: APPLE_COLORS.primary,
  },
  toggleBtnActiveBlue: {
    backgroundColor: '#0284C7',
  },
  toggleText: {
    fontSize: 12,
    fontWeight: '700',
    color: APPLE_COLORS.textSecondary,
  },
  toggleTextActive: {
    color: '#FFFFFF',
  },
  emptyBox: {
    backgroundColor: APPLE_COLORS.surfaceMuted,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: APPLE_COLORS.borderSubtle,
    padding: 22,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 13,
    color: APPLE_COLORS.textTertiary,
    textAlign: 'center',
    lineHeight: 20,
  },
  chartWrapper: {
    width: '100%',
  },
  canvas: {
    height: CHART_HEIGHT,
    position: 'relative',
    backgroundColor: APPLE_COLORS.surfaceMuted,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: APPLE_COLORS.borderSubtle,
    overflow: 'hidden',
  },
  gridLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 1,
    backgroundColor: '#E2E8F0',
  },
  segment: {
    position: 'absolute',
    height: 3,
    borderRadius: 1.5,
  },
  dot: {
    position: 'absolute',
    width: 10,
    height: 10,
    borderRadius: 5,
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  valueLabel: {
    position: 'absolute',
    width: 48,
    textAlign: 'center',
    fontSize: 10,
    fontWeight: '700',
  },
  xAxisRow: {
    height: 24,
    position: 'relative',
    marginTop: 6,
  },
  xAxisLabel: {
    position: 'absolute',
    width: 44,
    textAlign: 'center',
    fontSize: 11,
    color: '#64748B',
    fontWeight: '600',
  },
});
