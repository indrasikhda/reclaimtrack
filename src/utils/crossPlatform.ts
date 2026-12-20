import { Alert, Linking, Platform } from 'react-native';
import type { CoordPoint, PlotStatus } from '../types/plot';

export type ParsedCoordinates = CoordPoint;

export interface GnssBadge {
  label: string;
  color: string;
  backgroundColor: string;
  value: number | null;
}

const STATUS_COLORS: Record<PlotStatus, string> = {
  Kritis: '#DC2626',
  'Perlu Perawatan': '#D97706',
  Sehat: '#16A34A',
};

/**
 * Displays a cross-platform alert dialog using window.alert on Web
 * and Alert.alert on Android/iOS.
 */
export function showAlert(title: string, message: string): void {
  if (Platform.OS === 'web') {
    if (typeof window !== 'undefined') {
      window.alert(message ? `${title}\n\n${message}` : title);
    }
    return;
  }

  Alert.alert(title, message);
}

/**
 * Displays a cross-platform confirmation dialog using window.confirm on Web
 * and Alert.alert with Batal/Hapus buttons on Android/iOS.
 */
export function showConfirm(
  title: string,
  message: string,
  onConfirm: () => void,
  confirmText = 'Hapus'
): void {
  if (Platform.OS === 'web') {
    if (typeof window !== 'undefined') {
      const confirmed = window.confirm(
        message ? `${title}\n\n${message}` : title
      );
      if (confirmed) {
        onConfirm();
      }
    }
    return;
  }

  Alert.alert(title, message, [
    { text: 'Batal', style: 'cancel' },
    { text: confirmText, style: 'destructive', onPress: onConfirm },
  ]);
}

/**
 * Parses a "lat,lng" coordinate string into numeric latitude and longitude.
 * Returns null if the format or numeric bounds are invalid.
 */
export function parseCoordinates(coordStr: string): ParsedCoordinates | null {
  if (!coordStr || typeof coordStr !== 'string') {
    return null;
  }

  const parts = coordStr.split(',').map((part) => part.trim());
  if (parts.length !== 2 || parts[0] === '' || parts[1] === '') {
    return null;
  }

  const latitude = Number(parts[0]);
  const longitude = Number(parts[1]);

  if (
    Number.isNaN(latitude) ||
    Number.isNaN(longitude) ||
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude)
  ) {
    return null;
  }

  if (latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) {
    return null;
  }

  return { latitude, longitude };
}

/**
 * Opens Google Maps turn-by-turn directions to the given "lat,lng" coordinates.
 */
export async function openGoogleMapsRoute(coordinates: string): Promise<void> {
  const parsed = parseCoordinates(coordinates);
  if (!parsed) {
    showAlert(
      'Koordinat Tidak Valid',
      'Format koordinat tidak valid untuk membuka rute Google Maps.'
    );
    return;
  }

  const url = `https://www.google.com/maps/dir/?api=1&destination=${parsed.latitude},${parsed.longitude}`;
  try {
    await Linking.openURL(url);
  } catch {
    showAlert(
      'Gagal Membuka Peta',
      'Tidak dapat membuka aplikasi atau halaman Google Maps.'
    );
  }
}

/**
 * Returns the consistent status color defined in the PRD.
 */
export function getStatusColor(status: PlotStatus): string {
  return STATUS_COLORS[status];
}

/**
 * Evaluates GNSS accuracy in meters and returns badge styling and label
 * according to PRD thresholds (< 5 m High, 5-15 m Medium, > 15 m Low).
 */
export function getGnssBadge(accuration: string | number): GnssBadge {
  const numericValue =
    typeof accuration === 'number'
      ? accuration
      : parseFloat(String(accuration));

  if (Number.isNaN(numericValue) || !Number.isFinite(numericValue) || numericValue < 0) {
    return {
      label: 'Akurasi Tidak Diketahui',
      color: '#64748B',
      backgroundColor: '#F1F5F9',
      value: null,
    };
  }

  if (numericValue < 5) {
    return {
      label: 'Akurasi Tinggi',
      color: '#16A34A',
      backgroundColor: '#DCFCE7',
      value: numericValue,
    };
  }

  if (numericValue <= 15) {
    return {
      label: 'Akurasi Sedang',
      color: '#D97706',
      backgroundColor: '#FEF3C7',
      value: numericValue,
    };
  }

  return {
    label: 'Akurasi Rendah',
    color: '#DC2626',
    backgroundColor: '#FEE2E2',
    value: numericValue,
  };
}

const EARTH_RADIUS_M = 6371000;

/**
 * Calculates the area of a geographic polygon in square meters using
 * a local equirectangular projection and the Shoelace formula.
 * Returns 0 if fewer than 3 vertices are provided.
 */
export function calculatePolygonAreaM2(coords: CoordPoint[]): number {
  if (!Array.isArray(coords) || coords.length < 3) {
    return 0;
  }

  const refLat =
    coords.reduce((sum, pt) => sum + pt.latitude, 0) / coords.length;
  const refLng =
    coords.reduce((sum, pt) => sum + pt.longitude, 0) / coords.length;
  const refLatRad = (refLat * Math.PI) / 180;
  const degToRad = Math.PI / 180;

  const projected = coords.map((pt) => ({
    x: (pt.longitude - refLng) * degToRad * EARTH_RADIUS_M * Math.cos(refLatRad),
    y: (pt.latitude - refLat) * degToRad * EARTH_RADIUS_M,
  }));

  let doubleArea = 0;
  for (let i = 0; i < projected.length; i += 1) {
    const current = projected[i];
    const next = projected[(i + 1) % projected.length];
    doubleArea += current.x * next.y - next.x * current.y;
  }

  return Math.abs(doubleArea) / 2;
}

/**
 * Computes the geometric centroid (mean latitude/longitude) of a polygon.
 * Returns null if the coordinate array is empty.
 */
export function getPolygonCentroid(coords: CoordPoint[]): CoordPoint | null {
  if (!Array.isArray(coords) || coords.length === 0) {
    return null;
  }

  const sum = coords.reduce(
    (acc, pt) => ({
      latitude: acc.latitude + pt.latitude,
      longitude: acc.longitude + pt.longitude,
    }),
    { latitude: 0, longitude: 0 }
  );

  return {
    latitude: sum.latitude / coords.length,
    longitude: sum.longitude / coords.length,
  };
}

/**
 * Formats an area in square meters as m² (< 10,000) or hectares (>= 10,000).
 */
export function formatArea(areaM2?: number): string {
  if (
    areaM2 === undefined ||
    areaM2 === null ||
    Number.isNaN(areaM2) ||
    !Number.isFinite(areaM2) ||
    areaM2 <= 0
  ) {
    return '0 m²';
  }

  if (areaM2 < 10000) {
    return `${Math.round(areaM2)} m²`;
  }

  return `${(areaM2 / 10000).toFixed(2)} ha`;
}
