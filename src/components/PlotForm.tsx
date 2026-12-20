import FontAwesome5 from '@expo/vector-icons/FontAwesome5';
import * as Location from 'expo-location';
import { useCallback, useMemo, useState } from 'react';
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

import PlotPickerMap from '@/components/PlotPickerMap';
import {
    APPLE_COLORS,
    CARD_SHADOW,
    getPressFeedbackStyle,
} from '@/constants/appleDesign';
import type { CoordPoint, GeometryType, PlotStatus } from '@/types/plot';
import {
    calculatePolygonAreaM2,
    formatArea,
    getGnssBadge,
    getPolygonCentroid,
    getStatusColor,
    parseCoordinates,
    showAlert,
} from '@/utils/crossPlatform';

export interface PlotFormValues {
  kode_plot: string;
  nama_lokasi: string;
  jenis_vegetasi: string;
  coordinates: string;
  accuration: string;
  status: PlotStatus;
  tinggi_cm: string;
  tutupan_kanopi: string;
  catatan: string;
  geometry_type?: GeometryType;
  polygon_coords?: CoordPoint[];
}

export interface PlotFormPayload {
  kode_plot: string;
  nama_lokasi: string;
  jenis_vegetasi: string;
  coordinates: string;
  accuration: string;
  status: PlotStatus;
  tinggi_cm: number;
  tutupan_kanopi: number;
  catatan: string;
  geometry_type: GeometryType;
  polygon_coords?: CoordPoint[];
  area_m2?: number;
}

interface PlotFormProps {
  initialValues?: Partial<PlotFormValues>;
  submitLabel: string;
  onSubmit: (payload: PlotFormPayload) => Promise<void>;
}

const STATUS_OPTIONS: PlotStatus[] = ['Kritis', 'Perlu Perawatan', 'Sehat'];

export function PlotForm({
  initialValues,
  submitLabel,
  onSubmit,
}: PlotFormProps) {
  const [geometryType, setGeometryType] = useState<GeometryType>(
    initialValues?.geometry_type === 'Polygon' ? 'Polygon' : 'Point'
  );
  const [polygonCoords, setPolygonCoords] = useState<CoordPoint[]>(
    Array.isArray(initialValues?.polygon_coords)
      ? initialValues.polygon_coords
      : []
  );
  const [manualVertex, setManualVertex] = useState('');

  const [kodePlot, setKodePlot] = useState(initialValues?.kode_plot ?? '');
  const [namaLokasi, setNamaLokasi] = useState(
    initialValues?.nama_lokasi ?? ''
  );
  const [jenisVegetasi, setJenisVegetasi] = useState(
    initialValues?.jenis_vegetasi ?? ''
  );
  const [coordinates, setCoordinates] = useState(
    initialValues?.coordinates ?? ''
  );
  const [accuration, setAccuration] = useState(
    initialValues?.accuration ?? ''
  );
  const [status, setStatus] = useState<PlotStatus>(
    initialValues?.status ?? 'Perlu Perawatan'
  );
  const [tinggiCm, setTinggiCm] = useState(initialValues?.tinggi_cm ?? '');
  const [tutupanKanopi, setTutupanKanopi] = useState(
    initialValues?.tutupan_kanopi ?? ''
  );
  const [catatan, setCatatan] = useState(initialValues?.catatan ?? '');

  const [locating, setLocating] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const gnssBadge = accuration.trim() ? getGnssBadge(accuration) : null;
  const parsedPointCoord = useMemo(
    () => parseCoordinates(coordinates),
    [coordinates]
  );
  const polygonAreaM2 = useMemo(
    () => calculatePolygonAreaM2(polygonCoords),
    [polygonCoords]
  );

  const handlePointChangeFromMap = useCallback((coord: CoordPoint) => {
    setCoordinates(`${coord.latitude.toFixed(6)},${coord.longitude.toFixed(6)}`);
  }, []);

  const handleAddPolygonVertex = useCallback((coord: CoordPoint) => {
    setPolygonCoords((prev) => [...prev, coord]);
  }, []);

  const handleUndoVertex = () => {
    setPolygonCoords((prev) => prev.slice(0, -1));
  };

  const handleClearPolygon = () => {
    setPolygonCoords([]);
  };

  const handleRemoveVertexAt = (index: number) => {
    setPolygonCoords((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleAddManualVertex = () => {
    const parsed = parseCoordinates(manualVertex);
    if (!parsed) {
      showAlert(
        'Format Titik Tidak Valid',
        'Masukkan koordinat dengan format "latitude,longitude", misalnya -7.775118,110.374681.'
      );
      return;
    }
    setPolygonCoords((prev) => [...prev, parsed]);
    setManualVertex('');
  };

  const fetchGpsPosition = async (): Promise<{
    coord: CoordPoint;
    accuracyText: string;
  } | null> => {
    setLocating(true);
    try {
      const { status: permissionStatus } =
        await Location.requestForegroundPermissionsAsync();

      if (permissionStatus !== 'granted') {
        showAlert(
          'Izin Lokasi Ditolak',
          'Izin akses lokasi tidak diberikan. Anda tetap dapat mengisi koordinat secara manual atau klik peta.'
        );
        return null;
      }

      const position = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
      });

      const { latitude, longitude, accuracy } = position.coords;
      const accuracyText =
        typeof accuracy === 'number' && !Number.isNaN(accuracy)
          ? `${accuracy.toFixed(1)} m`
          : '';

      return {
        coord: { latitude, longitude },
        accuracyText,
      };
    } catch {
      showAlert(
        'Gagal Mengambil Lokasi',
        'Perangkat atau browser gagal mengambil posisi GNSS. Silakan gunakan peta atau input manual.'
      );
      return null;
    } finally {
      setLocating(false);
    }
  };

  const handleGetCurrentLocationPoint = async () => {
    const result = await fetchGpsPosition();
    if (!result) {
      return;
    }
    setCoordinates(
      `${result.coord.latitude.toFixed(6)},${result.coord.longitude.toFixed(6)}`
    );
    setAccuration(result.accuracyText);
  };

  const handleRecordGpsVertex = async () => {
    const result = await fetchGpsPosition();
    if (!result) {
      return;
    }
    setPolygonCoords((prev) => [...prev, result.coord]);
    if (result.accuracyText) {
      setAccuration(result.accuracyText);
    }
  };

  const handleSubmit = async () => {
    const trimmedKode = kodePlot.trim();
    const trimmedLokasi = namaLokasi.trim();

    if (!trimmedKode || !trimmedLokasi) {
      showAlert(
        'Data Belum Lengkap',
        'Kode plot dan nama lokasi wajib diisi.'
      );
      return;
    }

    let finalCoordinates = coordinates.trim();
    let finalPolygonCoords: CoordPoint[] | undefined;
    let finalAreaM2: number | undefined;

    if (geometryType === 'Polygon') {
      if (polygonCoords.length < 3) {
        showAlert(
          'Poligon Belum Lengkap',
          'Tambahkan minimal 3 titik sudut pada peta atau input titik untuk membentuk poligon.'
        );
        return;
      }

      const centroid = getPolygonCentroid(polygonCoords);
      if (!centroid) {
        showAlert('Koordinat Tidak Valid', 'Gagal menghitung titik tengah poligon.');
        return;
      }

      finalCoordinates = `${centroid.latitude.toFixed(6)},${centroid.longitude.toFixed(6)}`;
      finalPolygonCoords = polygonCoords;
      finalAreaM2 = Math.round(calculatePolygonAreaM2(polygonCoords) * 100) / 100;
    } else {
      if (!finalCoordinates || !parseCoordinates(finalCoordinates)) {
        showAlert(
          'Koordinat Tidak Valid',
          'Masukkan koordinat dengan format "latitude,longitude" atau klik langsung pada peta.'
        );
        return;
      }
    }

    const parsedTinggi = tinggiCm.trim() ? Number(tinggiCm.trim()) : 0;
    if (Number.isNaN(parsedTinggi) || parsedTinggi < 0) {
      showAlert(
        'Tinggi Tidak Valid',
        'Tinggi tanaman (cm) harus berupa angka positif.'
      );
      return;
    }

    const parsedKanopi = tutupanKanopi.trim()
      ? Number(tutupanKanopi.trim())
      : 0;
    if (
      Number.isNaN(parsedKanopi) ||
      parsedKanopi < 0 ||
      parsedKanopi > 100
    ) {
      showAlert(
        'Tutupan Kanopi Tidak Valid',
        'Persentase tutupan kanopi harus berada di rentang 0–100.'
      );
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit({
        kode_plot: trimmedKode,
        nama_lokasi: trimmedLokasi,
        jenis_vegetasi: jenisVegetasi.trim(),
        coordinates: finalCoordinates,
        accuration: accuration.trim(),
        status,
        tinggi_cm: parsedTinggi,
        tutupan_kanopi: parsedKanopi,
        catatan: catatan.trim(),
        geometry_type: geometryType,
        polygon_coords: finalPolygonCoords,
        area_m2: finalAreaM2,
      });
    } finally {
      setSubmitting(false);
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
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Tipe Geometri Plot</Text>
            <View style={styles.geometryToggleRow}>
              <Pressable
                style={[
                  styles.geometryToggleBtn,
                  geometryType === 'Point' && styles.geometryToggleBtnActive,
                ]}
                onPress={() => setGeometryType('Point')}
                disabled={submitting}
              >
                <FontAwesome5
                  name="map-marker-alt"
                  size={13}
                  color={geometryType === 'Point' ? '#FFFFFF' : '#334155'}
                />
                <Text
                  style={[
                    styles.geometryToggleText,
                    geometryType === 'Point' && styles.geometryToggleTextActive,
                  ]}
                >
                  Titik (Point)
                </Text>
              </Pressable>

              <Pressable
                style={[
                  styles.geometryToggleBtn,
                  geometryType === 'Polygon' && styles.geometryToggleBtnActive,
                ]}
                onPress={() => setGeometryType('Polygon')}
                disabled={submitting}
              >
                <FontAwesome5
                  name="draw-polygon"
                  size={13}
                  color={geometryType === 'Polygon' ? '#FFFFFF' : '#334155'}
                />
                <Text
                  style={[
                    styles.geometryToggleText,
                    geometryType === 'Polygon' && styles.geometryToggleTextActive,
                  ]}
                >
                  Poligon (Polygon)
                </Text>
              </Pressable>
            </View>
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>
              {geometryType === 'Point'
                ? 'Digitasi Peta (Ketuk peta untuk menempatkan titik)'
                : 'Digitasi Peta (Ketuk peta untuk menambah titik sudut poligon)'}
            </Text>
            <View style={styles.mapContainer}>
              <PlotPickerMap
                geometryType={geometryType}
                pointCoord={parsedPointCoord}
                polygonCoords={polygonCoords}
                onPointChange={handlePointChangeFromMap}
                onAddPolygonVertex={handleAddPolygonVertex}
              />
            </View>

            {geometryType === 'Polygon' && (
              <View style={styles.mapControlsRow}>
                <Pressable
                  style={[
                    styles.mapControlBtn,
                    polygonCoords.length === 0 && styles.buttonDisabled,
                  ]}
                  onPress={handleUndoVertex}
                  disabled={polygonCoords.length === 0 || submitting}
                >
                  <FontAwesome5 name="undo" size={12} color="#0F172A" />
                  <Text style={styles.mapControlBtnText}>Undo Titik</Text>
                </Pressable>

                <Pressable
                  style={[
                    styles.mapControlBtn,
                    styles.mapControlDangerBtn,
                    polygonCoords.length === 0 && styles.buttonDisabled,
                  ]}
                  onPress={handleClearPolygon}
                  disabled={polygonCoords.length === 0 || submitting}
                >
                  <FontAwesome5 name="eraser" size={12} color="#DC2626" />
                  <Text style={styles.mapControlDangerText}>
                    Bersihkan Peta
                  </Text>
                </Pressable>
              </View>
            )}
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Kode Plot *</Text>
            <TextInput
              style={styles.input}
              placeholder="Contoh: PLT-01"
              placeholderTextColor="#94A3B8"
              value={kodePlot}
              onChangeText={setKodePlot}
              autoCapitalize="characters"
              editable={!submitting}
            />
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Nama Lokasi *</Text>
            <TextInput
              style={styles.input}
              placeholder="Contoh: Blok Rehabilitasi Utara"
              placeholderTextColor="#94A3B8"
              value={namaLokasi}
              onChangeText={setNamaLokasi}
              editable={!submitting}
            />
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Jenis Vegetasi</Text>
            <TextInput
              style={styles.input}
              placeholder="Contoh: Akasia / Sengon"
              placeholderTextColor="#94A3B8"
              value={jenisVegetasi}
              onChangeText={setJenisVegetasi}
              editable={!submitting}
            />
          </View>

          {geometryType === 'Point' ? (
            <View style={styles.fieldGroup}>
              <View style={styles.labelRow}>
                <Text style={styles.labelInline}>Koordinat (lat,lng) *</Text>
                <Pressable
                  style={({ pressed }) => [
                    styles.gpsButton,
                    locating && styles.buttonDisabled,
                    pressed && !locating && styles.buttonPressed,
                  ]}
                  onPress={handleGetCurrentLocationPoint}
                  disabled={locating || submitting}
                >
                  {locating ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <>
                      <FontAwesome5
                        name="crosshairs"
                        size={12}
                        color="#FFFFFF"
                      />
                      <Text style={styles.gpsButtonText}>
                        Get Current Location
                      </Text>
                    </>
                  )}
                </Pressable>
              </View>
              <TextInput
                style={styles.input}
                placeholder="-7.775118,110.374681"
                placeholderTextColor="#94A3B8"
                value={coordinates}
                onChangeText={setCoordinates}
                autoCapitalize="none"
                editable={!submitting}
              />
            </View>
          ) : (
            <View style={styles.polygonPanel}>
              <View style={styles.labelRow}>
                <Text style={styles.labelInline}>
                  Titik Sudut Poligon ({polygonCoords.length} titik)
                </Text>
                <Pressable
                  style={({ pressed }) => [
                    styles.gpsButton,
                    locating && styles.buttonDisabled,
                    pressed && !locating && styles.buttonPressed,
                  ]}
                  onPress={handleRecordGpsVertex}
                  disabled={locating || submitting}
                >
                  {locating ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <>
                      <FontAwesome5
                        name="crosshairs"
                        size={12}
                        color="#FFFFFF"
                      />
                      <Text style={styles.gpsButtonText}>
                        Rekam Titik Sudut (GPS)
                      </Text>
                    </>
                  )}
                </Pressable>
              </View>

              <View style={styles.areaEstimateBox}>
                <Text style={styles.areaEstimateLabel}>
                  Estimasi Luas Area:
                </Text>
                <Text style={styles.areaEstimateValue}>
                  {formatArea(polygonAreaM2)}
                </Text>
              </View>

              <View style={styles.manualVertexRow}>
                <TextInput
                  style={[styles.input, styles.manualVertexInput]}
                  placeholder="-7.775118,110.374681"
                  placeholderTextColor="#94A3B8"
                  value={manualVertex}
                  onChangeText={setManualVertex}
                  autoCapitalize="none"
                  editable={!submitting}
                />
                <Pressable
                  style={({ pressed }) => [
                    styles.addVertexBtn,
                    pressed && styles.buttonPressed,
                  ]}
                  onPress={handleAddManualVertex}
                  disabled={submitting}
                >
                  <Text style={styles.addVertexBtnText}>+ Tambah Titik</Text>
                </Pressable>
              </View>

              {polygonCoords.length > 0 && (
                <View style={styles.vertexList}>
                  {polygonCoords.map((pt, idx) => (
                    <View key={`v-${idx}`} style={styles.vertexItem}>
                      <Text style={styles.vertexText}>
                        #{idx + 1}: {pt.latitude.toFixed(6)},{' '}
                        {pt.longitude.toFixed(6)}
                      </Text>
                      <Pressable
                        onPress={() => handleRemoveVertexAt(idx)}
                        hitSlop={8}
                        disabled={submitting}
                      >
                        <FontAwesome5
                          name="trash-alt"
                          size={13}
                          color="#DC2626"
                        />
                      </Pressable>
                    </View>
                  ))}
                </View>
              )}
            </View>
          )}

          <View style={styles.fieldGroup}>
            <View style={styles.labelRow}>
              <Text style={styles.labelInline}>Akurasi GNSS</Text>
              {gnssBadge && (
                <View
                  style={[
                    styles.gnssBadge,
                    { backgroundColor: gnssBadge.backgroundColor },
                  ]}
                >
                  <Text style={[styles.gnssText, { color: gnssBadge.color }]}>
                    {gnssBadge.label}
                  </Text>
                </View>
              )}
            </View>
            <TextInput
              style={styles.input}
              placeholder="Contoh: 4.2 m"
              placeholderTextColor="#94A3B8"
              value={accuration}
              onChangeText={setAccuration}
              editable={!submitting}
            />
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Status Kondisi Plot</Text>
            <View style={styles.statusRow}>
              {STATUS_OPTIONS.map((option) => {
                const selected = status === option;
                const color = getStatusColor(option);
                return (
                  <Pressable
                    key={option}
                    style={[
                      styles.statusChip,
                      selected
                        ? { backgroundColor: color, borderColor: color }
                        : {
                            backgroundColor: '#F8FAF9',
                            borderColor: '#E2E8F0',
                          },
                    ]}
                    onPress={() => setStatus(option)}
                    disabled={submitting}
                  >
                    <Text
                      style={[
                        styles.statusChipText,
                        { color: selected ? '#FFFFFF' : '#334155' },
                      ]}
                    >
                      {option}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View style={styles.rowFields}>
            <View style={[styles.fieldGroup, styles.halfField]}>
              <Text style={styles.label}>Tinggi (cm)</Text>
              <TextInput
                style={styles.input}
                placeholder="145"
                placeholderTextColor="#94A3B8"
                value={tinggiCm}
                onChangeText={setTinggiCm}
                keyboardType="numeric"
                editable={!submitting}
              />
            </View>

            <View style={[styles.fieldGroup, styles.halfField]}>
              <Text style={styles.label}>Tutupan Kanopi (%)</Text>
              <TextInput
                style={styles.input}
                placeholder="0 - 100"
                placeholderTextColor="#94A3B8"
                value={tutupanKanopi}
                onChangeText={setTutupanKanopi}
                keyboardType="numeric"
                editable={!submitting}
              />
            </View>
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Catatan Lapangan</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              placeholder="Catatan kondisi vegetasi, hama, atau tindak lanjut..."
              placeholderTextColor="#94A3B8"
              value={catatan}
              onChangeText={setCatatan}
              multiline
              numberOfLines={4}
              textAlignVertical="top"
              editable={!submitting}
            />
          </View>

          <Pressable
            style={({ pressed }) => [
              styles.submitButton,
              submitting && styles.buttonDisabled,
              !submitting && getPressFeedbackStyle(pressed, 0.98),
            ]}
            onPress={handleSubmit}
            disabled={submitting}
          >
            {submitting ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Text style={styles.submitButtonText}>{submitLabel}</Text>
            )}
          </Pressable>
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
    padding: 20,
    paddingBottom: 44,
    alignItems: 'center',
  },
  card: {
    width: '100%',
    maxWidth: 680,
    backgroundColor: APPLE_COLORS.surface,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: APPLE_COLORS.borderSubtle,
    padding: 24,
    ...CARD_SHADOW,
  },
  fieldGroup: {
    marginBottom: 18,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 7,
    gap: 8,
    flexWrap: 'wrap',
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: APPLE_COLORS.textPrimary,
    marginBottom: 8,
    letterSpacing: 0.1,
  },
  labelInline: {
    fontSize: 14,
    fontWeight: '600',
    color: APPLE_COLORS.textPrimary,
    letterSpacing: 0.1,
  },
  geometryToggleRow: {
    flexDirection: 'row',
    gap: 10,
  },
  geometryToggleBtn: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: APPLE_COLORS.borderSubtle,
    backgroundColor: APPLE_COLORS.surfaceMuted,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  geometryToggleBtnActive: {
    backgroundColor: APPLE_COLORS.primary,
    borderColor: APPLE_COLORS.primary,
  },
  geometryToggleText: {
    fontSize: 13,
    fontWeight: '700',
    color: APPLE_COLORS.textSecondary,
  },
  geometryToggleTextActive: {
    color: '#FFFFFF',
  },
  mapContainer: {
    height: 300,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: APPLE_COLORS.borderSubtle,
    overflow: 'hidden',
  },
  mapControlsRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 10,
  },
  mapControlBtn: {
    flex: 1,
    height: 40,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: APPLE_COLORS.borderSubtle,
    backgroundColor: APPLE_COLORS.surfaceMuted,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  mapControlBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: APPLE_COLORS.textPrimary,
  },
  mapControlDangerBtn: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
  },
  mapControlDangerText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#DC2626',
  },
  polygonPanel: {
    marginBottom: 18,
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: APPLE_COLORS.borderSubtle,
    backgroundColor: APPLE_COLORS.surfaceMuted,
    gap: 10,
  },
  areaEstimateBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: APPLE_COLORS.primaryTint,
    borderWidth: 1,
    borderColor: APPLE_COLORS.separator,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  areaEstimateLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: APPLE_COLORS.primary,
  },
  areaEstimateValue: {
    fontSize: 14,
    fontWeight: '700',
    color: APPLE_COLORS.primary,
    fontVariant: ['tabular-nums'],
  },
  manualVertexRow: {
    flexDirection: 'row',
    gap: 8,
  },
  manualVertexInput: {
    flex: 1,
    backgroundColor: APPLE_COLORS.surface,
  },
  addVertexBtn: {
    height: 48,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: APPLE_COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addVertexBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  vertexList: {
    gap: 6,
  },
  vertexItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: APPLE_COLORS.surface,
    borderWidth: 1,
    borderColor: APPLE_COLORS.borderSubtle,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  vertexText: {
    fontSize: 12,
    color: APPLE_COLORS.textSecondary,
    fontVariant: ['tabular-nums'],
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
  textArea: {
    height: 108,
    paddingTop: 12,
    paddingBottom: 12,
  },
  gpsButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: APPLE_COLORS.primary,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
    gap: 6,
  },
  gpsButtonText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  gnssBadge: {
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  gnssText: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.15,
  },
  statusRow: {
    flexDirection: 'row',
    gap: 8,
    flexWrap: 'wrap',
  },
  statusChip: {
    flex: 1,
    minWidth: 100,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
  statusChipText: {
    fontSize: 13,
    fontWeight: '700',
  },
  rowFields: {
    flexDirection: 'row',
    gap: 12,
  },
  halfField: {
    flex: 1,
  },
  submitButton: {
    height: 52,
    borderRadius: 14,
    backgroundColor: APPLE_COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 10,
    ...CARD_SHADOW,
  },
  submitButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: 0.1,
  },
  buttonPressed: {
    opacity: 0.9,
  },
  buttonDisabled: {
    opacity: 0.55,
  },
});
