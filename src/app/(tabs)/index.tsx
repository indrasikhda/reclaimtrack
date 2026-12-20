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
  CARD_SHADOW,
  SYSTEM_FONT_STACK,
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
      icon: 'exclamation-circle' as const,
    };
  }
  if (status === 'Perlu Perawatan') {
    return {
      color: APPLE_COLORS.warning,
      tint: APPLE_COLORS.warningTint,
      icon: 'exclamation-triangle' as const,
    };
  }
  return {
    color: APPLE_COLORS.success,
    tint: APPLE_COLORS.successTint,
    icon: 'leaf' as const,
  };
}

function formatUpdatedLabel(raw?: string): string {
  if (!raw) return 'Baru ditambahkan';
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

    let dominantText = 'Belum ada data plot untuk dianalisis.';
    if (total > 0) {
      if (sehat >= kritis && sehat >= perluPerawatan) {
        dominantText = 'Kondisi vegetasi didominasi area sehat.';
      } else if (kritis >= perluPerawatan && kritis >= sehat) {
        dominantText = 'Prioritaskan penanganan pada plot berstatus kritis.';
      } else {
        dominantText = 'Sebagian besar plot membutuhkan perawatan berkala.';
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
        'Tambahkan minimal satu plot terlebih dahulu sebelum mengekspor GeoJSON.'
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
        <Text style={styles.loadingText}>Memuat ringkasan dashboard...</Text>
      </View>
    );
  }

  const kpiItems = [
    {
      key: 'total',
      label: 'Total Plot',
      value: stats.total,
      sub: `${stats.polygonCount} poligon · ${stats.pointCount} titik`,
      icon: 'layer-group' as const,
      iconColor: APPLE_COLORS.textSecondary,
      iconBg: APPLE_COLORS.searchBackground,
    },
    {
      key: 'kritis',
      label: 'Kritis',
      value: stats.kritis,
      sub: `${stats.kritisPct}% dari total`,
      icon: 'exclamation-circle' as const,
      iconColor: APPLE_COLORS.critical,
      iconBg: APPLE_COLORS.criticalTint,
    },
    {
      key: 'perlu',
      label: 'Perlu Perawatan',
      value: stats.perluPerawatan,
      sub: `${stats.perluPct}% dari total`,
      icon: 'exclamation-triangle' as const,
      iconColor: APPLE_COLORS.warning,
      iconBg: APPLE_COLORS.warningTint,
    },
    {
      key: 'sehat',
      label: 'Sehat',
      value: stats.sehat,
      sub: `${stats.sehatPct}% dari total`,
      icon: 'leaf' as const,
      iconColor: APPLE_COLORS.success,
      iconBg: APPLE_COLORS.successTint,
    },
  ];

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={[
        styles.scrollContent,
        {
          paddingTop: isDesktop ? 32 : Math.max(insets.top + 16, 20),
          paddingHorizontal: isDesktop ? 28 : 16,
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
        {/* Row 1: Hero Header & Quick Actions */}
        <View
          style={[
            styles.headerRow,
            isDesktop ? styles.headerRowDesktop : styles.headerRowMobile,
          ]}
        >
          <View style={styles.brandGroup}>
            <View style={[styles.brandIcon, CARD_SHADOW]}>
              <FontAwesome5
                name="seedling"
                size={24}
                color={APPLE_COLORS.primary}
              />
            </View>
            <View style={styles.brandTextWrap}>
              <Text style={styles.appTitle}>ReclaimTrack</Text>
              <Text style={styles.appSubtitle}>
                Monitoring Titik Rehabilitasi & Kesehatan Vegetasi
              </Text>
              <View style={styles.userPill}>
                <FontAwesome5
                  name="user"
                  size={10}
                  color={APPLE_COLORS.textSecondary}
                />
                <Text style={styles.userEmailText} numberOfLines={1}>
                  {userEmail}
                </Text>
              </View>
            </View>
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
                getPressFeedbackStyle(pressed),
              ]}
              onPress={() => router.push('/forminputplot' as Href)}
            >
              <FontAwesome5 name="plus" size={12} color="#FFFFFF" />
              <Text style={styles.primaryActionText}>Tambah Plot Baru</Text>
            </Pressable>

            <Pressable
              style={({ pressed }) => [
                styles.secondaryActionButton,
                CARD_SHADOW,
                exporting && styles.disabled,
                !exporting && getPressFeedbackStyle(pressed),
              ]}
              onPress={handleExportGeoJson}
              disabled={exporting}
            >
              {exporting ? (
                <ActivityIndicator size="small" color={APPLE_COLORS.textPrimary} />
              ) : (
                <>
                  <FontAwesome5
                    name="file-export"
                    size={12}
                    color={APPLE_COLORS.textPrimary}
                  />
                  <Text style={styles.secondaryActionText}>Export GeoJSON</Text>
                </>
              )}
            </Pressable>

            <Pressable
              style={({ pressed }) => [
                styles.logoutButton,
                getPressFeedbackStyle(pressed),
              ]}
              onPress={handleLogout}
            >
              <FontAwesome5
                name="sign-out-alt"
                size={12}
                color={APPLE_COLORS.critical}
              />
              <Text style={styles.logoutButtonText}>Keluar</Text>
            </Pressable>
          </View>
        </View>

        {/* Row 2: 4-Column Bento KPI Grid */}
        <View
          style={[
            styles.statsGrid,
            isDesktop ? styles.statsGridDesktop : styles.statsGridMobile,
          ]}
        >
          {kpiItems.map((item) => (
            <View
              key={item.key}
              style={[
                styles.statCard,
                isDesktop ? styles.statCardDesktop : styles.statCardMobile,
                CARD_SHADOW,
              ]}
            >
              <View style={styles.statTextColumn}>
                <Text style={styles.statLabel} numberOfLines={1}>
                  {item.label}
                </Text>
                <Text style={styles.statValue}>{item.value}</Text>
                <Text style={styles.statSub} numberOfLines={1}>
                  {item.sub}
                </Text>
              </View>

              <View
                style={[styles.statIconWrap, { backgroundColor: item.iconBg }]}
              >
                <FontAwesome5
                  name={item.icon}
                  size={15}
                  color={item.iconColor}
                />
              </View>
            </View>
          ))}
        </View>

        {/* Row 3: 2-Column Bento Analytics */}
        <View
          style={[
            styles.bentoRow,
            isDesktop ? styles.bentoRowDesktop : styles.bentoRowMobile,
          ]}
        >
          {/* Left: Distribution */}
          <View
            style={[
              styles.card,
              isDesktop && styles.bentoLeft,
              CARD_SHADOW,
            ]}
          >
            <Text style={styles.sectionTitle}>Distribusi Status Vegetasi</Text>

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
                  Kritis: {stats.kritis} ({stats.kritisPct}%)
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
                  Perlu Perawatan: {stats.perluPerawatan} ({stats.perluPct}%)
                </Text>
              </View>
              <View style={styles.legendItem}>
                <View
                  style={[
                    styles.legendDot,
                    { backgroundColor: APPLE_COLORS.success },
                  ]}
                />
                <Text style={styles.legendText}>
                  Sehat: {stats.sehat} ({stats.sehatPct}%)
                </Text>
              </View>
            </View>

            <Text style={styles.dominantCaption}>{stats.dominantText}</Text>
          </View>

          {/* Right: GNSS & Polygon Area */}
          <View
            style={[
              styles.card,
              isDesktop && styles.bentoRight,
              CARD_SHADOW,
            ]}
          >
            <Text style={styles.sectionTitle}>Kualitas GNSS & Area Poligon</Text>

            <View style={styles.metricBlock}>
              <View style={styles.metricTextWrap}>
                <Text style={styles.metricLabel}>Rata-Rata Akurasi GNSS</Text>
                <Text style={styles.metricValue}>
                  {stats.avgAccuracy !== null
                    ? `${stats.avgAccuracy.toFixed(1)} m`
                    : '-'}
                </Text>
              </View>

              {avgGnssBadge && (
                <View
                  style={[
                    styles.gnssBadge,
                    { backgroundColor: avgGnssBadge.backgroundColor },
                  ]}
                >
                  <FontAwesome5
                    name="satellite-dish"
                    size={11}
                    color={avgGnssBadge.color}
                  />
                  <Text
                    style={[styles.gnssBadgeText, { color: avgGnssBadge.color }]}
                  >
                    {avgGnssBadge.label}
                  </Text>
                </View>
              )}
            </View>

            <View style={styles.hairlineDivider} />

            <View style={styles.metricTextWrap}>
              <Text style={styles.metricLabel}>Total Luas Area Poligon</Text>
              <Text style={styles.metricValue}>
                {formatArea(stats.totalAreaM2)}
              </Text>
              <Text style={styles.metricCaption}>
                Akumulasi dari {stats.polygonCount} plot bertipe poligon terdigit
              </Text>
            </View>
          </View>
        </View>

        {/* Row 4: Recent Plot Activity */}
        <View style={[styles.card, CARD_SHADOW]}>
          <View style={styles.activityHeader}>
            <Text style={styles.sectionTitle}>Aktivitas Plot Terakhir</Text>
            <Pressable
              onPress={() => router.push('/(tabs)/plots' as Href)}
              style={({ pressed }) => getPressFeedbackStyle(pressed, 0.96)}
            >
              <Text style={styles.seeAllText}>Lihat Semua</Text>
            </Pressable>
          </View>

          {stats.recentPlots.length === 0 ? (
            <Text style={styles.emptyActivityText}>
              Belum ada plot tercatat. Tekan "Tambah Plot Baru" untuk mulai
              mendata lapangan.
            </Text>
          ) : (
            <View style={styles.activityList}>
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
                        {geomLabel}
                      </Text>
                    </View>

                    <View style={styles.activityRight}>
                      <Text
                        style={[
                          styles.activityStatus,
                          { color: statusMeta.color },
                        ]}
                      >
                        {plot.status}
                      </Text>
                      <Text style={styles.activityDate}>
                        · {formatUpdatedLabel(plot.updated_at)}
                      </Text>
                      <FontAwesome5
                        name="chevron-right"
                        size={11}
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
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: APPLE_COLORS.canvas,
  },
  scrollContent: {
    alignItems: 'center',
  },
  container: {
    width: '100%',
    maxWidth: 1120,
    gap: 18,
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

  // Hero Header
  headerRow: {
    gap: 16,
    paddingVertical: 4,
  },
  headerRowDesktop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerRowMobile: {
    flexDirection: 'column',
  },
  brandGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    flexShrink: 1,
  },
  brandIcon: {
    width: 56,
    height: 56,
    borderRadius: 16,
    backgroundColor: APPLE_COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: Platform.OS === 'web' ? 0 : 1,
    borderColor: APPLE_COLORS.borderSubtle,
  },
  brandTextWrap: {
    flexShrink: 1,
    gap: 2,
  },
  appTitle: {
    fontFamily: Platform.OS === 'web' ? SYSTEM_FONT_STACK : undefined,
    fontSize: 28,
    lineHeight: 32,
    fontWeight: '700',
    letterSpacing: -0.6,
    color: APPLE_COLORS.textPrimary,
  },
  appSubtitle: {
    ...APPLE_TYPOGRAPHY.caption,
  },
  userPill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    marginTop: 4,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: APPLE_RADIUS.pill,
    backgroundColor: APPLE_COLORS.searchBackground,
    maxWidth: '100%',
  },
  userEmailText: {
    ...APPLE_TYPOGRAPHY.micro,
    color: APPLE_COLORS.textPrimary,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flexWrap: 'wrap',
  },
  headerActionsMobile: {
    width: '100%',
  },
  actionButtonFlex: {
    flex: 1,
  },
  primaryActionButton: {
    height: 42,
    paddingHorizontal: 16,
    borderRadius: APPLE_RADIUS.button,
    backgroundColor: APPLE_COLORS.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryActionText: {
    fontFamily: Platform.OS === 'web' ? SYSTEM_FONT_STACK : undefined,
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
    letterSpacing: -0.1,
  },
  secondaryActionButton: {
    height: 42,
    paddingHorizontal: 15,
    borderRadius: APPLE_RADIUS.button,
    backgroundColor: APPLE_COLORS.surface,
    borderWidth: Platform.OS === 'web' ? 0 : 1,
    borderColor: APPLE_COLORS.borderSubtle,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  secondaryActionText: {
    fontFamily: Platform.OS === 'web' ? SYSTEM_FONT_STACK : undefined,
    color: APPLE_COLORS.textPrimary,
    fontSize: 14,
    fontWeight: '600',
    letterSpacing: -0.1,
  },
  logoutButton: {
    height: 42,
    paddingHorizontal: 15,
    borderRadius: APPLE_RADIUS.button,
    backgroundColor: APPLE_COLORS.criticalTint,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  logoutButtonText: {
    fontFamily: Platform.OS === 'web' ? SYSTEM_FONT_STACK : undefined,
    color: APPLE_COLORS.critical,
    fontSize: 14,
    fontWeight: '600',
    letterSpacing: -0.1,
  },
  disabled: {
    opacity: 0.6,
  },

  // KPI Grid
  statsGrid: {
    flexDirection: 'row',
  },
  statsGridDesktop: {
    flexWrap: 'nowrap',
    gap: 16,
  },
  statsGridMobile: {
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 12,
  },
  statCard: {
    backgroundColor: APPLE_COLORS.surface,
    borderRadius: APPLE_RADIUS.card,
    padding: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    borderWidth: Platform.OS === 'web' ? 0 : 1,
    borderColor: APPLE_COLORS.borderSubtle,
  },
  statCardDesktop: {
    flex: 1,
  },
  statCardMobile: {
    width: '48.2%',
  },
  statTextColumn: {
    flex: 1,
    gap: 4,
  },
  statLabel: {
    ...APPLE_TYPOGRAPHY.caption,
    fontWeight: '600',
    color: APPLE_COLORS.textPrimary,
  },
  statValue: {
    ...APPLE_TYPOGRAPHY.kpi,
  },
  statSub: {
    ...APPLE_TYPOGRAPHY.micro,
    color: APPLE_COLORS.textSecondary,
  },
  statIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Bento Bottom Row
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
    flex: 1.15,
  },
  bentoRight: {
    flex: 1,
  },
  card: {
    backgroundColor: APPLE_COLORS.surface,
    borderRadius: APPLE_RADIUS.card,
    padding: 22,
    gap: 16,
    borderWidth: Platform.OS === 'web' ? 0 : 1,
    borderColor: APPLE_COLORS.borderSubtle,
  },
  sectionTitle: {
    ...APPLE_TYPOGRAPHY.sectionHeader,
  },
  progressTrack: {
    flexDirection: 'row',
    height: 18,
    borderRadius: APPLE_RADIUS.pill,
    overflow: 'hidden',
    backgroundColor: APPLE_COLORS.surfaceMuted,
    gap: 3,
  },
  progressEmpty: {
    flex: 1,
    backgroundColor: APPLE_COLORS.surfaceMuted,
  },
  progressSegment: {
    height: '100%',
    borderRadius: 4,
  },
  legendRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 16,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  legendDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
  },
  legendText: {
    ...APPLE_TYPOGRAPHY.micro,
    color: APPLE_COLORS.textPrimary,
  },
  dominantCaption: {
    ...APPLE_TYPOGRAPHY.caption,
  },
  metricBlock: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    flexWrap: 'wrap',
  },
  metricTextWrap: {
    gap: 3,
  },
  metricLabel: {
    ...APPLE_TYPOGRAPHY.caption,
    fontWeight: '500',
  },
  metricValue: {
    fontFamily: Platform.OS === 'web' ? SYSTEM_FONT_STACK : undefined,
    fontSize: 28,
    lineHeight: 34,
    fontWeight: '700',
    letterSpacing: -0.5,
    fontVariant: ['tabular-nums'],
    color: APPLE_COLORS.textPrimary,
  },
  metricCaption: {
    ...APPLE_TYPOGRAPHY.micro,
  },
  gnssBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: APPLE_RADIUS.pill,
    paddingHorizontal: 12,
    paddingVertical: 6,
    gap: 6,
  },
  gnssBadgeText: {
    fontFamily: Platform.OS === 'web' ? SYSTEM_FONT_STACK : undefined,
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 0.1,
  },
  hairlineDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: APPLE_COLORS.separator,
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
    paddingVertical: 8,
  },
  activityList: {
    gap: 0,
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
    borderTopColor: APPLE_COLORS.separator,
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
  activityDate: {
    ...APPLE_TYPOGRAPHY.micro,
  },
});