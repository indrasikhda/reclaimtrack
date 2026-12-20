import FontAwesome5 from '@expo/vector-icons/FontAwesome5';
import {
  Stack,
  useLocalSearchParams,
  useRouter,
  type Href,
} from 'expo-router';
import { onValue, ref, type DataSnapshot } from 'firebase/database';
import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { GrowthChart } from '@/components/GrowthChart';
import { LiquidMotionSheet } from '@/components/LiquidMotionSheet';
import { db } from '@/config/firebase';
import {
  APPLE_COLORS,
  CARD_SHADOW,
  getPressFeedbackStyle,
} from '@/constants/appleDesign';
import type { Plot, PlotLog, PlotStatus } from '@/types/plot';
import {
  formatArea,
  getStatusColor,
  openGoogleMapsRoute,
  showAlert,
} from '@/utils/crossPlatform';

function getSingleParam(value: string | string[] | undefined): string {
  if (Array.isArray(value)) {
    return value[0] ?? '';
  }
  return value ?? '';
}

function getStatusBadgeStyle(status: PlotStatus) {
  const color = getStatusColor(status);
  return {
    color,
    bg: `${color}1A`,
  };
}

function formatDateTimeId(isoString: string): string {
  if (!isoString) {
    return '-';
  }
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return isoString;
  }
  try {
    return new Intl.DateTimeFormat('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(date);
  } catch {
    return date.toLocaleString();
  }
}

function formatDelta(
  current: number,
  previous: number | undefined,
  unit: string
): { text: string; color: string } | null {
  if (previous === undefined) {
    return null;
  }
  const diff = current - previous;
  if (diff === 0) {
    return { text: `0${unit}`, color: '#64748B' };
  }
  if (diff > 0) {
    return { text: `+${diff}${unit}`, color: '#16A34A' };
  }
  return { text: `${diff}${unit}`, color: '#DC2626' };
}

function parseLogsSnapshot(snapshot: DataSnapshot): PlotLog[] {
  if (!snapshot.exists()) {
    return [];
  }
  const raw = snapshot.val() as Record<string, Omit<PlotLog, 'id'>>;
  const list: PlotLog[] = Object.entries(raw).map(([id, value]) => ({
    id,
    status: value?.status ?? 'Perlu Perawatan',
    tinggi_cm: Number(value?.tinggi_cm ?? 0),
    tutupan_kanopi: Number(value?.tutupan_kanopi ?? 0),
    catatan: value?.catatan ?? '',
    tanggal: value?.tanggal ?? '',
  }));

  list.sort((a, b) => (a.tanggal || '').localeCompare(b.tanggal || ''));
  return list;
}

export default function DetailPlotScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    id?: string | string[];
    kode_plot?: string | string[];
    nama_lokasi?: string | string[];
  }>();

  const plotId = getSingleParam(params.id);
  const fallbackKode = getSingleParam(params.kode_plot);
  const fallbackLokasi = getSingleParam(params.nama_lokasi);

  const [plot, setPlot] = useState<Plot | null>(null);
  const [logs, setLogs] = useState<PlotLog[]>([]);
  const [loadingPlot, setLoadingPlot] = useState(true);
  const [loadingLogs, setLoadingLogs] = useState(true);

  useEffect(() => {
    if (!plotId) {
      setLoadingPlot(false);
      setLoadingLogs(false);
      return;
    }

    const plotRef = ref(db, `plots/${plotId}`);
    const logsRef = ref(db, `logs/${plotId}`);

    const unsubPlot = onValue(
      plotRef,
      (snapshot) => {
        if (snapshot.exists()) {
          const val = snapshot.val() as Omit<Plot, 'id'>;
          setPlot({
            id: plotId,
            kode_plot: val?.kode_plot ?? '',
            nama_lokasi: val?.nama_lokasi ?? '',
            jenis_vegetasi: val?.jenis_vegetasi ?? '',
            coordinates: val?.coordinates ?? '',
            accuration: val?.accuration ?? '',
            status: val?.status ?? 'Perlu Perawatan',
            tinggi_cm: Number(val?.tinggi_cm ?? 0),
            tutupan_kanopi: Number(val?.tutupan_kanopi ?? 0),
            catatan: val?.catatan ?? '',
            created_by: val?.created_by ?? '',
            updated_at: val?.updated_at ?? '',
            geometry_type: val?.geometry_type ?? 'Point',
            polygon_coords: Array.isArray(val?.polygon_coords)
              ? val.polygon_coords
              : undefined,
            area_m2:
              typeof val?.area_m2 === 'number' ? val.area_m2 : undefined,
          });
        } else {
          setPlot(null);
        }
        setLoadingPlot(false);
      },
      () => {
        setLoadingPlot(false);
        showAlert('Gagal Memuat Plot', 'Tidak dapat mengambil detail plot.');
      }
    );

    const unsubLogs = onValue(
      logsRef,
      (snapshot) => {
        setLogs(parseLogsSnapshot(snapshot));
        setLoadingLogs(false);
      },
      () => {
        setLoadingLogs(false);
      }
    );

    return () => {
      unsubPlot();
      unsubLogs();
    };
  }, [plotId]);

  const timelineItems = useMemo(() => {
    const withPrev = logs.map((entry, idx) => ({
      entry,
      prev: idx > 0 ? logs[idx - 1] : undefined,
    }));
    return withPrev.reverse();
  }, [logs]);

  const handleEdit = () => {
    if (!plot) {
      return;
    }
    router.push({
      pathname: '/formeditplot',
      params: {
        id: plot.id,
        kode_plot: plot.kode_plot,
        nama_lokasi: plot.nama_lokasi,
        jenis_vegetasi: plot.jenis_vegetasi,
        coordinates: plot.coordinates,
        accuration: plot.accuration,
        status: plot.status,
        tinggi_cm: String(plot.tinggi_cm),
        tutupan_kanopi: String(plot.tutupan_kanopi),
        catatan: plot.catatan,
        geometry_type: plot.geometry_type ?? 'Point',
        polygon_coords: plot.polygon_coords
          ? JSON.stringify(plot.polygon_coords)
          : '',
      },
    } as Href);
  };

  const isLoading = loadingPlot || loadingLogs;
  const plotBadge = plot ? getStatusBadgeStyle(plot.status) : null;

  return (
    <>
      <Stack.Screen
        options={{
          title: plot?.kode_plot
            ? `Riwayat · ${plot.kode_plot}`
            : 'Riwayat & Pertumbuhan Plot',
        }}
      />
      <ScrollView
        style={styles.root}
        contentContainerStyle={styles.scrollContent}
      >
        <View style={styles.container}>
          {isLoading ? (
            <View style={styles.centerBox}>
              <ActivityIndicator size="large" color={APPLE_COLORS.primary} />
              <Text style={styles.mutedText}>Memuat riwayat plot...</Text>
            </View>
          ) : !plot ? (
            <View style={styles.summaryCard}>
              <Text style={styles.plotCode}>
                {fallbackKode || 'Plot Tidak Ditemukan'}
              </Text>
              <Text style={styles.mutedText}>
                {fallbackLokasi || 'Data plot mungkin telah dihapus.'}
              </Text>
            </View>
          ) : (
            <>
              <LiquidMotionSheet visible slideOffset={14}>
                <View style={styles.summaryCard}>
                  <View style={styles.summaryHeader}>
                    <View style={styles.summaryTitleWrap}>
                      <Text style={styles.plotCode}>{plot.kode_plot}</Text>
                      {plotBadge && (
                        <View
                          style={[
                            styles.statusBadge,
                            { backgroundColor: plotBadge.bg },
                          ]}
                        >
                          <View
                            style={[
                              styles.statusDot,
                              { backgroundColor: plotBadge.color },
                            ]}
                          />
                          <Text
                            style={[
                              styles.statusBadgeText,
                              { color: plotBadge.color },
                            ]}
                          >
                            {plot.status}
                          </Text>
                        </View>
                      )}
                    </View>
                  </View>

                  <Text style={styles.plotLocation}>{plot.nama_lokasi}</Text>
                  <View style={styles.vegRow}>
                    <FontAwesome5
                      name="leaf"
                      size={11}
                      color={APPLE_COLORS.primary}
                    />
                    <Text style={styles.metaLine}>
                      {plot.jenis_vegetasi || '-'}
                    </Text>
                  </View>

                  <View style={styles.summaryMetricsRow}>
                    <View style={styles.summaryMetricBox}>
                      <Text style={styles.summaryMetricLabel}>Tinggi</Text>
                      <Text style={styles.summaryMetricValue}>
                        {plot.tinggi_cm} cm
                      </Text>
                    </View>
                    <View style={styles.metricDivider} />
                    <View style={styles.summaryMetricBox}>
                      <Text style={styles.summaryMetricLabel}>Kanopi</Text>
                      <Text style={styles.summaryMetricValue}>
                        {plot.tutupan_kanopi}%
                      </Text>
                    </View>
                    <View style={styles.metricDivider} />
                    <View style={styles.summaryMetricBoxWide}>
                      <Text style={styles.summaryMetricLabel}>Geometri</Text>
                      <Text
                        style={styles.summaryMetricValue}
                        numberOfLines={1}
                      >
                        {plot.geometry_type === 'Polygon'
                          ? `Poligon · ${formatArea(plot.area_m2)}`
                          : 'Titik (Point)'}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.quickActionsRow}>
                    <Pressable
                      style={({ pressed }) => [
                        styles.actionBtn,
                        styles.routeBtn,
                        getPressFeedbackStyle(pressed, 0.96),
                      ]}
                      onPress={() => openGoogleMapsRoute(plot.coordinates)}
                    >
                      <FontAwesome5
                        name="directions"
                        size={12}
                        color="#FFFFFF"
                      />
                      <Text style={styles.routeBtnText}>Rute Google Maps</Text>
                    </Pressable>

                    <Pressable
                      style={({ pressed }) => [
                        styles.actionBtn,
                        styles.editBtn,
                        getPressFeedbackStyle(pressed, 0.96),
                      ]}
                      onPress={handleEdit}
                    >
                      <FontAwesome5
                        name="edit"
                        size={12}
                        color={APPLE_COLORS.textPrimary}
                      />
                      <Text style={styles.editBtnText}>Edit</Text>
                    </Pressable>
                  </View>
                </View>
              </LiquidMotionSheet>

              <LiquidMotionSheet visible slideOffset={18}>
                <GrowthChart logs={logs} />
              </LiquidMotionSheet>

              <LiquidMotionSheet visible slideOffset={22}>
                <View style={styles.timelineCard}>
                  <View style={styles.timelineHeader}>
                    <Text style={styles.timelineTitle}>
                      Timeline Riwayat Perubahan ({logs.length})
                    </Text>
                    <Text style={styles.timelineOrderNote}>
                      Diurutkan dari terbaru
                    </Text>
                  </View>

                  {timelineItems.length === 0 ? (
                    <Text style={styles.mutedText}>
                      Belum ada catatan riwayat pada plot ini.
                    </Text>
                  ) : (
                    <View style={styles.timelineList}>
                      {timelineItems.map(({ entry, prev }, index) => {
                        const badge = getStatusBadgeStyle(entry.status);
                        const heightDelta = formatDelta(
                          entry.tinggi_cm,
                          prev?.tinggi_cm,
                          ' cm'
                        );
                        const canopyDelta = formatDelta(
                          entry.tutupan_kanopi,
                          prev?.tutupan_kanopi,
                          '%'
                        );

                        return (
                          <View
                            key={entry.id ?? `log-${index}`}
                            style={styles.timelineItem}
                          >
                            <View style={styles.timelineRail}>
                              <View
                                style={[
                                  styles.timelineDot,
                                  { backgroundColor: badge.color },
                                ]}
                              />
                              {index < timelineItems.length - 1 && (
                                <View style={styles.timelineLine} />
                              )}
                            </View>

                            <View style={styles.timelineBody}>
                              <View style={styles.timelineTopRow}>
                                <Text style={styles.timelineDate}>
                                  {formatDateTimeId(entry.tanggal)}
                                </Text>
                                <View
                                  style={[
                                    styles.statusBadge,
                                    { backgroundColor: badge.bg },
                                  ]}
                                >
                                  <View
                                    style={[
                                      styles.statusDot,
                                      { backgroundColor: badge.color },
                                    ]}
                                  />
                                  <Text
                                    style={[
                                      styles.statusBadgeText,
                                      { color: badge.color },
                                    ]}
                                  >
                                    {entry.status}
                                  </Text>
                                </View>
                              </View>

                              <View style={styles.metricsRow}>
                                <View style={styles.metricPill}>
                                  <Text style={styles.metricText}>
                                    Tinggi: {entry.tinggi_cm} cm
                                  </Text>
                                  {heightDelta && (
                                    <Text
                                      style={[
                                        styles.deltaText,
                                        { color: heightDelta.color },
                                      ]}
                                    >
                                      ({heightDelta.text})
                                    </Text>
                                  )}
                                </View>

                                <View style={styles.metricPill}>
                                  <Text style={styles.metricText}>
                                    Kanopi: {entry.tutupan_kanopi}%
                                  </Text>
                                  {canopyDelta && (
                                    <Text
                                      style={[
                                        styles.deltaText,
                                        { color: canopyDelta.color },
                                      ]}
                                    >
                                      ({canopyDelta.text})
                                    </Text>
                                  )}
                                </View>
                              </View>

                              {entry.catatan ? (
                                <Text style={styles.noteText}>
                                  {entry.catatan}
                                </Text>
                              ) : null}
                            </View>
                          </View>
                        );
                      })}
                    </View>
                  )}
                </View>
              </LiquidMotionSheet>
            </>
          )}
        </View>
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: APPLE_COLORS.canvas,
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 48,
    alignItems: 'center',
  },
  container: {
    width: '100%',
    maxWidth: 760,
    gap: 16,
  },
  centerBox: {
    paddingVertical: 56,
    alignItems: 'center',
    gap: 10,
  },
  mutedText: {
    fontSize: 13,
    color: APPLE_COLORS.textTertiary,
  },
  summaryCard: {
    backgroundColor: APPLE_COLORS.surface,
    borderRadius: 20,
    borderWidth: Platform.OS === 'web' ? 0 : 1,
    borderColor: APPLE_COLORS.borderSubtle,
    padding: 20,
    gap: 10,
    ...CARD_SHADOW,
  },
  summaryHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  summaryTitleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  plotCode: {
    fontSize: 22,
    fontWeight: '700',
    color: APPLE_COLORS.textPrimary,
    letterSpacing: -0.5,
  },
  plotLocation: {
    fontSize: 15,
    fontWeight: '600',
    color: APPLE_COLORS.textSecondary,
  },
  vegRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  metaLine: {
    fontSize: 13,
    fontWeight: '500',
    color: APPLE_COLORS.textPrimary,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
    gap: 5,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  statusBadgeText: {
    fontSize: 11,
    fontWeight: '600',
  },
  summaryMetricsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: APPLE_COLORS.surfaceMuted,
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 14,
    gap: 12,
    marginTop: 2,
  },
  summaryMetricBox: {
    minWidth: 72,
    gap: 2,
  },
  summaryMetricBoxWide: {
    flex: 1,
    gap: 2,
  },
  metricDivider: {
    width: StyleSheet.hairlineWidth,
    height: 28,
    backgroundColor: '#CBD5E1',
  },
  summaryMetricLabel: {
    fontSize: 11,
    color: APPLE_COLORS.textTertiary,
  },
  summaryMetricValue: {
    fontSize: 14,
    fontWeight: '700',
    color: APPLE_COLORS.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  quickActionsRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  actionBtn: {
    flex: 1,
    height: 42,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  routeBtn: {
    backgroundColor: APPLE_COLORS.primary,
  },
  routeBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '600',
  },
  editBtn: {
    backgroundColor: APPLE_COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: APPLE_COLORS.borderSubtle,
  },
  editBtnText: {
    color: APPLE_COLORS.textPrimary,
    fontSize: 13,
    fontWeight: '600',
  },
  timelineCard: {
    backgroundColor: APPLE_COLORS.surface,
    borderRadius: 20,
    borderWidth: Platform.OS === 'web' ? 0 : 1,
    borderColor: APPLE_COLORS.borderSubtle,
    padding: 20,
    gap: 16,
    ...CARD_SHADOW,
  },
  timelineHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  timelineTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: APPLE_COLORS.textPrimary,
    letterSpacing: -0.3,
  },
  timelineOrderNote: {
    fontSize: 11,
    color: APPLE_COLORS.textTertiary,
    fontWeight: '600',
  },
  timelineList: {
    gap: 4,
  },
  timelineItem: {
    flexDirection: 'row',
    gap: 12,
  },
  timelineRail: {
    alignItems: 'center',
    width: 16,
  },
  timelineDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginTop: 5,
  },
  timelineLine: {
    flex: 1,
    width: 2,
    backgroundColor: '#E2E8F0',
    marginTop: 5,
    marginBottom: 2,
  },
  timelineBody: {
    flex: 1,
    paddingBottom: 18,
    gap: 7,
  },
  timelineTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 6,
  },
  timelineDate: {
    fontSize: 12,
    fontWeight: '600',
    color: APPLE_COLORS.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  metricsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  metricPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: APPLE_COLORS.surfaceMuted,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
    gap: 4,
  },
  metricText: {
    fontSize: 12,
    fontWeight: '600',
    color: APPLE_COLORS.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  deltaText: {
    fontSize: 11,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  noteText: {
    fontSize: 13,
    lineHeight: 20,
    color: APPLE_COLORS.textSecondary,
  },
});