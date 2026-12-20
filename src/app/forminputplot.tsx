import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { push, ref } from 'firebase/database';

import { PlotForm, type PlotFormPayload } from '@/components/PlotForm';
import { auth, db } from '@/config/firebase';
import type { CoordPoint, GeometryType } from '@/types/plot';
import { showAlert } from '@/utils/crossPlatform';

function getSingleParam(value: string | string[] | undefined): string {
  if (Array.isArray(value)) {
    return value[0] ?? '';
  }
  return value ?? '';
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

export default function FormInputPlotScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    geometry_type?: string | string[];
    coordinates?: string | string[];
    polygon_coords?: string | string[];
  }>();

  const rawGeo = getSingleParam(params.geometry_type);
  const initialGeometryType: GeometryType =
    rawGeo === 'Polygon' ? 'Polygon' : 'Point';
  const initialCoordinates = getSingleParam(params.coordinates);
  const initialPolygonCoords = parsePolygonParam(
    getSingleParam(params.polygon_coords)
  );

  const handleCreate = async (payload: PlotFormPayload) => {
    const now = new Date().toISOString();

    const dataToSave: Record<string, unknown> = {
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
      created_by: auth.currentUser?.email || 'unknown',
      updated_at: now,
    };

    if (
      payload.geometry_type === 'Polygon' &&
      payload.polygon_coords &&
      payload.polygon_coords.length >= 3
    ) {
      dataToSave.polygon_coords = payload.polygon_coords;
      dataToSave.area_m2 = payload.area_m2 ?? 0;
    }

    try {
      const newPlotRef = await push(ref(db, 'plots'), dataToSave);

      if (newPlotRef.key) {
        await push(ref(db, `logs/${newPlotRef.key}`), {
          status: payload.status,
          tinggi_cm: payload.tinggi_cm,
          tutupan_kanopi: payload.tutupan_kanopi,
          catatan: payload.catatan,
          tanggal: now,
        });
      }

      showAlert('Berhasil', 'Data plot baru berhasil disimpan.');
      router.back();
    } catch {
      showAlert(
        'Gagal Menyimpan',
        'Terjadi kesalahan saat menyimpan plot ke database.'
      );
    }
  };

  return (
    <>
      <Stack.Screen options={{ title: 'Tambah Plot Baru' }} />
      <PlotForm
        submitLabel="Simpan"
        onSubmit={handleCreate}
        initialValues={{
          geometry_type: initialGeometryType,
          coordinates: initialCoordinates,
          polygon_coords: initialPolygonCoords,
        }}
      />
    </>
  );
}
