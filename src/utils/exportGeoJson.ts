import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';
import type { GeometryType, Plot, PlotStatus } from '../types/plot';
import {
  calculatePolygonAreaM2,
  parseCoordinates,
  showAlert,
} from './crossPlatform';

export interface GeoJsonFeatureProperties {
  id: string;
  kode_plot: string;
  nama_lokasi: string;
  jenis_vegetasi: string;
  accuration: string;
  status: PlotStatus;
  tinggi_cm: number;
  tutupan_kanopi: number;
  catatan: string;
  created_by: string;
  updated_at: string;
  geometry_type: GeometryType;
  area_m2: number;
  area_ha: number;
}

export type GeoJsonGeometry =
  | {
      type: 'Point';
      coordinates: [number, number];
    }
  | {
      type: 'Polygon';
      coordinates: [number, number][][];
    };

export interface GeoJsonFeature {
  type: 'Feature';
  geometry: GeoJsonGeometry;
  properties: GeoJsonFeatureProperties;
}

export interface GeoJsonFeatureCollection {
  type: 'FeatureCollection';
  features: GeoJsonFeature[];
}

const EXPORT_FILENAME = 'reclaimtrack-plots.geojson';

/**
 * Converts an array of Plot records into a valid GeoJSON FeatureCollection
 * supporting both Point and closed-ring Polygon geometries with [longitude, latitude].
 */
export function buildPlotsGeoJson(plots: Plot[]): GeoJsonFeatureCollection {
  const features: GeoJsonFeature[] = [];

  for (const plot of plots) {
    const isPolygon =
      plot.geometry_type === 'Polygon' &&
      Array.isArray(plot.polygon_coords) &&
      plot.polygon_coords.length >= 3;

    if (isPolygon && plot.polygon_coords) {
      const ring: [number, number][] = plot.polygon_coords.map((pt) => [
        pt.longitude,
        pt.latitude,
      ]);
      const first = ring[0];
      const last = ring[ring.length - 1];
      if (first[0] !== last[0] || first[1] !== last[1]) {
        ring.push([first[0], first[1]]);
      }

      const areaM2 =
        typeof plot.area_m2 === 'number' && plot.area_m2 > 0
          ? plot.area_m2
          : calculatePolygonAreaM2(plot.polygon_coords);

      features.push({
        type: 'Feature',
        geometry: {
          type: 'Polygon',
          coordinates: [ring],
        },
        properties: {
          id: plot.id,
          kode_plot: plot.kode_plot,
          nama_lokasi: plot.nama_lokasi,
          jenis_vegetasi: plot.jenis_vegetasi,
          accuration: plot.accuration,
          status: plot.status,
          tinggi_cm: plot.tinggi_cm,
          tutupan_kanopi: plot.tutupan_kanopi,
          catatan: plot.catatan,
          created_by: plot.created_by,
          updated_at: plot.updated_at,
          geometry_type: 'Polygon',
          area_m2: Math.round(areaM2 * 100) / 100,
          area_ha: Number((areaM2 / 10000).toFixed(4)),
        },
      });
      continue;
    }

    const parsed = parseCoordinates(plot.coordinates);
    if (!parsed) {
      continue;
    }

    const areaM2 = typeof plot.area_m2 === 'number' ? plot.area_m2 : 0;

    features.push({
      type: 'Feature',
      geometry: {
        type: 'Point',
        coordinates: [parsed.longitude, parsed.latitude],
      },
      properties: {
        id: plot.id,
        kode_plot: plot.kode_plot,
        nama_lokasi: plot.nama_lokasi,
        jenis_vegetasi: plot.jenis_vegetasi,
        accuration: plot.accuration,
        status: plot.status,
        tinggi_cm: plot.tinggi_cm,
        tutupan_kanopi: plot.tutupan_kanopi,
        catatan: plot.catatan,
        created_by: plot.created_by,
        updated_at: plot.updated_at,
        geometry_type: plot.geometry_type ?? 'Point',
        area_m2: Math.round(areaM2 * 100) / 100,
        area_ha: Number((areaM2 / 10000).toFixed(4)),
      },
    });
  }

  return {
    type: 'FeatureCollection',
    features,
  };
}

/**
 * Exports plots as a GeoJSON file: triggers an automatic browser download on Web
 * and writes to cache + opens the native share sheet on Android/iOS.
 */
export async function exportPlotsToGeoJson(plots: Plot[]): Promise<void> {
  const featureCollection = buildPlotsGeoJson(plots);
  const geoJsonString = JSON.stringify(featureCollection, null, 2);

  if (Platform.OS === 'web') {
    if (typeof document === 'undefined' || typeof Blob === 'undefined') {
      showAlert('Export Gagal', 'Lingkungan browser tidak mendukung unduhan file.');
      return;
    }

    const blob = new Blob([geoJsonString], {
      type: 'application/geo+json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = EXPORT_FILENAME;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);
    return;
  }

  const file = new File(Paths.cache, EXPORT_FILENAME);
  file.create({ overwrite: true });
  await file.write(geoJsonString);

  const canShare = await Sharing.isAvailableAsync();
  if (!canShare) {
    showAlert(
      'Berbagi Tidak Tersedia',
      'Fitur berbagi file tidak didukung pada perangkat ini.'
    );
    return;
  }

  await Sharing.shareAsync(file.uri, {
    mimeType: 'application/geo+json',
    dialogTitle: 'Export Data Plot (GeoJSON)',
    UTI: 'public.json',
  });
}
