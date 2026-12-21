import FontAwesome5 from '@expo/vector-icons/FontAwesome5';
import { useRouter, type Href } from 'expo-router';
import { onValue, ref, type DataSnapshot } from 'firebase/database';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { LiquidMotionSheet } from '@/components/LiquidMotionSheet';
import PlotMap from '@/components/PlotMap';
import { db } from '@/config/firebase';
import {
  APPLE_COLORS,
  APPLE_RADIUS,
  APPLE_TYPOGRAPHY,
  FLOATING_SHADOW,
  SYSTEM_FONT_STACK,
  getActivePillStyle,
  getLiquidGlassStyle,
  getPressFeedbackStyle,
  getSegmentedTrackStyle,
} from '@/constants/appleDesign';
import type {
  CoordPoint,
  GeometryType,
  Plot,
  PlotStatus,
} from '@/types/plot';
import {
  calculatePolygonAreaM2,
  formatArea,
  getPolygonCentroid,
  openGoogleMapsRoute,
  showAlert,
} from '@/utils/crossPlatform';

type FilterOption = 'Semua' | PlotStatus;

const FILTER_OPTIONS: FilterOption[] = [
  'Semua',
  'Kritis',
  'Perlu Perawatan',
  'Sehat',
];

const APPLE_BLUE = '#007AFF';
const APPLE_BLUE_TINT = 'rgba(0, 122, 255, 0.12)';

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
    area_m2:
      typeof value?.area_m2 === 'number' ? value.area_m2 : undefined,
  }));
}

export default function PetaScreen() {
  const router = useRouter();
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  const isPhone = windowWidth < 600;
  const isTablet = windowWidth >= 600 && windowWidth < 960;
  const isDesktop = Platform.OS === 'web' && windowWidth >= 960;

  const [plots, setPlots] = useState<Plot[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeFilter, setActiveFilter] = useState<FilterOption>('Semua');
  const [selectedPlot, setSelectedPlot] = useState<Plot | null>(null);
  const [focusedPlot, setFocusedPlot] = useState<Plot | null>(null);
  const [focusTrigger, setFocusTrigger] = useState(0);
  const [isObjectListOpen, setIsObjectListOpen] = useState(false);

  const [isDigitizing, setIsDigitizing] = useState(false);
  const [digitizeMode, setDigitizeMode] = useState<GeometryType>('Polygon');
  const [draftPoint, setDraftPoint] = useState<CoordPoint | null>(null);
  const [draftPolygon, setDraftPolygon] = useState<CoordPoint[]>([]);

  useEffect(() => {
    const plotsRef = ref(db, 'plots');
    const unsubscribe = onValue(
      plotsRef,
      (snapshot) => {
        const nextPlots = parseSnapshotToPlots(snapshot);
        setPlots(nextPlots);
        setSelectedPlot((prev) =>
          prev ? nextPlots.find((p) => p.id === prev.id) ?? null : null
        );
        setLoading(false);
      },
      () => {
        setLoading(false);
        showAlert(
          'Gagal Memuat Peta',
          'Tidak dapat mengambil data plot dari server.'
        );
      }
    );

    return () => unsubscribe();
  }, []);

  // Pindahkan control layer Leaflet ke kiri agar tidak tumpang tindih dengan fitur lain
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;

    const style = document.createElement('style');
    style.textContent = `
      .leaflet-top.leaflet-right {
        left: 12px !important;
        right: auto !important;
        margin-top: 84px !important;
      }
      .leaflet-top.leaflet-right .leaflet-control-layers {
        margin-left: 0 !important;
        margin-right: 0 !important;
      }
    `;
    document.head.appendChild(style);

    return () => {
      style.remove();
    };
  }, []);

  const counts = useMemo<Record<FilterOption, number>>(() => {
    const summary: Record<FilterOption, number> = {
      Semua: plots.length,
      Kritis: 0,
      'Perlu Perawatan': 0,
      Sehat: 0,
    };
    for (const plot of plots) {
      summary[plot.status] = (summary[plot.status] ?? 0) + 1;
    }
    return summary;
  }, [plots]);

  const filteredPlots = useMemo(() => {
    if (activeFilter === 'Semua') {
      return plots;
    }
    return plots.filter((plot) => plot.status === activeFilter);
  }, [plots, activeFilter]);

  const draftAreaM2 = useMemo(
    () => calculatePolygonAreaM2(draftPolygon),
    [draftPolygon]
  );

  const handleSelectFilter = (filter: FilterOption) => {
    setActiveFilter(filter);
    if (
      selectedPlot &&
      filter !== 'Semua' &&
      selectedPlot.status !== filter
    ) {
      setSelectedPlot(null);
    }
  };

  const handleStartDigitize = () => {
    setSelectedPlot(null);
    setIsObjectListOpen(false);
    setDraftPoint(null);
    setDraftPolygon([]);
    setIsDigitizing(true);
  };

  const handleSelectObjectFromList = (plot: Plot) => {
    setSelectedPlot(plot);
    setFocusedPlot(plot);
    setFocusTrigger(Date.now());
    if (isPhone) {
      setIsObjectListOpen(false);
    }
  };

  const handleDetailSelected = () => {
    if (!selectedPlot) {
      return;
    }
    router.push({
      pathname: '/detailplot',
      params: {
        id: selectedPlot.id,
        kode_plot: selectedPlot.kode_plot,
        nama_lokasi: selectedPlot.nama_lokasi,
      },
    } as Href);
  };

  const handleCancelDigitize = () => {
    setIsDigitizing(false);
    setDraftPoint(null);
    setDraftPolygon([]);
  };

  const handleDigitizeClick = useCallback(
    (coord: CoordPoint) => {
      if (digitizeMode === 'Point') {
        setDraftPoint(coord);
      } else {
        setDraftPolygon((prev) => [...prev, coord]);
      }
    },
    [digitizeMode]
  );

  const handleUndoDraft = () => {
    if (digitizeMode === 'Point') {
      setDraftPoint(null);
    } else {
      setDraftPolygon((prev) => prev.slice(0, -1));
    }
  };

  const handleProceedDigitize = () => {
    if (digitizeMode === 'Point') {
      if (!draftPoint) {
        showAlert(
          'Titik Belum Dipilih',
          'Ketuk lokasi pada peta terlebih dahulu sebelum melanjutkan.'
        );
        return;
      }

      const coordStr = `${draftPoint.latitude.toFixed(6)},${draftPoint.longitude.toFixed(6)}`;
      setIsDigitizing(false);
      setDraftPoint(null);
      router.push({
        pathname: '/forminputplot',
        params: {
          geometry_type: 'Point',
          coordinates: coordStr,
        },
      } as Href);
      return;
    }

    if (draftPolygon.length < 3) {
      showAlert(
        'Poligon Belum Lengkap',
        'Ketuk minimal 3 titik sudut pada peta untuk membentuk area poligon.'
      );
      return;
    }

    const centroid = getPolygonCentroid(draftPolygon);
    const coordStr = centroid
      ? `${centroid.latitude.toFixed(6)},${centroid.longitude.toFixed(6)}`
      : '';
    const polyJson = JSON.stringify(draftPolygon);

    setIsDigitizing(false);
    setDraftPolygon([]);
    router.push({
      pathname: '/forminputplot',
      params: {
        geometry_type: 'Polygon',
        coordinates: coordStr,
        polygon_coords: polyJson,
      },
    } as Href);
  };

  const handleEditSelected = () => {
    if (!selectedPlot) {
      return;
    }

    router.push({
      pathname: '/formeditplot',
      params: {
        id: selectedPlot.id,
        kode_plot: selectedPlot.kode_plot,
        nama_lokasi: selectedPlot.nama_lokasi,
        jenis_vegetasi: selectedPlot.jenis_vegetasi,
        coordinates: selectedPlot.coordinates,
        accuration: selectedPlot.accuration,
        status: selectedPlot.status,
        tinggi_cm: String(selectedPlot.tinggi_cm),
        tutupan_kanopi: String(selectedPlot.tutupan_kanopi),
        catatan: selectedPlot.catatan,
        geometry_type: selectedPlot.geometry_type ?? 'Point',
        polygon_coords: selectedPlot.polygon_coords
          ? JSON.stringify(selectedPlot.polygon_coords)
          : '',
      },
    } as Href);
  };

  // Layout responsif untuk HP, Tablet, dan Desktop
  const bottomChromeOffset = isDesktop
    ? 96
    : Math.max(insets.bottom, 12) + (isTablet ? 88 : 82);
  const sheetHeightEstimate = isPhone ? 178 : 190;
  const fabBottomOffset = selectedPlot
    ? bottomChromeOffset + sheetHeightEstimate
    : bottomChromeOffset;
  const fabSize = isPhone ? 48 : 54;
  const sideMargin = isPhone ? 12 : 16;

  const objectPanelWidth = Math.min(
    isTablet ? 310 : 280,
    windowWidth - (Platform.OS === 'web' ? 76 : 24)
  );
  const objectPanelMaxHeight = Math.min(260, Math.round(windowHeight * 0.36));

  return (
    <View style={styles.root}>
      {/* Full-bleed Map Canvas */}
      <View style={styles.mapContainer}>
        {loading ? (
          <View style={styles.loadingState}>
            <ActivityIndicator size="large" color={APPLE_COLORS.primary} />
            <Text style={styles.loadingText}>Memuat titik peta...</Text>
          </View>
        ) : (
          <PlotMap
            plots={filteredPlots}
            onSelectPlot={setSelectedPlot}
            isDigitizing={isDigitizing}
            digitizeMode={digitizeMode}
            draftPoint={draftPoint}
            draftPolygon={draftPolygon}
            onDigitizeClick={handleDigitizeClick}
            focusedPlot={focusedPlot}
            focusTrigger={focusTrigger}
          />
        )}

        {/* Floating Top Filter Capsules */}
        <View
          style={[
            styles.topOverlay,
            {
              left: Platform.OS === 'web' ? 56 : 0,
              right: 0,
            },
          ]}
          pointerEvents="box-none"
        >
          <ScrollView
            horizontal
            pointerEvents="box-none"
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={[
              styles.filterScrollContent,
              {
                paddingLeft: Platform.OS === 'web' ? 4 : sideMargin,
                paddingRight: sideMargin,
              },
            ]}
          >
            {FILTER_OPTIONS.map((option) => {
              const isActive = activeFilter === option;
              const accentColor =
                option === 'Semua'
                  ? APPLE_COLORS.primary
                  : getAppleStatusMeta(option).color;

              return (
                <Pressable
                  key={option}
                  style={({ pressed }) => [
                    styles.filterChip,
                    isPhone && styles.filterChipPhone,
                    isActive
                      ? { backgroundColor: accentColor }
                      : getLiquidGlassStyle('chip'),
                    getPressFeedbackStyle(pressed, 0.96),
                  ]}
                  onPress={() => handleSelectFilter(option)}
                >
                  {option !== 'Semua' && !isActive && (
                    <View
                      style={[
                        styles.chipDot,
                        { backgroundColor: accentColor },
                      ]}
                    />
                  )}
                  <Text
                    style={[
                      styles.filterChipText,
                      isPhone && styles.filterChipTextPhone,
                      {
                        color: isActive
                          ? '#FFFFFF'
                          : APPLE_COLORS.textPrimary,
                      },
                    ]}
                  >
                    {option} ({counts[option]})
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {/* Collapsible Object Summary Drawer */}
          {!loading && !isDigitizing && (
            <View
              style={[
                styles.objectDrawerOverlay,
                {
                  paddingLeft: Platform.OS === 'web' ? 4 : sideMargin,
                  paddingRight: sideMargin,
                },
              ]}
              pointerEvents="box-none"
            >
              <Pressable
                style={({ pressed }) => [
                  styles.objectToggleBtn,
                  isPhone && styles.objectToggleBtnPhone,
                  getLiquidGlassStyle('chip'),
                  getPressFeedbackStyle(pressed, 0.96),
                ]}
                onPress={() => setIsObjectListOpen((prev) => !prev)}
              >
                <FontAwesome5
                  name={isObjectListOpen ? 'chevron-up' : 'layer-group'}
                  size={isPhone ? 11 : 12}
                  color={APPLE_COLORS.primary}
                />
                <Text
                  style={[
                    styles.objectToggleText,
                    isPhone && styles.objectToggleTextPhone,
                  ]}
                >
                  Daftar Objek ({filteredPlots.length})
                </Text>
              </Pressable>

              <LiquidMotionSheet visible={isObjectListOpen} slideOffset={-16}>
                <View
                  style={[
                    styles.objectListPanel,
                    {
                      width: objectPanelWidth,
                      maxHeight: objectPanelMaxHeight,
                    },
                    getLiquidGlassStyle('sheet'),
                  ]}
                >
                  {filteredPlots.length === 0 ? (
                    <Text style={styles.objectEmptyText}>
                      Tidak ada objek pada filter ini.
                    </Text>
                  ) : (
                    <FlatList
                      data={filteredPlots}
                      keyExtractor={(item) => item.id}
                      style={{ maxHeight: objectPanelMaxHeight - 16 }}
                      renderItem={({ item }) => {
                        const isSelected = selectedPlot?.id === item.id;
                        const statusMeta = getAppleStatusMeta(item.status);
                        const geoLabel =
                          item.geometry_type === 'Polygon'
                            ? `Poligon · ${formatArea(item.area_m2)}`
                            : 'Titik';

                        return (
                          <Pressable
                            style={({ pressed }) => [
                              styles.objectRow,
                              isSelected && styles.objectRowSelected,
                              getPressFeedbackStyle(pressed, 0.98),
                            ]}
                            onPress={() => handleSelectObjectFromList(item)}
                          >
                            <View
                              style={[
                                styles.objectStatusDot,
                                { backgroundColor: statusMeta.color },
                              ]}
                            />
                            <View style={styles.objectTextWrap}>
                              <Text
                                style={styles.objectTitle}
                                numberOfLines={1}
                              >
                                {item.kode_plot || 'Tanpa Kode'} ·{' '}
                                {item.nama_lokasi}
                              </Text>
                              <Text style={styles.objectGeoText}>
                                {geoLabel}
                              </Text>
                            </View>
                            <FontAwesome5
                              name="chevron-right"
                              size={10}
                              color={APPLE_COLORS.textTertiary}
                            />
                          </Pressable>
                        );
                      }}
                    />
                  )}
                </View>
              </LiquidMotionSheet>
            </View>
          )}
        </View>
      </View>

      {/* Digitizing Liquid Glass Sheet */}
      <LiquidMotionSheet
        visible={isDigitizing}
        slideOffset={32}
        style={[
          styles.bottomCardWrapper,
          {
            bottom: bottomChromeOffset,
            left: sideMargin,
            right: sideMargin,
          },
        ]}
      >
        <View
          style={[
            styles.digitizeCard,
            isPhone && styles.sheetCompactPadding,
            getLiquidGlassStyle('sheet'),
          ]}
        >
          <View style={styles.grabber} />
          <View style={styles.digitizeHeader}>
            <Text style={styles.digitizeTitle}>Mode Digitasi Langsung</Text>
            <Text style={styles.digitizeInfo}>
              {digitizeMode === 'Point'
                ? draftPoint
                  ? '1 titik dipilih'
                  : 'Ketuk peta'
                : `${draftPolygon.length} titik · ${formatArea(draftAreaM2)}`}
            </Text>
          </View>

          <View style={[styles.segmentedTrack, getSegmentedTrackStyle()]}>
            {(['Point', 'Polygon'] as GeometryType[]).map((mode) => {
              const active = digitizeMode === mode;
              return (
                <Pressable
                  key={mode}
                  style={({ pressed }) => [
                    styles.segmentedItem,
                    active && getActivePillStyle(),
                    getPressFeedbackStyle(pressed, 0.96),
                  ]}
                  onPress={() => setDigitizeMode(mode)}
                >
                  <Text
                    style={[
                      styles.segmentedText,
                      active && styles.segmentedTextActive,
                    ]}
                  >
                    {mode === 'Point' ? 'Titik' : 'Poligon'}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.digitizeActions}>
            <Pressable
              style={({ pressed }) => [
                styles.smallBtn,
                styles.neutralBtn,
                getPressFeedbackStyle(pressed, 0.96),
              ]}
              onPress={handleUndoDraft}
            >
              <Text style={styles.neutralBtnText}>Undo</Text>
            </Pressable>
            <Pressable
              style={({ pressed }) => [
                styles.smallBtn,
                styles.cancelBtn,
                getPressFeedbackStyle(pressed, 0.96),
              ]}
              onPress={handleCancelDigitize}
            >
              <Text style={styles.cancelBtnText}>Batal</Text>
            </Pressable>
            <Pressable
              style={({ pressed }) => [
                styles.smallBtn,
                styles.proceedBtn,
                getPressFeedbackStyle(pressed, 0.96),
              ]}
              onPress={handleProceedDigitize}
            >
              <Text style={styles.proceedBtnText}>
                {isPhone ? 'Lanjut' : 'Lanjut Isi Data'}
              </Text>
            </Pressable>
          </View>
        </View>
      </LiquidMotionSheet>

      {/* Selected Plot Detail Liquid Glass Sheet */}
      <LiquidMotionSheet
        visible={!isDigitizing && Boolean(selectedPlot)}
        slideOffset={32}
        style={[
          styles.bottomCardWrapper,
          {
            bottom: bottomChromeOffset,
            left: sideMargin,
            right: sideMargin,
          },
        ]}
      >
        {selectedPlot && (
          <View
            style={[
              styles.bottomCard,
              isPhone && styles.sheetCompactPadding,
              getLiquidGlassStyle('sheet'),
            ]}
          >
            <View style={styles.grabber} />
            <View style={styles.bottomCardHeader}>
              <View style={styles.bottomTitleGroup}>
                <Text
                  style={[
                    styles.bottomCode,
                    isPhone && styles.bottomCodePhone,
                  ]}
                >
                  {selectedPlot.kode_plot || 'Tanpa Kode'}
                </Text>
                <View
                  style={[
                    styles.statusBadge,
                    {
                      backgroundColor: getAppleStatusMeta(selectedPlot.status)
                        .tint,
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.chipDot,
                      {
                        backgroundColor: getAppleStatusMeta(
                          selectedPlot.status
                        ).color,
                      },
                    ]}
                  />
                  <Text
                    style={[
                      styles.statusBadgeText,
                      {
                        color: getAppleStatusMeta(selectedPlot.status).color,
                      },
                    ]}
                  >
                    {selectedPlot.status}
                  </Text>
                </View>
                {selectedPlot.geometry_type === 'Polygon' && (
                  <View style={styles.polygonBadge}>
                    <Text style={styles.polygonBadgeText}>
                      Poligon · {formatArea(selectedPlot.area_m2)}
                    </Text>
                  </View>
                )}
              </View>

              <Pressable
                style={({ pressed }) => [
                  styles.closeButton,
                  getPressFeedbackStyle(pressed, 0.92),
                ]}
                onPress={() => setSelectedPlot(null)}
                accessibilityLabel="Tutup detail plot"
                hitSlop={8}
              >
                <FontAwesome5
                  name="times"
                  size={12}
                  color={APPLE_COLORS.textSecondary}
                />
              </Pressable>
            </View>

            <Text style={styles.bottomLocation} numberOfLines={1}>
              {selectedPlot.nama_lokasi}
            </Text>
            <Text style={styles.bottomMeta} numberOfLines={isPhone ? 2 : 1}>
              Vegetasi: {selectedPlot.jenis_vegetasi || '-'} · Tinggi:{' '}
              {selectedPlot.tinggi_cm} cm · Kanopi:{' '}
              {selectedPlot.tutupan_kanopi}%
            </Text>

            <View style={styles.bottomActions}>
              <Pressable
                style={({ pressed }) => [
                  styles.actionButton,
                  styles.routeButton,
                  getPressFeedbackStyle(pressed, 0.96),
                ]}
                onPress={() => openGoogleMapsRoute(selectedPlot.coordinates)}
              >
                <FontAwesome5 name="directions" size={12} color="#FFFFFF" />
                <Text style={styles.routeButtonText}>Rute</Text>
              </Pressable>

              <Pressable
                style={({ pressed }) => [
                  styles.actionButton,
                  styles.historyButton,
                  getPressFeedbackStyle(pressed, 0.96),
                ]}
                onPress={handleDetailSelected}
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
                onPress={handleEditSelected}
              >
                <FontAwesome5
                  name="edit"
                  size={11}
                  color={APPLE_COLORS.textPrimary}
                />
                <Text style={styles.editButtonText}>Edit</Text>
              </Pressable>
            </View>
          </View>
        )}
      </LiquidMotionSheet>

      {/* Floating Action Controls */}
      {!isDigitizing && (
        <View
          style={[
            styles.floatingButtonsGroup,
            {
              bottom: fabBottomOffset,
              right: isPhone ? 14 : 20,
            },
          ]}
          pointerEvents="box-none"
        >
          <Pressable
            style={({ pressed }) => [
              styles.digitizeFab,
              isPhone && styles.digitizeFabPhone,
              getLiquidGlassStyle('chip'),
              getPressFeedbackStyle(pressed, 0.96),
            ]}
            onPress={handleStartDigitize}
          >
            <FontAwesome5
              name="draw-polygon"
              size={isPhone ? 12 : 13}
              color={APPLE_COLORS.primary}
            />
            <Text
              style={[
                styles.digitizeFabText,
                isPhone && styles.digitizeFabTextPhone,
              ]}
            >
              {isPhone ? 'Digitasi' : 'Digitasi Baru'}
            </Text>
          </Pressable>

          <Pressable
            style={({ pressed }) => [
              styles.fab,
              {
                width: fabSize,
                height: fabSize,
                borderRadius: fabSize / 2,
              },
              FLOATING_SHADOW,
              getPressFeedbackStyle(pressed, 0.94),
            ]}
            onPress={() => router.push('/forminputplot' as Href)}
            accessibilityLabel="Tambah Plot Baru"
          >
            <FontAwesome5
              name="plus"
              size={isPhone ? 17 : 19}
              color="#FFFFFF"
            />
          </Pressable>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: APPLE_COLORS.canvas,
  },
  mapContainer: {
    flex: 1,
    position: 'relative',
  },
  loadingState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  loadingText: {
    ...APPLE_TYPOGRAPHY.caption,
  },

  // Floating Top Chrome
  topOverlay: {
    position: 'absolute',
    top: 12,
    zIndex: 10,
    gap: 8,
  },
  filterScrollContent: {
    gap: 8,
    alignItems: 'center',
  },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: APPLE_RADIUS.pill,
    gap: 6,
  },
  filterChipPhone: {
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  chipDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  filterChipText: {
    fontFamily: Platform.OS === 'web' ? SYSTEM_FONT_STACK : undefined,
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: -0.05,
  },
  filterChipTextPhone: {
    fontSize: 12,
  },
  objectDrawerOverlay: {
    gap: 8,
    alignSelf: 'flex-start',
  },
  objectToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    borderRadius: APPLE_RADIUS.pill,
    paddingHorizontal: 14,
    paddingVertical: 9,
    gap: 8,
  },
  objectToggleBtnPhone: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    gap: 6,
  },
  objectToggleText: {
    fontFamily: Platform.OS === 'web' ? SYSTEM_FONT_STACK : undefined,
    fontSize: 13,
    fontWeight: '600',
    color: APPLE_COLORS.textPrimary,
    letterSpacing: -0.05,
  },
  objectToggleTextPhone: {
    fontSize: 12,
  },
  objectListPanel: {
    borderRadius: APPLE_RADIUS.card,
    padding: 8,
  },
  objectEmptyText: {
    ...APPLE_TYPOGRAPHY.caption,
    padding: 12,
    textAlign: 'center',
  },
  objectRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 11,
    paddingVertical: 10,
    borderRadius: 12,
    gap: 10,
  },
  objectRowSelected: {
    backgroundColor: APPLE_COLORS.primaryTint,
  },
  objectStatusDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
  },
  objectTextWrap: {
    flex: 1,
    gap: 2,
  },
  objectTitle: {
    fontFamily: Platform.OS === 'web' ? SYSTEM_FONT_STACK : undefined,
    fontSize: 13,
    fontWeight: '600',
    color: APPLE_COLORS.textPrimary,
  },
  objectGeoText: {
    ...APPLE_TYPOGRAPHY.micro,
    fontSize: 11,
  },

  // Bottom Sheets
  bottomCardWrapper: {
    position: 'absolute',
    alignItems: 'center',
    zIndex: 20,
  },
  grabber: {
    alignSelf: 'center',
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(60, 60, 67, 0.22)',
    marginBottom: 8,
  },
  bottomCard: {
    width: '100%',
    maxWidth: 520,
    borderRadius: APPLE_RADIUS.sheet,
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 16,
  },
  sheetCompactPadding: {
    paddingHorizontal: 14,
    paddingTop: 9,
    paddingBottom: 14,
  },
  bottomCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  bottomTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    flex: 1,
  },
  bottomCode: {
    fontFamily: Platform.OS === 'web' ? SYSTEM_FONT_STACK : undefined,
    fontSize: 18,
    fontWeight: '700',
    color: APPLE_COLORS.textPrimary,
    letterSpacing: -0.4,
  },
  bottomCodePhone: {
    fontSize: 16,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: APPLE_RADIUS.pill,
    paddingHorizontal: 9,
    paddingVertical: 3,
    gap: 5,
  },
  statusBadgeText: {
    fontFamily: Platform.OS === 'web' ? SYSTEM_FONT_STACK : undefined,
    fontSize: 11,
    fontWeight: '600',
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
  },
  closeButton: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: APPLE_COLORS.searchBackground,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bottomLocation: {
    ...APPLE_TYPOGRAPHY.bodyMedium,
    fontSize: 14,
    color: APPLE_COLORS.textPrimary,
    marginBottom: 2,
  },
  bottomMeta: {
    ...APPLE_TYPOGRAPHY.caption,
    fontSize: 12,
    marginBottom: 12,
  },
  bottomActions: {
    flexDirection: 'row',
    gap: 8,
  },
  actionButton: {
    flex: 1,
    height: 38,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  routeButton: {
    backgroundColor: APPLE_COLORS.primary,
  },
  routeButtonText: {
    fontFamily: Platform.OS === 'web' ? SYSTEM_FONT_STACK : undefined,
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '600',
  },
  historyButton: {
    backgroundColor: APPLE_BLUE_TINT,
  },
  historyButtonText: {
    fontFamily: Platform.OS === 'web' ? SYSTEM_FONT_STACK : undefined,
    color: APPLE_BLUE,
    fontSize: 13,
    fontWeight: '600',
  },
  editButton: {
    backgroundColor: APPLE_COLORS.searchBackground,
  },
  editButtonText: {
    fontFamily: Platform.OS === 'web' ? SYSTEM_FONT_STACK : undefined,
    color: APPLE_COLORS.textPrimary,
    fontSize: 13,
    fontWeight: '600',
  },

  // Floating Action Buttons
  floatingButtonsGroup: {
    position: 'absolute',
    alignItems: 'flex-end',
    gap: 10,
    zIndex: 15,
  },
  digitizeFab: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: APPLE_RADIUS.pill,
    paddingHorizontal: 15,
    paddingVertical: 10,
    gap: 7,
  },
  digitizeFabPhone: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 6,
  },
  digitizeFabText: {
    fontFamily: Platform.OS === 'web' ? SYSTEM_FONT_STACK : undefined,
    fontSize: 13,
    fontWeight: '600',
    color: APPLE_COLORS.primary,
  },
  digitizeFabTextPhone: {
    fontSize: 12,
  },
  fab: {
    backgroundColor: APPLE_COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Digitizing Sheet
  digitizeCard: {
    width: '100%',
    maxWidth: 520,
    borderRadius: APPLE_RADIUS.sheet,
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 16,
    gap: 12,
  },
  digitizeHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  digitizeTitle: {
    fontFamily: Platform.OS === 'web' ? SYSTEM_FONT_STACK : undefined,
    fontSize: 15,
    fontWeight: '700',
    color: APPLE_COLORS.textPrimary,
    letterSpacing: -0.2,
  },
  digitizeInfo: {
    fontFamily: Platform.OS === 'web' ? SYSTEM_FONT_STACK : undefined,
    fontSize: 12,
    fontWeight: '600',
    color: APPLE_COLORS.primary,
    fontVariant: ['tabular-nums'],
  },
  segmentedTrack: {
    height: 38,
    width: '100%',
  },
  segmentedItem: {
    flex: 1,
    height: 32,
    borderRadius: APPLE_RADIUS.control - 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentedText: {
    fontFamily: Platform.OS === 'web' ? SYSTEM_FONT_STACK : undefined,
    fontSize: 13,
    fontWeight: '500',
    color: APPLE_COLORS.textSecondary,
  },
  segmentedTextActive: {
    fontWeight: '600',
    color: APPLE_COLORS.textPrimary,
  },
  digitizeActions: {
    flexDirection: 'row',
    gap: 8,
  },
  smallBtn: {
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  neutralBtn: {
    backgroundColor: APPLE_COLORS.searchBackground,
  },
  neutralBtnText: {
    fontFamily: Platform.OS === 'web' ? SYSTEM_FONT_STACK : undefined,
    fontSize: 13,
    fontWeight: '600',
    color: APPLE_COLORS.textPrimary,
  },
  cancelBtn: {
    backgroundColor: APPLE_COLORS.criticalTint,
  },
  cancelBtnText: {
    fontFamily: Platform.OS === 'web' ? SYSTEM_FONT_STACK : undefined,
    fontSize: 13,
    fontWeight: '600',
    color: APPLE_COLORS.critical,
  },
  proceedBtn: {
    flex: 1,
    backgroundColor: APPLE_COLORS.primary,
  },
  proceedBtnText: {
    fontFamily: Platform.OS === 'web' ? SYSTEM_FONT_STACK : undefined,
    fontSize: 13,
    fontWeight: '600',
    color: '#FFFFFF',
  },
});