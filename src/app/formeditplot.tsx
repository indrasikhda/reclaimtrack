import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { push, ref, update } from 'firebase/database';

import { PlotForm, type PlotFormPayload } from '@/components/PlotForm';
import { db } from '@/config/firebase';
import type { CoordPoint, GeometryType, PlotStatus } from '@/types/plot';
import { showAlert } from '@/utils/crossPlatform';

function getSingleParam(value: string | string[] | undefined): string {
  if (Array.isArray(value)) {
    return value[0] ?? '';
  }
  return value ?? '';
}

function normalizeStatus(raw: string): PlotStatus {
  if (raw === 'Kritis' || raw === 'Perlu Perawatan' || raw === 'Sehat') {
    return raw;
  }
  return 'Perlu Perawatan';
}

function parsePolygonParam(raw: string): CoordPoint[] {
  if (!raw) {
    return [];
  }
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed.filter(
      (item): item is CoordPoint =>
        typeof item === 'object' &&
        item !== null &&
        typeof item.latitude === 'number' &&
        typeof item.longitude === 'number'
    );
  } catch {
    return [];
  }
}

export default function FormEditPlotScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    id?: string | string[];
    kode_plot?: string | string[];
    nama_lokasi?: string | string[];
    jenis_vegetasi?: string | string[];
    coordinates?: string | string[];
    accuration?: string | string[];
    status?: string | string[];
    tinggi_cm?: string | string[];
    tutupan_kanopi?: string | string[];
    catatan?: string | string[];
    geometry_type?: string | string[];
    polygon_coords?: string | string[];
  }>();

  const plotId = getSingleParam(params.id);
  const rawGeo = getSingleParam(params.geometry_type);
  const initialGeometryType: GeometryType =
    rawGeo === 'Polygon' ? 'Polygon' : 'Point';
  const initialPolygonCoords = parsePolygonParam(
    getSingleParam(params.polygon_coords)
  );

  const handleUpdate = async (payload: PlotFormPayload) => {
    if (!plotId) {
      showAlert(
        'ID Plot Tidak Ditemukan',
        'Data plot tidak valid untuk diperbarui.'
      );
      return;
    }

    const now = new Date().toISOString();
    const isPolygon =
      payload.geometry_type === 'Polygon' &&
      payload.polygon_coords &&
      payload.polygon_coords.length >= 3;

    try {
      await update(ref(db, `plots/${plotId}`), {
        kode_plot: payload.kode_plot,
        nama_lokasi: payload.nama_lokasi,
        jenis_vegetasi: payload.jenis_vegetasi,
        coordinates: payload.coordinates,
        accuration: payload.accuration,
        status: payload.status,
        tinggi_cm: payload.tinggi_cm,
        tutupan_kanopi: payload.tutupan_kanopi,
        catatan: payload.catatan,
        geometry_type: payload.geometry_type,
        polygon_coords: isPolygon ? payload.polygon_coords : null,
        area_m2: isPolygon ? (payload.area_m2 ?? 0) : null,
        updated_at: now,
      });

      await push(ref(db, `logs/${plotId}`), {
        status: payload.status,
        tinggi_cm: payload.tinggi_cm,
        tutupan_kanopi: payload.tutupan_kanopi,
        catatan: payload.catatan,
        tanggal: now,
      });

      showAlert('Berhasil', 'Perubahan kondisi plot berhasil disimpan.');
      router.back();
    } catch {
      showAlert(
        'Gagal Memperbarui',
        'Terjadi kesalahan saat memperbarui data plot.'
      );
    }
  };

  return (
    <>
      <Stack.Screen options={{ title: 'Edit / Update Plot' }} />
      <PlotForm
        submitLabel="Simpan Perubahan"
        onSubmit={handleUpdate}
        initialValues={{
          kode_plot: getSingleParam(params.kode_plot),
          nama_lokasi: getSingleParam(params.nama_lokasi),
          jenis_vegetasi: getSingleParam(params.jenis_vegetasi),
          coordinates: getSingleParam(params.coordinates),
          accuration: getSingleParam(params.accuration),
          status: normalizeStatus(getSingleParam(params.status)),
          tinggi_cm: getSingleParam(params.tinggi_cm),
          tutupan_kanopi: getSingleParam(params.tutupan_kanopi),
          catatan: getSingleParam(params.catatan),
          geometry_type: initialGeometryType,
          polygon_coords: initialPolygonCoords,
        }}
      />
    </>
  );
}
