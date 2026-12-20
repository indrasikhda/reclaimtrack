import FontAwesome5 from '@expo/vector-icons/FontAwesome5';
import { useRouter, type Href } from 'expo-router';
import { get, onValue, ref, remove, type DataSnapshot } from 'firebase/database';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Platform,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
  type TextStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { db } from '@/config/firebase';
import {
  APPLE_COLORS,
  APPLE_RADIUS,
  APPLE_TYPOGRAPHY,
  CARD_SHADOW,
  FLOATING_SHADOW,
  SYSTEM_FONT_STACK,
  getActivePillStyle,
  getPressFeedbackStyle,
  getSegmentedTrackStyle,
} from '@/constants/appleDesign';
import type { Plot, PlotStatus } from '@/types/plot';
import {
  formatArea,
  getGnssBadge,
  openGoogleMapsRoute,
  showAlert,
  showConfirm,
} from '@/utils/crossPlatform';

type StatusFilter = 'Semua' | PlotStatus;

const STATUS_PRIORITY: Record<PlotStatus, number> = {
  Kritis: 0,
  'Perlu Perawatan': 1,
  Sehat: 2,
};

const FILTER_OPTIONS: StatusFilter[] = [
  'Semua',
  'Kritis',
  'Perlu Perawatan',
  'Sehat',
];

const APPLE_BLUE = '#007AFF';
const APPLE_BLUE_TINT = 'rgba(0, 122, 255, 0.12)';

interface PlotRow {
  id: string;
  items: Plot[];
}

function getAppleStatusMeta(status: PlotStatus) {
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

function parseSnapshotToPlots(snapshot: DataSnapshot): Plot[] {
  if (!snapshot.exists()) {
    return [];
  }

  const raw = snapshot.val() as Record<string, Omit<Plot, 'id'>>;
  const list: Plot[] = Object.entries(raw).map(([id, value]) => ({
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

  list.sort((a, b) => {
    const priorityDiff =
      (STATUS_PRIORITY[a.status] ?? 9) - (STATUS_PRIORITY[b.status] ?? 9);
    if (priorityDiff !== 0) {
      return priorityDiff;
    }
    return (b.updated_at || '').localeCompare(a.updated_at || '');
  });

  return list;
}

function formatUpdatedAt(isoString: string): string {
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

function chunkPlots(items: Plot[], size: number): PlotRow[] {
  const rows: PlotRow[] = [];
  for (let i = 0; i < items.length; i += size) {
    const slice = items.slice(i, i + size);
    rows.push({
      id: slice.map((p) => p.id).join('__'),
      items: slice,
    });
  }
  return rows;
}

export default function PlotsListScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const isDesktop = width >= 768;
  const isTwoColumn = width >= 860;

  const [plots, setPlots] = useState<Plot[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('Semua');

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
          'Tidak dapat mengambil data plot dari server.'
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
      showAlert('Gagal Memperbarui', 'Tidak dapat menyegarkan data plot.');
    } finally {
      setRefreshing(false);
    }
  }, []);

  const summary = useMemo(() => {
    let kritis = 0;
    let perluPerawatan = 0;
    let sehat = 0;
    let polygonCount = 0;

    for (const plot of plots) {
      if (plot.status === 'Kritis') {
        kritis += 1;
      } else if (plot.status === 'Perlu Perawatan') {
        perluPerawatan += 1;
      } else {
        sehat += 1;
      }
      if (plot.geometry_type === 'Polygon') {
        polygonCount += 1;
      }
    }

    const counts: Record<StatusFilter, number> = {
      Semua: plots.length,
      Kritis: kritis,
      'Perlu Perawatan': perluPerawatan,
      Sehat: sehat,
    };

    return {
      total: plots.length,
      polygonCount,
      pointCount: plots.length - polygonCount,
      counts,
    };
  }, [plots]);

  const rows = useMemo<PlotRow[]>(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = plots.filter((item) => {
      if (statusFilter !== 'Semua' && item.status !== statusFilter) {
        return false;
      }
      if (!q) {
        return true;
      }
      return (
        item.kode_plot.toLowerCase().includes(q) ||
        item.nama_lokasi.toLowerCase().includes(q) ||
        item.jenis_vegetasi.toLowerCase().includes(q)
      );
    });

    return chunkPlots(filtered, isTwoColumn ? 2 : 1);
  }, [plots, searchQuery, statusFilter, isTwoColumn]);

  const isFiltered = statusFilter !== 'Semua' || searchQuery.trim().length > 0;

  const handleDetail = (item: Plot) => {
    router.push({
      pathname: '/detailplot',
      params: {
        id: item.id,
        kode_plot: item.kode_plot,
        nama_lokasi: item.nama_lokasi,
      },
    } as Href);
  };

  const handleEdit = (item: Plot) => {
    router.push({
      pathname: '/formeditplot',
      params: {
        id: item.id,
        kode_plot: item.kode_plot,
        nama_lokasi: item.nama_lokasi,
        jenis_vegetasi: item.jenis_vegetasi,
        coordinates: item.coordinates,
        accuration: item.accuration,
        status: item.status,
        tinggi_cm: String(item.tinggi_cm),
        tutupan_kanopi: String(item.tutupan_kanopi),
        catatan: item.catatan,
        geometry_type: item.geometry_type ?? 'Point',
        polygon_coords: item.polygon_coords
          ? JSON.stringify(item.polygon_coords)
          : '',
      },
    } as Href);
  };

  const handleDelete = (item: Plot) => {
    showConfirm(
      'Hapus Plot',
      `Yakin ingin menghapus plot ${item.kode_plot} (${item.nama_lokasi}) beserta riwayatnya?`,
      async () => {
        try {
          await Promise.all([
            remove(ref(db, `plots/${item.id}`)),
            remove(ref(db, `logs/${item.id}`)),
          ]);
        } catch {
          showAlert('Gagal Menghapus', 'Terjadi kesalahan saat menghapus plot.');
        }
      }
    );
  };

  const renderPlotCard = (item: Plot) => {
    const statusMeta = getAppleStatusMeta(item.status);
    const gnss = getGnssBadge(item.accuration);

    return (
      <View
        key={item.id}
        style={[
          styles.card,
          isTwoColumn && styles.cardGridItem,
          CARD_SHADOW,
        ]}
      >
        <View style={styles.cardBody}>
          <View style={styles.cardHeader}>
            <View style={styles.codeWrap}>
              <View style={styles.codeTitleRow}>
                <Text style={styles.plotCode} numberOfLines={1}>
                  {item.kode_plot || 'Tanpa Kode'}
                </Text>
                {item.geometry_type === 'Polygon' && (
                  <View style={styles.polygonBadge}>
                    <Text style={styles.polygonBadgeText}>
                      Poligon · {formatArea(item.area_m2)}
                    </Text>
                  </View>
                )}
              </View>
              <Text style={styles.plotLocation} numberOfLines={1}>
                {item.nama_lokasi || '-'}
              </Text>
            </View>

            <View
              style={[
                styles.statusBadge,
                { backgroundColor: statusMeta.tint },
              ]}
            >
              <View
                style={[styles.statusDot, { backgroundColor: statusMeta.color }]}
              />
              <Text style={[styles.statusText, { color: statusMeta.color }]}>
                {item.status}
              </Text>
            </View>
          </View>

          <View style={styles.metaRow}>
            <FontAwesome5 name="leaf" size={11} color={APPLE_COLORS.primary} />
            <Text style={styles.metaText} numberOfLines={1}>
              {item.jenis_vegetasi || '-'}
            </Text>
          </View>

          <View style={styles.coordsRow}>
            <View style={styles.coordsInfo}>
              <FontAwesome5
                name="map-pin"
                size={11}
                color={APPLE_COLORS.textTertiary}
              />
              <Text style={styles.coordsText} numberOfLines={1}>
                {item.coordinates || '-'}
              </Text>
            </View>
            <View
              style={[
                styles.gnssBadge,
                { backgroundColor: gnss.backgroundColor },
              ]}
            >
              <Text style={[styles.gnssText, { color: gnss.color }]}>
                {item.accuration
                  ? `${item.accuration} · ${gnss.label}`
                  : gnss.label}
              </Text>
            </View>
          </View>

          <View style={styles.metricsRow}>
            <View style={styles.metricBox}>
              <Text style={styles.metricLabel}>Tinggi</Text>
              <Text style={styles.metricValue}>{item.tinggi_cm} cm</Text>
            </View>
            <View style={styles.metricDivider} />
            <View style={styles.metricBox}>
              <Text style={styles.metricLabel}>Kanopi</Text>
              <Text style={styles.metricValue}>{item.tutupan_kanopi}%</Text>
            </View>
            <View style={styles.metricDivider} />
            <View style={styles.metricBoxWide}>
              <Text style={styles.metricLabel}>Diperbarui</Text>
              <Text style={styles.metricValueSmall} numberOfLines={1}>
                {formatUpdatedAt(item.updated_at)}
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.actionsRow}>
          <Pressable
            style={({ pressed }) => [
              styles.actionButton,
              styles.routeButton,
              getPressFeedbackStyle(pressed, 0.96),
            ]}
            onPress={() => openGoogleMapsRoute(item.coordinates)}
          >
            <FontAwesome5
              name="directions"
              size={12}
              color={APPLE_COLORS.primary}
            />
            <Text style={styles.routeButtonText}>Rute</Text>
          </Pressable>

          <Pressable
            style={({ pressed }) => [
              styles.actionButton,
              styles.historyButton,
              getPressFeedbackStyle(pressed, 0.96),
            ]}
            onPress={() => handleDetail(item)}
          >
            <FontAwesome5 name="history" size={11} color={APPLE_BLUE} />
            <Text style={styles.historyButtonText}>Riwayat</Text>
          </Pressable>

          <Pressable
            style={({ pressed }) => [
              styles.actionButton,
              styles.editButton,
              getPressFeedbackStyle(pressed, 0.96),
            ]}
            onPress={() => handleEdit(item)}
          >
            <FontAwesome5
              name="edit"
              size={11}
              color={APPLE_COLORS.textPrimary}
            />
            <Text style={styles.editButtonText}>Edit</Text>
          </Pressable>

          <Pressable
            style={({ pressed }) => [
              styles.actionButton,
              styles.deleteButton,
              getPressFeedbackStyle(pressed, 0.96),
            ]}
            onPress={() => handleDelete(item)}
          >
            <FontAwesome5
              name="trash-alt"
              size={11}
              color={APPLE_COLORS.critical}
            />
            <Text style={styles.deleteButtonText}>Hapus</Text>
          </Pressable>
        </View>
      </View>
    );
  };

  const renderRow = ({ item: row }: { item: PlotRow }) => {
    if (!isTwoColumn) {
      return renderPlotCard(row.items[0]);
    }

    return (
      <View style={styles.gridRow}>
        {row.items.map((plot) => renderPlotCard(plot))}
        {row.items.length === 1 && <View style={styles.cardSpacer} />}
      </View>
    );
  };

  const fabBottom = Math.max(insets.bottom, 12) + 76;

  return (
    <View style={styles.root}>
      <View
        style={[
          styles.centeredContainer,
          {
            paddingTop: isDesktop ? 32 : Math.max(insets.top + 16, 20),
            paddingHorizontal: isDesktop ? 28 : 16,
          },
        ]}
      >
        {/* Aligned Page Header */}
        <View style={styles.pageHeader}>
          <View style={styles.pageTitleWrap}>
            <Text style={styles.pageTitle}>Daftar Plot</Text>
            <Text style={styles.pageSubtitle}>
              {summary.total} plot tercatat · {summary.polygonCount} poligon ·{' '}
              {summary.pointCount} titik
            </Text>
          </View>

          {isDesktop && (
            <Pressable
              style={({ pressed }) => [
                styles.primaryActionButton,
                getPressFeedbackStyle(pressed),
              ]}
              onPress={() => router.push('/forminputplot' as Href)}
            >
              <FontAwesome5 name="plus" size={12} color="#FFFFFF" />
              <Text style={styles.primaryActionText}>Tambah Plot Baru</Text>
            </Pressable>
          )}
        </View>

        {/* Full-Width Balanced Toolbar */}
        <View
          style={[
            styles.toolbar,
            isDesktop ? styles.toolbarDesktop : styles.toolbarMobile,
          ]}
        >
          <View
            style={[
              styles.searchWrapper,
              isDesktop && styles.searchWrapperDesktop,
            ]}
          >
            <FontAwesome5
              name="search"
              size={13}
              color={APPLE_COLORS.searchPlaceholder}
            />
            <TextInput
              style={[
                styles.searchInput,
                Platform.OS === 'web' &&
                  ({ outlineStyle: 'none' } as unknown as TextStyle),
              ]}
              placeholder="Cari kode plot, lokasi, atau vegetasi..."
              placeholderTextColor={APPLE_COLORS.searchPlaceholder}
              value={searchQuery}
              onChangeText={setSearchQuery}
              autoCapitalize="none"
              clearButtonMode="while-editing"
            />
            {searchQuery.length > 0 && (
              <Pressable
                onPress={() => setSearchQuery('')}
                hitSlop={8}
                style={({ pressed }) => getPressFeedbackStyle(pressed, 0.9)}
              >
                <FontAwesome5
                  name="times-circle"
                  size={15}
                  color={APPLE_COLORS.textTertiary}
                />
              </Pressable>
            )}
          </View>

          <View
            style={[
              styles.segmentedTrack,
              getSegmentedTrackStyle(),
              !isDesktop && styles.segmentedTrackMobile,
            ]}
          >
            {FILTER_OPTIONS.map((option) => {
              const active = statusFilter === option;
              const shortLabel =
                option === 'Perlu Perawatan' && !isDesktop
                  ? 'Perawatan'
                  : option;
              const count = summary.counts[option];

              return (
                <Pressable
                  key={option}
                  onPress={() => setStatusFilter(option)}
                  style={({ pressed }) => [
                    styles.segmentedItem,
                    !isDesktop && styles.segmentedItemMobile,
                    active && getActivePillStyle(),
                    getPressFeedbackStyle(pressed, 0.96),
                  ]}
                >
                  <Text
                    numberOfLines={1}
                    style={[
                      styles.segmentedText,
                      active && styles.segmentedTextActive,
                    ]}
                  >
                    {shortLabel}
                  </Text>
                  {isDesktop && (
                    <Text
                      style={[
                        styles.segmentedCount,
                        active && styles.segmentedCountActive,
                      ]}
                    >
                      {count}
                    </Text>
                  )}
                </Pressable>
              );
            })}
          </View>
        </View>

        {loading ? (
          <View style={styles.centerState}>
            <ActivityIndicator size="large" color={APPLE_COLORS.primary} />
            <Text style={styles.stateSubtitle}>Memuat daftar plot...</Text>
          </View>
        ) : (
          <FlatList<PlotRow>
            data={rows}
            keyExtractor={(row) => row.id}
            renderItem={renderRow}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={[
              styles.listContent,
              {
                paddingBottom: isDesktop
                  ? 116
                  : Math.max(insets.bottom + 156, 168),
              },
              rows.length === 0 && styles.emptyListContent,
            ]}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={handleRefresh}
                colors={[APPLE_COLORS.primary]}
                tintColor={APPLE_COLORS.primary}
              />
            }
            ListEmptyComponent={
              <View style={[styles.emptyCard, CARD_SHADOW]}>
                <View style={styles.emptyIconWrap}>
                  <FontAwesome5
                    name="clipboard-list"
                    size={26}
                    color={APPLE_COLORS.textSecondary}
                  />
                </View>
                <Text style={styles.emptyTitle}>
                  {isFiltered ? 'Plot Tidak Ditemukan' : 'Belum Ada Data Plot'}
                </Text>
                <Text style={styles.stateSubtitle}>
                  {isFiltered
                    ? 'Coba ubah filter status atau kata kunci pencarian.'
                    : 'Tekan tombol Tambah Plot Baru untuk menambahkan titik atau poligon monitoring pertama.'}
                </Text>
              </View>
            }
          />
        )}
      </View>

      {!isDesktop && (
        <Pressable
          style={({ pressed }) => [
            styles.fab,
            FLOATING_SHADOW,
            { bottom: fabBottom, right: 20 },
            getPressFeedbackStyle(pressed, 0.94),
          ]}
          onPress={() => router.push('/forminputplot' as Href)}
          accessibilityLabel="Tambah Plot Baru"
        >
          <FontAwesome5 name="plus" size={19} color="#FFFFFF" />
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: APPLE_COLORS.canvas,
  },
  centeredContainer: {
    flex: 1,
    width: '100%',
    maxWidth: 1120,
    alignSelf: 'center',
  },

  // Aligned Page Header
  pageHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 16,
    marginBottom: 18,
  },
  pageTitleWrap: {
    flex: 1,
    gap: 3,
  },
  pageTitle: {
    fontFamily: Platform.OS === 'web' ? SYSTEM_FONT_STACK : undefined,
    fontSize: 28,
    lineHeight: 32,
    fontWeight: '700',
    letterSpacing: -0.6,
    color: APPLE_COLORS.textPrimary,
  },
  pageSubtitle: {
    ...APPLE_TYPOGRAPHY.caption,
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

  // Toolbar: Balanced Search + Segmented Control
  toolbar: {
    marginBottom: 18,
    gap: 12,
  },
  toolbarDesktop: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  toolbarMobile: {
    flexDirection: 'column',
  },
  searchWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: APPLE_COLORS.searchBackground,
    borderRadius: APPLE_RADIUS.control,
    paddingHorizontal: 13,
    height: 42,
    gap: 9,
  },
  searchWrapperDesktop: {
    flex: 1,
    minWidth: 0,
  },
  searchInput: {
    flex: 1,
    minWidth: 0,
    height: '100%',
    fontFamily: Platform.OS === 'web' ? SYSTEM_FONT_STACK : undefined,
    fontSize: 14,
    color: APPLE_COLORS.searchText,
  },
  segmentedTrack: {
    height: 42,
    flexShrink: 0,
  },
  segmentedTrackMobile: {
    width: '100%',
  },
  segmentedItem: {
    flexDirection: 'row',
    height: 36,
    paddingHorizontal: 14,
    borderRadius: APPLE_RADIUS.control - 3,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  segmentedItemMobile: {
    flex: 1,
    paddingHorizontal: 6,
  },
  segmentedText: {
    fontFamily: Platform.OS === 'web' ? SYSTEM_FONT_STACK : undefined,
    fontSize: 13,
    fontWeight: '500',
    color: APPLE_COLORS.textSecondary,
    letterSpacing: -0.05,
  },
  segmentedTextActive: {
    fontWeight: '600',
    color: APPLE_COLORS.textPrimary,
  },
  segmentedCount: {
    fontFamily: Platform.OS === 'web' ? SYSTEM_FONT_STACK : undefined,
    fontSize: 11,
    fontWeight: '600',
    color: APPLE_COLORS.textTertiary,
    fontVariant: ['tabular-nums'],
  },
  segmentedCountActive: {
    color: APPLE_COLORS.primary,
  },

  // List & Grid
  listContent: {
    paddingTop: 2,
  },
  emptyListContent: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  gridRow: {
    flexDirection: 'row',
    gap: 16,
    marginBottom: 16,
    alignItems: 'stretch',
  },
  cardSpacer: {
    flex: 1,
  },
  centerState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    padding: 24,
  },
  emptyCard: {
    backgroundColor: APPLE_COLORS.surface,
    borderRadius: APPLE_RADIUS.card,
    borderWidth: Platform.OS === 'web' ? 0 : 1,
    borderColor: APPLE_COLORS.borderSubtle,
    padding: 36,
    alignItems: 'center',
    gap: 10,
    maxWidth: 460,
    alignSelf: 'center',
    width: '100%',
  },
  emptyIconWrap: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: APPLE_COLORS.searchBackground,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  emptyTitle: {
    ...APPLE_TYPOGRAPHY.sectionHeader,
    fontSize: 18,
  },
  stateSubtitle: {
    ...APPLE_TYPOGRAPHY.caption,
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
  },

  // Plot Card
  card: {
    backgroundColor: APPLE_COLORS.surface,
    borderRadius: APPLE_RADIUS.card,
    borderWidth: Platform.OS === 'web' ? 0 : 1,
    borderColor: APPLE_COLORS.borderSubtle,
    padding: 20,
    marginBottom: 14,
    justifyContent: 'space-between',
    gap: 16,
  },
  cardGridItem: {
    flex: 1,
    marginBottom: 0,
  },
  cardBody: {
    gap: 12,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 12,
  },
  codeWrap: {
    flex: 1,
    gap: 3,
  },
  codeTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  plotCode: {
    fontFamily: Platform.OS === 'web' ? SYSTEM_FONT_STACK : undefined,
    fontSize: 18,
    lineHeight: 22,
    fontWeight: '700',
    color: APPLE_COLORS.textPrimary,
    letterSpacing: -0.4,
  },
  polygonBadge: {
    backgroundColor: APPLE_COLORS.primaryTint,
    borderRadius: APPLE_RADIUS.pill,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  polygonBadgeText: {
    fontFamily: Platform.OS === 'web' ? SYSTEM_FONT_STACK : undefined,
    fontSize: 11,
    fontWeight: '600',
    color: APPLE_COLORS.primary,
    letterSpacing: 0.1,
  },
  plotLocation: {
    ...APPLE_TYPOGRAPHY.caption,
    fontSize: 14,
    color: APPLE_COLORS.textSecondary,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: APPLE_RADIUS.pill,
    paddingHorizontal: 10,
    paddingVertical: 5,
    gap: 6,
    flexShrink: 0,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  statusText: {
    fontFamily: Platform.OS === 'web' ? SYSTEM_FONT_STACK : undefined,
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 0.05,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  metaText: {
    ...APPLE_TYPOGRAPHY.caption,
    fontWeight: '500',
    color: APPLE_COLORS.textPrimary,
    flex: 1,
  },
  coordsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  coordsInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 1,
  },
  coordsText: {
    ...APPLE_TYPOGRAPHY.micro,
    fontVariant: ['tabular-nums'],
    flexShrink: 1,
  },
  gnssBadge: {
    borderRadius: APPLE_RADIUS.pill,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  gnssText: {
    fontFamily: Platform.OS === 'web' ? SYSTEM_FONT_STACK : undefined,
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 0.1,
  },

  // Recessed Metrics
  metricsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: APPLE_COLORS.surfaceMuted,
    borderRadius: 14,
    paddingVertical: 11,
    paddingHorizontal: 14,
    gap: 12,
  },
  metricBox: {
    minWidth: 68,
    gap: 2,
  },
  metricBoxWide: {
    flex: 1,
    gap: 2,
  },
  metricDivider: {
    width: StyleSheet.hairlineWidth,
    height: 26,
    backgroundColor: APPLE_COLORS.separator,
  },
  metricLabel: {
    ...APPLE_TYPOGRAPHY.micro,
    fontSize: 11,
    color: APPLE_COLORS.textTertiary,
  },
  metricValue: {
    fontFamily: Platform.OS === 'web' ? SYSTEM_FONT_STACK : undefined,
    fontSize: 14,
    fontWeight: '700',
    color: APPLE_COLORS.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  metricValueSmall: {
    fontFamily: Platform.OS === 'web' ? SYSTEM_FONT_STACK : undefined,
    fontSize: 12,
    fontWeight: '600',
    color: APPLE_COLORS.textPrimary,
  },

  // Apple Tinted Action Pills
  actionsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 36,
    borderRadius: 11,
    gap: 5,
  },
  routeButton: {
    backgroundColor: APPLE_COLORS.primaryTint,
  },
  routeButtonText: {
    fontFamily: Platform.OS === 'web' ? SYSTEM_FONT_STACK : undefined,
    fontSize: 12,
    fontWeight: '600',
    color: APPLE_COLORS.primary,
  },
  historyButton: {
    backgroundColor: APPLE_BLUE_TINT,
  },
  historyButtonText: {
    fontFamily: Platform.OS === 'web' ? SYSTEM_FONT_STACK : undefined,
    fontSize: 12,
    fontWeight: '600',
    color: APPLE_BLUE,
  },
  editButton: {
    backgroundColor: APPLE_COLORS.searchBackground,
  },
  editButtonText: {
    fontFamily: Platform.OS === 'web' ? SYSTEM_FONT_STACK : undefined,
    fontSize: 12,
    fontWeight: '600',
    color: APPLE_COLORS.textPrimary,
  },
  deleteButton: {
    backgroundColor: APPLE_COLORS.criticalTint,
  },
  deleteButtonText: {
    fontFamily: Platform.OS === 'web' ? SYSTEM_FONT_STACK : undefined,
    fontSize: 12,
    fontWeight: '600',
    color: APPLE_COLORS.critical,
  },

  // Floating Action Button (mobile only)
  fab: {
    position: 'absolute',
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: APPLE_COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
});