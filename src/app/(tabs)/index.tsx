import FontAwesome5 from '@expo/vector-icons/FontAwesome5';
import { useRouter, type Href } from 'expo-router';
import { signOut } from 'firebase/auth';
import { get, onValue, ref, type DataSnapshot } from 'firebase/database';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { auth, db } from '@/config/firebase';
import {
  APPLE_COLORS,
  APPLE_RADIUS,
  APPLE_TYPOGRAPHY,
  SYSTEM_FONT_STACK,
  getLiquidGlassStyle,
  getPressFeedbackStyle,
} from '@/constants/appleDesign';
import type { Plot } from '@/types/plot';
import {
  calculatePolygonAreaM2,
  formatArea,
  getGnssBadge,
  showAlert,
  showConfirm,
} from '@/utils/crossPlatform';
import { exportPlotsToGeoJson } from '@/utils/exportGeoJson';

function getAppleStatusMeta(status: Plot['status']) {
  if (status === 'Kritis') {
    return {
      color: APPLE_COLORS.critical,
      tint: APPLE_COLORS.criticalTint,
    };
  }
  if (status === 'Perlu Perawatan') {
    return {
      color: APPLE_COLORS.warning,
      tint: APPLE_COLORS.warningTint,
    };
  }
  return {
    color: APPLE_COLORS.success,
    tint: APPLE_COLORS.successTint,
  };
}

function formatUpdatedLabel(raw?: string): string {
  if (!raw) return 'Baru saja';
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return raw;
  return parsed.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function parseSnapshotToPlots(snapshot: DataSnapshot): Plot[] {
  if (!snapshot.exists()) {
    return [];
  }

  const raw = snapshot.val() as Record<string, Omit<Plot, 'id'>>;
  return Object.entries(raw).map(([id, value]) => ({
    id,
    kode_plot: value?.kode_plot ?? '',
    nama_lokasi: value?.nama_lokasi ?? '',
    jenis_vegetasi: value?.jenis_vegetasi ?? '',
    coordinates: value?.coordinates ?? '',
    accuration: value?.accuration ?? '',
    status: value?.status ?? 'Perlu Perawatan',
    tinggi_cm: Number(value?.tinggi_cm ?? 0),
    tutupan_kanopi: Number(value?.tutupan_kanopi ?? 0),
    catatan: value?.catatan ?? '',
    created_by: value?.created_by ?? '',
    updated_at: value?.updated_at ?? '',
    geometry_type: value?.geometry_type ?? 'Point',
    polygon_coords: Array.isArray(value?.polygon_coords)
      ? value.polygon_coords
      : undefined,
    area_m2: typeof value?.area_m2 === 'number' ? value.area_m2 : undefined,
  }));
}

export default function DashboardScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const isDesktop = width >= 768;

  const [plots, setPlots] = useState<Plot[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [exporting, setExporting] = useState(false);

  const userEmail = auth.currentUser?.email ?? 'Petugas Lapangan';

  useEffect(() => {
    const plotsRef = ref(db, 'plots');
    const unsubscribe = onValue(
      plotsRef,
      (snapshot) => {
        setPlots(parseSnapshotToPlots(snapshot));
        setLoading(false);
      },
      () => {
        setLoading(false);
        showAlert(
          'Gagal Memuat Data',
          'Tidak dapat mengambil ringkasan data plot dari server.'
        );
      }
    );

    return () => unsubscribe();
  }, []);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      const snapshot = await get(ref(db, 'plots'));
      setPlots(parseSnapshotToPlots(snapshot));
    } catch {
      showAlert('Gagal Memperbarui', 'Tidak dapat menyegarkan data dashboard.');
    } finally {
      setRefreshing(false);
    }
  }, []);

  const stats = useMemo(() => {
    let kritis = 0;
    let perluPerawatan = 0;
    let sehat = 0;
    let accSum = 0;
    let accCount = 0;
    let totalAreaM2 = 0;
    let polygonCount = 0;

    for (const plot of plots) {
      if (plot.status === 'Kritis') {
        kritis += 1;
      } else if (plot.status === 'Perlu Perawatan') {
        perluPerawatan += 1;
      } else if (plot.status === 'Sehat') {
        sehat += 1;
      }

      if (plot.geometry_type === 'Polygon') {
        polygonCount += 1;
        const area =
          typeof plot.area_m2 === 'number' && plot.area_m2 > 0
            ? plot.area_m2
            : Array.isArray(plot.polygon_coords)
              ? calculatePolygonAreaM2(plot.polygon_coords)
              : 0;
        totalAreaM2 += area;
      }

      const accVal = parseFloat(String(plot.accuration));
      if (!Number.isNaN(accVal) && Number.isFinite(accVal) && accVal >= 0) {
        accSum += accVal;
        accCount += 1;
      }
    }

    const total = plots.length;
    const pointCount = total - polygonCount;
    const avgAccuracy = accCount > 0 ? accSum / accCount : null;

    const pct = (value: number) =>
      total > 0 ? ((value / total) * 100).toFixed(1).replace(/\.0$/, '') : '0';

    let dominantText = 'Belum ada data plot.';
    if (total > 0) {
      if (sehat >= kritis && sehat >= perluPerawatan) {
        dominantText = 'Didominasi vegetasi sehat.';
      } else if (kritis >= perluPerawatan && kritis >= sehat) {
        dominantText = 'Prioritaskan plot berstatus kritis.';
      } else {
        dominantText = 'Mayoritas plot perlu perawatan berkala.';
      }
    }

    const recentPlots = [...plots]
      .sort((a, b) => {
        const ta = new Date(a.updated_at).getTime();
        const tb = new Date(b.updated_at).getTime();
        return (Number.isNaN(tb) ? 0 : tb) - (Number.isNaN(ta) ? 0 : ta);
      })
      .slice(0, 5);

    return {
      total,
      kritis,
      perluPerawatan,
      sehat,
      avgAccuracy,
      totalAreaM2,
      polygonCount,
      pointCount,
      kritisPct: pct(kritis),
      perluPct: pct(perluPerawatan),
      sehatPct: pct(sehat),
      dominantText,
      recentPlots,
    };
  }, [plots]);

  const avgGnssBadge =
    stats.avgAccuracy !== null ? getGnssBadge(stats.avgAccuracy) : null;

  const handleExportGeoJson = async () => {
    if (plots.length === 0) {
      showAlert(
        'Belum Ada Data',
        'Tambahkan minimal satu plot sebelum mengekspor GeoJSON.'
      );
      return;
    }

    setExporting(true);
    try {
      await exportPlotsToGeoJson(plots);
      showAlert(
        'Export Berhasil',
        Platform.OS === 'web'
          ? 'File reclaimtrack-plots.geojson berhasil diunduh.'
          : 'File reclaimtrack-plots.geojson siap dibagikan.'
      );
    } catch {
      showAlert(
        'Export Gagal',
        'Terjadi kesalahan saat membuat file GeoJSON.'
      );
    } finally {
      setExporting(false);
    }
  };

  const handleLogout = () => {
    showConfirm(
      'Keluar dari Akun',
      `Apakah Anda yakin ingin keluar dari akun ${userEmail}?`,
      async () => {
        try {
          await signOut(auth);
          router.replace('/login' as Href);
        } catch {
          showAlert('Gagal Keluar', 'Terjadi kesalahan saat logout.');
        }
      },
      'Keluar'
    );
  };

  if (loading) {
    return (
      <View style={styles.loadingState}>
        <ActivityIndicator size="large" color={APPLE_COLORS.primary} />
        <Text style={styles.loadingText}>Memuat ringkasan…</Text>
      </View>
    );
  }

  return (
    <View style={styles.ambientRoot}>
      <ScrollView
        style={styles.root}
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingTop: isDesktop ? 36 : Math.max(insets.top + 16, 20),
            paddingHorizontal: isDesktop ? 32 : 16,
            paddingBottom: isDesktop ? 116 : Math.max(insets.bottom + 104, 112),
          },
        ]}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            colors={[APPLE_COLORS.primary]}
            tintColor={APPLE_COLORS.primary}
          />
        }
      >
        <View style={styles.container}>
          {/* Header */}
          <View
            style={[
              styles.headerRow,
              isDesktop ? styles.headerRowDesktop : styles.headerRowMobile,
            ]}
          >
            <View style={styles.titleBlock}>
              <Text style={styles.appTitle}>ReclaimTrack</Text>
              <Text style={styles.userSubtitle} numberOfLines={1}>
                {userEmail}
              </Text>
            </View>

            <View
              style={[
                styles.headerActions,
                !isDesktop && styles.headerActionsMobile,
              ]}
            >
              <Pressable
                style={({ pressed }) => [
                  styles.primaryActionButton,
                  !isDesktop && styles.actionButtonFlex,
                  getPressFeedbackStyle(pressed, 0.97),
                ]}
                onPress={() => router.push('/forminputplot' as Href)}
              >
                <FontAwesome5 name="plus" size={11} color="#FFFFFF" />
                <Text style={styles.primaryActionText}>Tambah Plot</Text>
              </Pressable>

              <Pressable
                style={({ pressed }) => [
                  styles.glassActionButton,
                  getLiquidGlassStyle('chip'),
                  exporting && styles.disabled,
                  !exporting && getPressFeedbackStyle(pressed, 0.96),
                ]}
                onPress={handleExportGeoJson}
                disabled={exporting}
                accessibilityLabel="Export GeoJSON"
              >
                {exporting ? (
                  <ActivityIndicator
                    size="small"
                    color={APPLE_COLORS.textPrimary}
                  />
                ) : (
                  <>
                    <FontAwesome5
                      name="download"
                      size={12}
                      color={APPLE_COLORS.textPrimary}
                    />
                    <Text style={styles.glassActionText}>GeoJSON</Text>
                  </>
                )}
              </Pressable>

              <Pressable
                style={({ pressed }) => [
                  styles.logoutIconButton,
                  getLiquidGlassStyle('chip'),
                  getPressFeedbackStyle(pressed, 0.95),
                ]}
                onPress={handleLogout}
                accessibilityLabel="Keluar dari akun"
              >
                <FontAwesome5
                  name="sign-out-alt"
                  size={13}
                  color={APPLE_COLORS.critical}
                />
              </Pressable>
            </View>
          </View>

          {/* KPI Strip — Liquid Glass Sheet */}
          <View style={[styles.kpiStrip, getLiquidGlassStyle('sheet')]}>
            <View
              style={[
                styles.kpiGrid,
                isDesktop ? styles.kpiGridDesktop : styles.kpiGridMobile,
              ]}
            >
              <View
                style={[
                  styles.kpiCell,
                  isDesktop ? styles.kpiCellDesktop : styles.kpiCellMobile,
                ]}
              >
                <Text style={styles.kpiLabel}>Total Plot</Text>
                <Text style={styles.kpiValue}>{stats.total}</Text>
                <Text style={styles.kpiMeta}>
                  {stats.polygonCount} poligon · {stats.pointCount} titik
                </Text>
              </View>

              <View
                style={[
                  styles.kpiCell,
                  isDesktop
                    ? [styles.kpiCellDesktop, styles.kpiDividerLeft]
                    : [styles.kpiCellMobile, styles.kpiDividerLeft],
                ]}
              >
                <View style={styles.kpiLabelRow}>
                  <View
                    style={[
                      styles.statusDot,
                      { backgroundColor: APPLE_COLORS.critical },
                    ]}
                  />
                  <Text style={styles.kpiLabel}>Kritis</Text>
                </View>
                <Text style={styles.kpiValue}>{stats.kritis}</Text>
                <Text style={styles.kpiMeta}>{stats.kritisPct}%</Text>
              </View>

              <View
                style={[
                  styles.kpiCell,
                  isDesktop
                    ? [styles.kpiCellDesktop, styles.kpiDividerLeft]
                    : [styles.kpiCellMobile, styles.kpiDividerTop],
                ]}
              >
                <View style={styles.kpiLabelRow}>
                  <View
                    style={[
                      styles.statusDot,
                      { backgroundColor: APPLE_COLORS.warning },
                    ]}
                  />
                  <Text style={styles.kpiLabel}>Perlu Perawatan</Text>
                </View>
                <Text style={styles.kpiValue}>{stats.perluPerawatan}</Text>
                <Text style={styles.kpiMeta}>{stats.perluPct}%</Text>
              </View>

              <View
                style={[
                  styles.kpiCell,
                  isDesktop
                    ? [styles.kpiCellDesktop, styles.kpiDividerLeft]
                    : [
                      styles.kpiCellMobile,
                      styles.kpiDividerLeft,
                      styles.kpiDividerTop,
                    ],
                ]}
              >
                <View style={styles.kpiLabelRow}>
                  <View
                    style={[
                      styles.statusDot,
                      { backgroundColor: APPLE_COLORS.success },
                    ]}
                  />
                  <Text style={styles.kpiLabel}>Sehat</Text>
                </View>
                <Text style={styles.kpiValue}>{stats.sehat}</Text>
                <Text style={styles.kpiMeta}>{stats.sehatPct}%</Text>
              </View>
            </View>
          </View>

          {/* Analitik: Distribusi & Kualitas GNSS */}
          <View
            style={[
              styles.bentoRow,
              isDesktop ? styles.bentoRowDesktop : styles.bentoRowMobile,
            ]}
          >
            <View
              style={[
                styles.glassCard,
                isDesktop && styles.bentoLeft,
                getLiquidGlassStyle('sheet'),
              ]}
            >
              <View style={styles.cardHeaderInline}>
                <Text style={styles.sectionTitle}>Distribusi Status</Text>
                <Text style={styles.sectionMeta}>{stats.dominantText}</Text>
              </View>

              <View style={styles.progressTrack}>
                {stats.total === 0 ? (
                  <View style={styles.progressEmpty} />
                ) : (
                  <>
                    {stats.kritis > 0 && (
                      <View
                        style={[
                          styles.progressSegment,
                          {
                            flex: stats.kritis,
                            backgroundColor: APPLE_COLORS.critical,
                          },
                        ]}
                      />
                    )}
                    {stats.perluPerawatan > 0 && (
                      <View
                        style={[
                          styles.progressSegment,
                          {
                            flex: stats.perluPerawatan,
                            backgroundColor: APPLE_COLORS.warning,
                          },
                        ]}
                      />
                    )}
                    {stats.sehat > 0 && (
                      <View
                        style={[
                          styles.progressSegment,
                          {
                            flex: stats.sehat,
                            backgroundColor: APPLE_COLORS.success,
                          },
                        ]}
                      />
                    )}
                  </>
                )}
              </View>

              <View style={styles.legendRow}>
                <View style={styles.legendItem}>
                  <View
                    style={[
                      styles.legendDot,
                      { backgroundColor: APPLE_COLORS.critical },
                    ]}
                  />
                  <Text style={styles.legendText}>
                    Kritis {stats.kritisPct}%
                  </Text>
                </View>
                <View style={styles.legendItem}>
                  <View
                    style={[
                      styles.legendDot,
                      { backgroundColor: APPLE_COLORS.warning },
                    ]}
                  />
                  <Text style={styles.legendText}>
                    Perawatan {stats.perluPct}%
                  </Text>
                </View>
                <View style={styles.legendItem}>
                  <View
                    style={[
                      styles.legendDot,
                      { backgroundColor: APPLE_COLORS.success },
                    ]}
                  />
                  <Text style={styles.legendText}>Sehat {stats.sehatPct}%</Text>
                </View>
              </View>
            </View>

            <View
              style={[
                styles.glassCard,
                isDesktop && styles.bentoRight,
                getLiquidGlassStyle('sheet'),
              ]}
            >
              <Text style={styles.sectionTitle}>GNSS & Luas Poligon</Text>

              <View style={styles.dualMetricRow}>
                <View style={styles.metricCol}>
                  <Text style={styles.metricLabel}>Rata-rata akurasi</Text>
                  <View style={styles.metricValueRow}>
                    <Text style={styles.metricValue}>
                      {stats.avgAccuracy !== null
                        ? `${stats.avgAccuracy.toFixed(1)} m`
                        : '–'}
                    </Text>
                    {avgGnssBadge && (
                      <Text
                        style={[
                          styles.gnssLabelInline,
                          { color: avgGnssBadge.color },
                        ]}
                      >
                        {avgGnssBadge.label}
                      </Text>
                    )}
                  </View>
                </View>

                <View style={styles.metricVerticalDivider} />

                <View style={styles.metricCol}>
                  <Text style={styles.metricLabel}>Total luas terdigit</Text>
                  <Text style={styles.metricValue}>
                    {formatArea(stats.totalAreaM2)}
                  </Text>
                  <Text style={styles.metricCaption}>
                    {stats.polygonCount} plot poligon
                  </Text>
                </View>
              </View>
            </View>
          </View>

          {/* Aktivitas Terakhir */}
          <View style={[styles.glassCard, getLiquidGlassStyle('sheet')]}>
            <View style={styles.activityHeader}>
              <Text style={styles.sectionTitle}>Aktivitas Terakhir</Text>
              <Pressable
                onPress={() => router.push('/(tabs)/plots' as Href)}
                style={({ pressed }) => getPressFeedbackStyle(pressed, 0.96)}
                hitSlop={8}
              >
                <Text style={styles.seeAllText}>Lihat semua</Text>
              </Pressable>
            </View>

            {stats.recentPlots.length === 0 ? (
              <Text style={styles.emptyActivityText}>
                Belum ada plot tercatat. Tekan Tambah Plot untuk mulai.
              </Text>
            ) : (
              <View>
                {stats.recentPlots.map((plot, idx) => {
                  const statusMeta = getAppleStatusMeta(plot.status);
                  const areaValue =
                    typeof plot.area_m2 === 'number' && plot.area_m2 > 0
                      ? plot.area_m2
                      : Array.isArray(plot.polygon_coords)
                        ? calculatePolygonAreaM2(plot.polygon_coords)
                        : 0;
                  const geomLabel =
                    plot.geometry_type === 'Polygon'
                      ? `Poligon · ${formatArea(areaValue)}`
                      : 'Titik';

                  return (
                    <Pressable
                      key={plot.id}
                      onPress={() =>
                        router.push({
                          pathname: '/detailplot',
                          params: {
                            id: plot.id,
                            kode_plot: plot.kode_plot,
                            nama_lokasi: plot.nama_lokasi,
                          },
                        } as Href)
                      }
                      style={({ pressed }) => [
                        styles.activityRow,
                        idx > 0 && styles.activityRowBorder,
                        getPressFeedbackStyle(pressed, 0.99),
                      ]}
                    >
                      <View style={styles.activityLeft}>
                        <Text style={styles.activityTitle} numberOfLines={1}>
                          {plot.kode_plot || 'PLOT'} · {plot.nama_lokasi || '-'}
                        </Text>
                        <Text style={styles.activityMeta} numberOfLines={1}>
                          {geomLabel} · {formatUpdatedLabel(plot.updated_at)}
                        </Text>
                      </View>

                      <View style={styles.activityRight}>
                        <View
                          style={[
                            styles.statusDot,
                            { backgroundColor: statusMeta.color },
                          ]}
                        />
                        <Text
                          style={[
                            styles.activityStatus,
                            { color: statusMeta.color },
                          ]}
                        >
                          {plot.status}
                        </Text>
                        <FontAwesome5
                          name="chevron-right"
                          size={10}
                          color={APPLE_COLORS.textTertiary}
                        />
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            )}
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  ambientRoot: {
    flex: 1,
    backgroundColor: APPLE_COLORS.canvas,
    ...Platform.select({
      web: {
        backgroundImage:
          'radial-gradient(circle at 12% 10%, rgba(36, 138, 61, 0.14), transparent 42%), radial-gradient(circle at 88% 18%, rgba(0, 122, 255, 0.10), transparent 38%), radial-gradient(circle at 50% 90%, rgba(36, 138, 61, 0.08), transparent 45%)',
      } as object,
    }),
  },
  root: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  scrollContent: {
    alignItems: 'center',
  },
  container: {
    width: '100%',
    maxWidth: 1080,
    gap: 20,
  },
  loadingState: {
    flex: 1,
    backgroundColor: APPLE_COLORS.canvas,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  loadingText: {
    ...APPLE_TYPOGRAPHY.caption,
  },

  // Header
  headerRow: {
    gap: 14,
  },
  headerRowDesktop: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
  },
  headerRowMobile: {
    flexDirection: 'column',
  },
  titleBlock: {
    gap: 2,
    flexShrink: 1,
  },
  appTitle: {
    fontFamily: Platform.OS === 'web' ? SYSTEM_FONT_STACK : undefined,
    fontSize: 32,
    lineHeight: 36,
    fontWeight: '700',
    letterSpacing: -0.8,
    color: APPLE_COLORS.textPrimary,
  },
  userSubtitle: {
    ...APPLE_TYPOGRAPHY.caption,
    color: APPLE_COLORS.textSecondary,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerActionsMobile: {
    width: '100%',
  },
  actionButtonFlex: {
    flex: 1,
  },
  primaryActionButton: {
    height: 40,
    paddingHorizontal: 16,
    borderRadius: APPLE_RADIUS.pill,
    backgroundColor: APPLE_COLORS.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    ...Platform.select({
      web: {
        boxShadow: '0 6px 18px rgba(36, 138, 61, 0.28)',
      },
    }),
  },
  primaryActionText: {
    fontFamily: Platform.OS === 'web' ? SYSTEM_FONT_STACK : undefined,
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
    letterSpacing: -0.1,
  },
  glassActionButton: {
    height: 40,
    paddingHorizontal: 15,
    borderRadius: APPLE_RADIUS.pill,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  glassActionText: {
    fontFamily: Platform.OS === 'web' ? SYSTEM_FONT_STACK : undefined,
    color: APPLE_COLORS.textPrimary,
    fontSize: 14,
    fontWeight: '600',
    letterSpacing: -0.1,
  },
  logoutIconButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabled: {
    opacity: 0.55,
  },

  // Unified KPI Strip (Liquid Glass)
  kpiStrip: {
    borderRadius: APPLE_RADIUS.card,
    overflow: 'hidden',
  },
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  kpiGridDesktop: {
    flexWrap: 'nowrap',
  },
  kpiGridMobile: {
    flexWrap: 'wrap',
  },
  kpiCell: {
    paddingVertical: 18,
    paddingHorizontal: 20,
    gap: 4,
  },
  kpiCellDesktop: {
    flex: 1,
  },
  kpiCellMobile: {
    width: '50%',
  },
  kpiDividerLeft: {
    borderLeftWidth: StyleSheet.hairlineWidth,
    borderLeftColor: 'rgba(60, 60, 67, 0.14)',
  },
  kpiDividerTop: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(60, 60, 67, 0.14)',
  },
  kpiLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  kpiLabel: {
    fontFamily: Platform.OS === 'web' ? SYSTEM_FONT_STACK : undefined,
    fontSize: 12,
    fontWeight: '600',
    color: APPLE_COLORS.textSecondary,
    letterSpacing: 0.1,
  },
  kpiValue: {
    fontFamily: Platform.OS === 'web' ? SYSTEM_FONT_STACK : undefined,
    fontSize: 30,
    lineHeight: 36,
    fontWeight: '700',
    letterSpacing: -0.6,
    fontVariant: ['tabular-nums'],
    color: APPLE_COLORS.textPrimary,
  },
  kpiMeta: {
    ...APPLE_TYPOGRAPHY.micro,
    color: APPLE_COLORS.textTertiary,
    fontVariant: ['tabular-nums'],
  },

  // Analytics Row (Liquid Glass)
  bentoRow: {
    gap: 16,
  },
  bentoRowDesktop: {
    flexDirection: 'row',
    alignItems: 'stretch',
  },
  bentoRowMobile: {
    flexDirection: 'column',
  },
  bentoLeft: {
    flex: 1.1,
  },
  bentoRight: {
    flex: 1,
  },
  glassCard: {
    borderRadius: APPLE_RADIUS.card,
    padding: 20,
    gap: 16,
  },
  cardHeaderInline: {
    gap: 2,
  },
  sectionTitle: {
    ...APPLE_TYPOGRAPHY.sectionHeader,
    fontSize: 17,
    letterSpacing: -0.3,
  },
  sectionMeta: {
    ...APPLE_TYPOGRAPHY.caption,
    color: APPLE_COLORS.textSecondary,
  },
  progressTrack: {
    flexDirection: 'row',
    height: 10,
    borderRadius: APPLE_RADIUS.pill,
    overflow: 'hidden',
    backgroundColor: 'rgba(120, 120, 128, 0.14)',
    gap: 2,
  },
  progressEmpty: {
    flex: 1,
    backgroundColor: 'rgba(120, 120, 128, 0.14)',
  },
  progressSegment: {
    height: '100%',
    borderRadius: 3,
  },
  legendRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 14,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  legendDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  legendText: {
    ...APPLE_TYPOGRAPHY.micro,
    color: APPLE_COLORS.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  dualMetricRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 18,
  },
  metricCol: {
    flex: 1,
    gap: 3,
  },
  metricVerticalDivider: {
    width: StyleSheet.hairlineWidth,
    alignSelf: 'stretch',
    backgroundColor: 'rgba(60, 60, 67, 0.14)',
  },
  metricLabel: {
    ...APPLE_TYPOGRAPHY.micro,
    color: APPLE_COLORS.textSecondary,
  },
  metricValueRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    flexWrap: 'wrap',
    gap: 6,
  },
  metricValue: {
    fontFamily: Platform.OS === 'web' ? SYSTEM_FONT_STACK : undefined,
    fontSize: 24,
    lineHeight: 30,
    fontWeight: '700',
    letterSpacing: -0.5,
    fontVariant: ['tabular-nums'],
    color: APPLE_COLORS.textPrimary,
  },
  gnssLabelInline: {
    fontFamily: Platform.OS === 'web' ? SYSTEM_FONT_STACK : undefined,
    fontSize: 12,
    fontWeight: '600',
  },
  metricCaption: {
    ...APPLE_TYPOGRAPHY.micro,
    color: APPLE_COLORS.textTertiary,
  },

  // Recent Activity
  activityHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  seeAllText: {
    fontFamily: Platform.OS === 'web' ? SYSTEM_FONT_STACK : undefined,
    fontSize: 14,
    fontWeight: '600',
    color: APPLE_COLORS.primary,
  },
  emptyActivityText: {
    ...APPLE_TYPOGRAPHY.caption,
    paddingVertical: 6,
  },
  activityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 13,
  },
  activityRowBorder: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(60, 60, 67, 0.14)',
  },
  activityLeft: {
    flex: 1,
    gap: 2,
  },
  activityTitle: {
    ...APPLE_TYPOGRAPHY.bodyMedium,
    fontSize: 14,
    lineHeight: 19,
  },
  activityMeta: {
    ...APPLE_TYPOGRAPHY.micro,
    color: APPLE_COLORS.textTertiary,
  },
  activityRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 0,
  },
  activityStatus: {
    fontFamily: Platform.OS === 'web' ? SYSTEM_FONT_STACK : undefined,
    fontSize: 12,
    fontWeight: '600',
  },
});