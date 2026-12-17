import { ComponentRef, useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Linking,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { CameraView, useCameraPermissions } from "expo-camera";
import * as Location from "expo-location";
import { Asset, requestPermissionsAsync } from "expo-media-library";
import { captureRef } from "react-native-view-shot";

// Android 11+ bisa menambah foto ke galeri tanpa izin apa pun.
// Izin hanya diminta di iOS dan Android lama.
const NEEDS_SAVE_PERMISSION = Platform.OS === "ios" || Number(Platform.Version) < 30;

interface Meta {
  location: string;
  coords: string;
  weather: string;
}

interface Photo extends Meta {
  uri: string;
  takenAt: Date;
}

function mapWeatherCode(code: number): string {
  if (code === 0) return "Cerah";
  if ([1, 2].includes(code)) return "Cerah Berawan";
  if (code === 3) return "Berawan";
  if ([45, 48].includes(code)) return "Berkabut";
  if ([51, 53, 55, 56, 57].includes(code)) return "Gerimis";
  if ([61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return "Hujan";
  if ([71, 73, 75, 77, 85, 86].includes(code)) return "Salju";
  if ([95, 96, 99].includes(code)) return "Badai Petir";
  return "Tidak Diketahui";
}

function formatDateTime(date: Date): string {
  return new Intl.DateTimeFormat("id-ID", {
    weekday: "short",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).format(date);
}

async function getPlaceName(latitude: number, longitude: number) {
  try {
    const [p] = await Location.reverseGeocodeAsync({ latitude, longitude });
    const parts = [p?.street, p?.district || p?.subregion, p?.city || p?.region];
    return parts.filter(Boolean).join(", ") || "Lokasi terdeteksi";
  } catch {
    return "Nama lokasi tidak tersedia";
  }
}

async function getWeather(latitude: number, longitude: number) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);
  try {
    const res = await fetch(
      "https://api.open-meteo.com/v1/forecast" +
        `?latitude=${latitude}&longitude=${longitude}` +
        "&current=temperature_2m,weather_code&timezone=auto",
      { signal: controller.signal },
    );
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const { current } = await res.json();
    return `🌡️ ${Math.round(current.temperature_2m)}°C • ${mapWeatherCode(current.weather_code)}`;
  } catch {
    return "🌡️ Cuaca tidak tersedia";
  } finally {
    clearTimeout(timeout);
  }
}

function Stamp({ time, meta }: { time: Date; meta: Meta }) {
  return (
    <View style={styles.stampCard}>
      <Text style={styles.stampTime}>🕒 {formatDateTime(time)}</Text>
      <Text style={styles.stampLocation}>📍 {meta.location}</Text>
      {!!meta.coords && <Text style={styles.stampCoords}>🧭 {meta.coords}</Text>}
      <Text style={styles.stampWeather}>{meta.weather}</Text>
    </View>
  );
}

function CameraScreen() {
  const cameraRef = useRef<CameraView>(null);
  const stampedRef = useRef<ComponentRef<typeof View>>(null);

  const [cameraPermission, requestCameraPermission] = useCameraPermissions();

  const [now, setNow] = useState(new Date());
  const [meta, setMeta] = useState<Meta>({
    location: "Mengambil lokasi...",
    coords: "",
    weather: "🌡️ Memuat cuaca...",
  });
  const [loadingMeta, setLoadingMeta] = useState(true);
  const [photo, setPhoto] = useState<Photo | null>(null);
  const [imageReady, setImageReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  const [facing, setFacing] = useState<"back" | "front">("back");

  const refreshMeta = useCallback(async () => {
    setLoadingMeta(true);
    try {
      const { granted } = await Location.requestForegroundPermissionsAsync();
      if (!granted) {
        setMeta({ location: "Izin lokasi ditolak", coords: "", weather: "🌡️ Cuaca tidak tersedia" });
        return;
      }
      const { coords } = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      const { latitude, longitude } = coords;
      const [location, weather] = await Promise.all([
        getPlaceName(latitude, longitude),
        getWeather(latitude, longitude),
      ]);
      setMeta({ location, weather, coords: `${latitude.toFixed(5)}, ${longitude.toFixed(5)}` });
    } catch (e) {
      console.warn(e);
      setMeta({ location: "Gagal memuat lokasi (GPS aktif?)", coords: "", weather: "🌡️ Cuaca tidak tersedia" });
    } finally {
      setLoadingMeta(false);
    }
  }, []);

  useEffect(() => {
    refreshMeta();
  }, [refreshMeta]);

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const takePhoto = async () => {
    if (!cameraRef.current || !cameraReady || busy) return;
    setBusy(true);
    try {
      const takenAt = new Date();
      const picture = await cameraRef.current.takePictureAsync({ quality: 0.9 });
      setImageReady(false);
      setCameraReady(false);
      // Data dibekukan bersama foto, tidak berubah lagi setelah ini
      setPhoto({ uri: picture.uri, takenAt, ...meta });
    } catch (e) {
      console.warn(e);
      Alert.alert("Error", "Gagal mengambil foto.");
    } finally {
      setBusy(false);
    }
  };

  const savePhoto = async () => {
    setBusy(true);
    try {
      if (NEEDS_SAVE_PERMISSION) {
        // writeOnly, tanpa izin baca galeri
        const res = await requestPermissionsAsync(true, []);
        if (!res.granted) {
          Alert.alert("Izin Diperlukan", "Izinkan akses galeri untuk menyimpan foto.", [
            { text: "Batal", style: "cancel" },
            { text: "Buka Pengaturan", onPress: () => Linking.openSettings() },
          ]);
          return;
        }
      }
      const uri = await captureRef(stampedRef, { format: "jpg", quality: 0.92 });
      await Asset.create(uri);
      Alert.alert("Berhasil", "Foto tersimpan ke galeri.");
    } catch (e) {
      console.warn(e);
      Alert.alert("Error", "Gagal menyimpan foto.");
    } finally {
      setBusy(false);
    }
  };

  if (!cameraPermission) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#fff" />
      </View>
    );
  }

  if (!cameraPermission.granted) {
    return (
      <View style={styles.center}>
        <Text style={styles.permText}>Aplikasi membutuhkan izin kamera.</Text>
        <TouchableOpacity
          style={styles.btn}
          onPress={() =>
            cameraPermission.canAskAgain ? requestCameraPermission() : Linking.openSettings()
          }
        >
          <Text style={styles.btnText}>Berikan Izin Kamera</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      {!photo ? (
        <View style={styles.flex}>
          <View style={styles.flex}>
            <CameraView
              ref={cameraRef}
              style={StyleSheet.absoluteFill}
              facing={facing}
              onCameraReady={() => setCameraReady(true)}
            />
            {/* Overlay diletakkan di samping CameraView, bukan sebagai children */}
            <View style={styles.overlay}>
              <View style={styles.topBar}>
                <TouchableOpacity
                  style={styles.smallBtn}
                  onPress={() => setFacing((f) => (f === "back" ? "front" : "back"))}
                >
                  <Text style={styles.smallBtnText}>Ganti Kamera</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.smallBtn} onPress={refreshMeta} disabled={loadingMeta}>
                  <Text style={styles.smallBtnText}>{loadingMeta ? "Memuat..." : "Refresh Info"}</Text>
                </TouchableOpacity>
              </View>
              <Stamp time={now} meta={meta} />
            </View>
          </View>
          <View style={styles.controls}>
            <TouchableOpacity
              style={[styles.captureBtn, (loadingMeta || busy) && styles.disabled]}
              onPress={takePhoto}
              disabled={loadingMeta || busy}
              accessibilityLabel="Ambil foto"
            >
              <View style={styles.captureInner} />
            </TouchableOpacity>
          </View>
        </View>
      ) : (
        <View style={styles.previewContainer}>
          {/* Area ini yang disimpan menjadi satu gambar */}
          <View ref={stampedRef} collapsable={false} style={styles.stampedFrame}>
            <Image
              source={{ uri: photo.uri }}
              style={StyleSheet.absoluteFill}
              resizeMode="cover"
              onLoad={() => setImageReady(true)}
            />
            <Stamp time={photo.takenAt} meta={photo} />
          </View>
          <View style={styles.actionRow}>
            <TouchableOpacity
              style={[styles.actionBtn, styles.retakeBtn]}
              onPress={() => setPhoto(null)}
              disabled={busy}
            >
              <Text style={styles.btnText}>Ulangi</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.actionBtn, styles.saveBtn, !imageReady && styles.disabled]}
              onPress={savePhoto}
              disabled={busy || !imageReady}
            >
              <Text style={styles.btnText}>{busy ? "Menyimpan..." : "Simpan ke Galeri"}</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <CameraScreen />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: { flex: 1, backgroundColor: "#000" },
  center: {
    flex: 1,
    backgroundColor: "#111",
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
  },
  permText: { color: "#fff", fontSize: 16, marginBottom: 16, textAlign: "center" },
  overlay: { flex: 1, justifyContent: "space-between", padding: 16 },
  topBar: { flexDirection: "row", justifyContent: "space-between" },
  smallBtn: {
    backgroundColor: "rgba(0,0,0,0.55)",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
  },
  smallBtnText: { color: "#fff", fontSize: 13, fontWeight: "600" },
  stampCard: {
    backgroundColor: "rgba(15, 23, 42, 0.78)",
    borderRadius: 12,
    padding: 12,
    borderLeftWidth: 4,
    borderLeftColor: "#38bdf8",
    gap: 4,
  },
  stampTime: { color: "#f8fafc", fontSize: 14, fontWeight: "700" },
  stampLocation: { color: "#e2e8f0", fontSize: 13 },
  stampCoords: { color: "#94a3b8", fontSize: 11 },
  stampWeather: { color: "#7dd3fc", fontSize: 13, fontWeight: "600" },
  controls: { height: 100, alignItems: "center", justifyContent: "center" },
  captureBtn: {
    width: 74,
    height: 74,
    borderRadius: 37,
    borderWidth: 4,
    borderColor: "#fff",
    alignItems: "center",
    justifyContent: "center",
  },
  captureInner: { width: 58, height: 58, borderRadius: 29, backgroundColor: "#fff" },
  disabled: { opacity: 0.4 },
  previewContainer: { flex: 1, padding: 12 },
  stampedFrame: { flex: 1, justifyContent: "flex-end", padding: 14, overflow: "hidden" },
  actionRow: { flexDirection: "row", gap: 12, paddingTop: 12 },
  actionBtn: { flex: 1, paddingVertical: 14, borderRadius: 10, alignItems: "center" },
  retakeBtn: { backgroundColor: "#334155" },
  saveBtn: { backgroundColor: "#0284c7" },
  btn: { backgroundColor: "#0284c7", paddingHorizontal: 18, paddingVertical: 12, borderRadius: 10 },
  btnText: { color: "#fff", fontWeight: "700", fontSize: 15 },
});
