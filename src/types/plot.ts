export type PlotStatus = 'Kritis' | 'Perlu Perawatan' | 'Sehat';

export type GeometryType = 'Point' | 'Polygon';

export interface CoordPoint {
  latitude: number;
  longitude: number;
}

export interface Plot {
  id: string;
  kode_plot: string;
  nama_lokasi: string;
  jenis_vegetasi: string;
  coordinates: string;
  accuration: string;
  status: PlotStatus;
  tinggi_cm: number;
  tutupan_kanopi: number;
  catatan: string;
  created_by: string;
  updated_at: string;
  geometry_type?: GeometryType;
  polygon_coords?: CoordPoint[];
  area_m2?: number;
}

export interface PlotLog {
  id?: string;
  status: PlotStatus;
  tinggi_cm: number;
  tutupan_kanopi: number;
  catatan: string;
  tanggal: string;
}
