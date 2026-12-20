# PRD — ReclaimTrack (Monitoring Titik Rehabilitasi & Kesehatan Vegetasi)

## 1. Ringkasan Proyek
**ReclaimTrack** adalah aplikasi mobile dan web lintas platform berbasis **React Native (Expo)** dan **Firebase** untuk mencatat, memetakan, dan memantau kondisi titik rehabilitasi lahan serta kesehatan vegetasi secara *real-time*.

Aplikasi harus berjalan **mulus di Android (Emulator/HP fisik) maupun Web (`npx expo start` → tekan `w`)** tanpa crash akibat dependensi *native-only*.

---

## 2. Tech Stack & Konfigurasi
- **Framework:** React Native dengan Expo (Expo Router / *file-based routing*, TypeScript)
- **Backend & Database:** Firebase Realtime Database (`https://reclaimtrack-default-rtdb.asia-southeast1.firebasedatabase.app`)
- **Autentikasi:** Firebase Authentication (Email & Password)
- **Kredensial:** Wajib membaca dari environment variables di file `.env` (`EXPO_PUBLIC_FIREBASE_*`), **jangan hardcode** `apiKey`.
- **Geolokasi:** `expo-location` (mengambil koordinat GNSS & akurasi meter)
- **Peta:**
  - **Android/iOS:** `react-native-maps` (Google Maps native) & opsional `react-native-webview` (LeafletJS)
  - **Web:** Wajib gunakan *platform-specific rendering* (`Platform.OS === 'web'` atau file `.web.tsx`) menggunakan **LeafletJS berbasis Web (HTML/iframe atau DOM)** dengan basemap OpenStreetMap & Esri World Imagery agar tidak crash saat di-build di web.
- **Ikon:** `@expo/vector-icons` (`FontAwesome5` / `MaterialIcons`)
- **Export Data (Opsional/Nilai Tambah):** `expo-file-system` + `expo-sharing` (native) dan Blob download `<a download>` (web) untuk export GeoJSON.

---

## 3. Prinsip Kompatibilitas Lintas Platform (Web & Native)
Setiap fitur harus aman dijalankan di **Web maupun Mobile**:
1. **Peta:** Pisahkan logika peta dengan `Platform.OS` atau ekstensi `.web.tsx`. Dilarang mengimpor `react-native-maps` secara langsung di bundle web tanpa guard/fallback.
2. **Dialog & Konfirmasi:** Gunakan helper lintas platform — `window.confirm()` / `window.alert()` di Web, dan `Alert.alert()` di Android/iOS.
3. **Navigasi Eksternal (Rute Google Maps):** Gunakan `Linking.openURL()` ke `https://www.google.com/maps/dir/?api=1&destination={lat},{lng}` (aman di Web & Mobile).
4. **Geolokasi:** Tangani permission `expo-location` dengan aman di Web (fallback input koordinat manual jika izin GPS browser ditolak atau tidak tersedia).
5. **Layout Web:** Gunakan container responsif (`maxWidth` wajar di desktop/web atau tampilan kartu bersih) agar tidak melar berlebihan di layar lebar.

---

## 4. Desain Visual & Tema
- **Gaya:** Bersih, editorial minimalis, kontras tinggi, sudut membulat lembut, dan hierarki tipografi yang jelas.
- **Palet Warna Utama:**
  - Primary (Hijau Hutan/Konservasi): `#1E5631`
  - Background: `#F8FAF9` (abu kehijauan sangat terang)
  - Card Surface: `#FFFFFF` dengan border halus `#E2E8F0`
  - Teks Utama: `#0F172A` | Teks Sekunder: `#64748B`
- **Warna Status Plot (Konsisten di Badge, SectionList, dan Marker Peta):**
  - `Kritis`: `#DC2626` (Merah)
  - `Perlu Perawatan`: `#D97706` (Kuning/Oranye)
  - `Sehat`: `#16A34A` (Hijau)

---

## 5. Struktur Database (Firebase Realtime Database)

### Node `plots` (Data utama titik monitoring)
```json
{
  "plots": {
    "-OKx1a2b3c": {
      "kode_plot": "PLT-01",
      "nama_lokasi": "Blok Rehabilitasi Utara",
      "jenis_vegetasi": "Akasia / Sengon",
      "coordinates": "-7.775118,110.374681",
      "accuration": "4.2 m",
      "status": "Perlu Perawatan",
      "tinggi_cm": 145,
      "tutupan_kanopi": 40,
      "catatan": "Daun bawah mulai menguning, perlu pemupukan ulang",
      "created_by": "email_petugas@example.com",
      "updated_at": "2026-12-20T09:30:00Z"
    }
  }
}
```

### Node `logs` (Riwayat update / time-series sederhana)
```json
{
  "logs": {
    "-OKx1a2b3c": {
      "-OKx9z8y7x": {
        "status": "Kritis",
        "tinggi_cm": 120,
        "tutupan_kanopi": 25,
        "catatan": "Baru ditanam ulang",
        "tanggal": "2026-11-15T08:00:00Z"
      }
    }
  }
}
```

---

## 6. Struktur Halaman & Navigasi (Expo Router)

```text
app/
├── _layout.tsx                 # Root Stack layout
├── login.tsx                   # Halaman Login (Firebase Auth)
├── register.tsx                # Halaman Register (Firebase Auth)
├── forminputplot.tsx           # Stack: Form Tambah Plot Baru + GNSS
├── formeditplot.tsx            # Stack: Form Edit & Update Kondisi Plot
└── (tabs)/
    ├── _layout.tsx             # Bottom Tabs Navigation
    ├── index.tsx               # Tab 1: Dashboard Ringkasan & Statistik
    ├── peta.tsx                # Tab 2: Peta Interaktif (Native Maps / Leaflet Web)
    └── plots.tsx               # Tab 3: Daftar Plot (SectionList + CRUD Actions)
```

---

## 7. Spesifikasi Fitur per Halaman

### A. Autentikasi (`login.tsx` & `register.tsx`)
- Form Email & Password dengan validasi input dasar.
- Terhubung ke Firebase Auth (`signInWithEmailAndPassword`, `createUserWithEmailAndPassword`, `signOut`).
- Menyimpan status login aktif; menampilkan tombol Logout di Dashboard.

### B. Dashboard (`(tabs)/index.tsx`)
- Kartu statistik real-time dari Firebase (`onValue`): Total Plot, Jumlah *Kritis*, *Perlu Perawatan*, dan *Sehat*.
- Rata-rata akurasi GPS (dalam meter) dari seluruh plot yang memiliki data akurasi numerik.
- Tombol aksi cepat: **"+ Tambah Plot Baru"** dan **"Export GeoJSON"** (mengunduh/membagikan semua data `plots` dalam format GeoJSON standar `FeatureCollection` agar siap dibuka di QGIS/ArcGIS Pro).
- Informasi akun pengguna yang sedang login + tombol Logout.

### C. Peta Interaktif (`(tabs)/peta.tsx`)
- Menampilkan seluruh titik dari node `plots` secara real-time (`onValue`).
- Filter chip di atas peta: **Semua | Kritis | Perlu Perawatan | Sehat**.
- Warna marker mengikuti status plot (Merah / Oranye / Hijau).
- Klik marker menampilkan info singkat (`kode_plot`, `nama_lokasi`, `status`, `tinggi_cm`, `tutupan_kanopi`) serta tombol aksi **Rute Google Maps** dan **Edit**.
- Tombol **Floating Action Button (`+`)** menuju `/forminputplot`.
- Implementasi lintas platform:
  - Di **Web**: Peta **LeafletJS** penuh (OSM + Esri World Imagery layer control).
  - Di **Android/iOS**: `react-native-maps` (Google Maps native) dengan `<Marker />` berwarna.

### D. Daftar Plot (`(tabs)/plots.tsx`)
- Menggunakan **`SectionList`** yang dikelompokkan berdasarkan status dengan urutan prioritas:
  1. `Kritis`
  2. `Perlu Perawatan`
  3. `Sehat`
- Mendukung *Pull-to-refresh* (`RefreshControl`) dan *search bar* sederhana (filter berdasarkan `kode_plot`, `nama_lokasi`, atau `jenis_vegetasi`).
- Setiap kartu item menampilkan: `kode_plot`, `nama_lokasi`, `jenis_vegetasi`, `coordinates`, `accuration`, `tinggi_cm`, `tutupan_kanopi`, dan `updated_at`.
- 3 tombol aksi per item:
  1. **Rute** → buka Google Maps via `Linking.openURL`.
  2. **Edit** → `router.push` ke `/formeditplot` membawa seluruh parameter item.
  3. **Hapus** → konfirmasi lintas platform (`Alert.alert` / `window.confirm`), lalu `remove()` dari Firebase.

### E. Form Tambah Plot (`forminputplot.tsx`)
- Input: `kode_plot`, `nama_lokasi`, `jenis_vegetasi`, `coordinates`, `accuration`, `status` (pilihan 3 tombol/chip: Sehat / Perlu Perawatan / Kritis), `tinggi_cm`, `tutupan_kanopi`, dan `catatan`.
- Tombol **"Get Current Location"** menggunakan `expo-location` dengan badge indikator kualitas GNSS:
  - `< 5 m`: Hijau (Akurasi Tinggi)
  - `5–15 m`: Kuning (Akurasi Sedang)
  - `> 15 m`: Merah (Akurasi Rendah)
- Validasi field wajib sebelum menyimpan menggunakan `push()` ke node `plots` (serta menyimpan entri awal ke node `logs`).

### F. Form Edit / Update Plot (`formeditplot.tsx`)
- Menangkap parameter awal melalui `useLocalSearchParams()`.
- Pre-fill seluruh input dengan data lama.
- Tombol **"Get Current Location"** untuk memperbarui koordinat jika diperlukan.
- Saat disimpan, melakukan `update()` ke node `plots/{id}` **dan** menambahkan snapshot kondisi baru ke node `logs/{id}`, lalu tampilkan konfirmasi dan `router.back()`.

---

## 8. File Helper & Service yang Direkomendasikan
```text
src/ (atau root services/)
├── config/firebase.ts          # Inisialisasi Firebase app, auth, db dari process.env
├── types/plot.ts               # Interface TypeScript untuk Plot & PlotLog
└── utils/
    ├── crossPlatform.ts        # Helper alert/confirm & validasi koordinat
    └── exportGeoJson.ts        # Konversi array plots ke GeoJSON & share/download
```

---

## 9. Kriteria Selesai (Definition of Done)
- [ ] Aplikasi berjalan tanpa error di **Web** (`w`) dan **Android** (`a`).
- [ ] Konfigurasi Firebase sepenuhnya membaca dari `.env`.
- [ ] CRUD penuh (`push`, `onValue`, `update`, `remove`) berjalan real-time dan sinkron antara tab Dashboard, Peta, dan Daftar Plot.
- [ ] Fitur Auth (Login, Register, Logout) berfungsi.
- [ ] Peta menampilkan marker sesuai warna status + filter kategori + tombol Rute Google Maps.
- [ ] Fitur Export GeoJSON menghasilkan file `.geojson` valid.