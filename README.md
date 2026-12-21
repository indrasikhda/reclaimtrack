# ReclaimTrack

## 1. Nama Produk
**ReclaimTrack** — *Aplikasi Sistem Informasi Geografis Lintas Platform untuk Pemantauan Rehabilitasi Lahan dan Kesehatan Vegetasi*

---

## 2. Deskripsi Produk
**ReclaimTrack** adalah aplikasi pemantauan geospasial lintas platform (*Android* dan *Web*) yang dirancang untuk memudahkan petugas lapangan dan pengambil keputusan dalam mencatat, mengelola, serta mengevaluasi kondisi plot rehabilitasi dan reklamasi lahan secara *real-time*. 

Aplikasi ini mengintegrasikan perekaman koordinat berbasis **titik (*Point*)** untuk data sampel detail dan **poligon (*Polygon*)** untuk luasan zona tanam dalam satu basis data awan (*cloud*). Fitur utama yang tersedia meliputi:
- **Autentikasi Petugas:** Sistem masuk (*Login*) dan pendaftaran akun (*Register*).
- **Peta Interaktif & Digitasi Langsung:** Visualisasi sebaran titik dan poligon berdasarkan status kesehatan vegetasi (*Sehat*, *Perlu Perawatan*, *Kritis*), filter status, panel daftar objek, kontrol *layer basemap*, serta mode digitasi langsung dengan perhitungan luas otomatis.
- **Dashboard Analitik:** Ringkasan jumlah plot per status, grafik distribusi, rata-rata akurasi GNSS, total luas poligon terdigitasi, serta daftar aktivitas terbaru.
- **Riwayat & Navigasi Lapangan:** Pelacakan riwayat tinggi tanaman dan tutupan kanopi, serta tautan rute navigasi langsung ke Google Maps.
- **Interoperabilitas Data:** Ekspor seluruh dataset plot ke format standar spasial **GeoJSON** (`reclaimtrack-plots.geojson`).

---

## 3. Komponen Pembangun Produk
| Kategori | Komponen / Teknologi | Fungsi |
| :--- | :--- | :--- |
| **Frontend & Framework** | React Native, Expo, Expo Router, TypeScript | Pengembangan antarmuka responsif lintas platform (*mobile* dan *web*) |
| **Backend & Basis Data** | Firebase Authentication & Firebase Realtime Database | Manajemen autentikasi petugas serta sinkronisasi data plot secara *real-time* |
| **Pemetaan Web** | Leaflet.js | Render peta interaktif, *layer control*, serta digitasi titik dan poligon pada *web* |
| **Utilitas Spasial** | Perhitungan *Centroid* & Luas Poligon, Ekspor GeoJSON | Kalkulasi otomatis luasan area ($m^2$/ha) dan konversi data spasial standar |
| **Navigasi** | Integrasi Google Maps URL Scheme | Petunjuk arah rute lapangan menuju koordinat plot |
| **Ikon & UI** | `@expo/vector-icons` (`FontAwesome5`), React Native Safe Area Context | Komponen ikonografi dan tata letak adaptif layar |

---

## 4. Sumber Data
1. **Data Primer (Survei Lapangan / Input Pengguna):**
   Data atribut dan geometri yang direkam langsung oleh petugas melalui formulir maupun digitasi peta, tersimpan dalam format JSON pada **Firebase Realtime Database** dengan struktur:
   - Identitas & lokasi: `kode_plot`, `nama_lokasi`, `coordinates`, `accuration`, `created_by`, `updated_at`.
   - Geometri: `geometry_type` (`Point`/`Polygon`), `polygon_coords`, `area_m2`.
   - Kondisi vegetasi: `jenis_vegetasi`, `status` (`Sehat` / `Perlu Perawatan` / `Kritis`), `tinggi_cm`, `tutupan_kanopi`, `catatan`.
2. **Peta Dasar (*Basemap*):**
   - **OpenStreetMap (OSM):** Peta dasar jalan dan orientasi wilayah.
   - **Esri World Imagery:** Citra satelit resolusi tinggi untuk acuan visual dan digitasi batas area rehabilitasi.

---

## 5. Tangkapan Layar Komponen Penting Produk
> *Silakan ganti path gambar di bawah ini dengan file tangkapan layar yang diunggah ke folder `assets/screenshots/` di repositori GitHub Anda.*

### a. Halaman Beranda (*Landing Page*) & Autentikasi
Menampilkan ringkasan kapabilitas sistem serta akses menuju halaman masuk (*Login*) dan buat akun petugas.
![Halaman Beranda ReclaimTrack](./assets/screenshots/landing.png)

### b. Dashboard Analitik
Menampilkan ringkasan KPI status kesehatan vegetasi, grafik distribusi, total luas poligon terdigitasi, serta fitur ekspor GeoJSON.
![Dashboard Analitik ReclaimTrack](./assets/screenshots/dashboard.png)

### c. Peta Interaktif & Mode Digitasi
Menampilkan sebaran plot titik dan poligon, filter kapsul berdasarkan status, panel *Daftar Objek*, kontrol *layer basemap*, serta *bottom sheet* detail plot.
![Peta Interaktif ReclaimTrack](./assets/screenshots/peta.png)

### d. Formulir Input & Edit Plot
Antarmuka terstruktur untuk mencatat maupun memperbarui atribut vegetasi, koordinat, dan geometri plot.
![Formulir Plot ReclaimTrack](./assets/screenshots/form-plot.png)

---

## Pengembang
- **Nama:** Indrasto Ikhda Nuhaad
- **NIM:** 24/544904/SV/25564
- **Program Studi:** D4 Sistem Informasi Geografis, Departemen Teknologi Kebumian, Sekolah Vokasi, Universitas Gadjah Mada
