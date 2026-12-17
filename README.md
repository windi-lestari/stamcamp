# Aplikasi Camera Timestamp, Weather, Location

Aplikasi mobile untuk mengambil foto yang langsung diberi stempel jam, lokasi, suhu, dan cuaca. Dibuat dengan React Native (Expo), TypeScript, dan data cuaca dari Open-Meteo API yang gratis tanpa API key.

**Nama**: Windi Lestari

**NPM**: 41155050240019

## Deskripsi

Saat dibuka, aplikasi mengambil koordinat GPS, mengubahnya menjadi nama lokasi, lalu mengambil data cuaca berdasarkan koordinat tersebut. Setelah foto diambil, informasi itu ditempelkan pada foto dan dapat disimpan ke galeri sebagai satu gambar.

## Fitur

- Mengambil foto dengan kamera depan atau belakang.
- Menampilkan tanggal dan jam secara langsung.
- Menampilkan nama lokasi dan koordinat.
- Menampilkan suhu (°C) dan kondisi cuaca.
- Tombol **Refresh Info** untuk memperbarui lokasi dan cuaca.
- Menyimpan foto berstempel ke galeri.
- Pesan error jika izin ditolak atau data gagal dimuat.

## Teknologi

| Komponen | Keterangan |
| --- | --- |
| Framework | React Native dengan Expo SDK 58 |
| Bahasa | TypeScript |
| Kamera | expo-camera |
| Lokasi | expo-location |
| Galeri | expo-media-library |
| Penggabung gambar | react-native-view-shot |
| Sumber data cuaca | Open-Meteo Forecast API |

## Struktur File

```
stampcam/
├── assets/            # Ikon aplikasi
├── screenshots/       # Bukti tampilan
├── App.tsx            # Kode utama
├── index.ts           # Titik masuk aplikasi
├── app.json           # Konfigurasi dan izin
├── package.json
└── README.md
```

## Endpoint API yang Digunakan

| Fungsi | URL |
| --- | --- |
| Cuaca terkini | `https://api.open-meteo.com/v1/forecast?latitude={lat}&longitude={lon}&current=temperature_2m,weather_code&timezone=auto` |

## Cara Instalasi dan Menjalankan

Prasyarat: Node.js (22.13+, 24.3+, atau 26+) dan aplikasi Expo Go di HP.

1. Unduh proyek:
   ```
   git clone https://github.com/windi-lestari/stamcamp.git
   ```
2. Masuk ke folder proyek:
   ```
   cd stamcamp
   ```
3. Pasang dependensi:
   ```
   npm install
   ```
4. Jalankan aplikasi:
   ```
   npx expo start
   ```
5. Pindai kode QR dengan Expo Go. HP dan komputer harus di Wi-Fi yang sama.

## Cara Penggunaan

1. Izinkan akses kamera dan lokasi.
2. Tunggu lokasi dan cuaca muncul.
3. Tekan tombol bulat untuk mengambil foto.
4. Tekan **Simpan ke Galeri**, atau **Ulangi** untuk memotret lagi.

## Tampilan Aplikasi (Bukti Screenshot)

### 1. Tampilan Kamera

Nama jalan dan koordinat disamarkan.

<img src="screenshots/kamera.jpg" alt="Tampilan kamera" width="300">
