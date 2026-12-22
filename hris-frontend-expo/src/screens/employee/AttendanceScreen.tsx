import React, { useState, useRef, useCallback, useEffect } from 'react';
import { StyleSheet, View, TouchableOpacity, Platform, Image, ScrollView, useWindowDimensions } from 'react-native';
import { ActivityIndicator, Button, Text, Chip, Divider } from 'react-native-paper';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as Location from 'expo-location';
import * as DocumentPicker from 'expo-document-picker';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import api from '../../api/axiosConfig';
import MapViewComponent from '../../components/MapView/MapViewComponent';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../components/ui/ToastContext';
import { ProcessingOverlay } from '../../components/ui/ProcessingOverlay';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { Palette, formatDistance, softCardShadow } from '../../theme/theme';

const DEFAULT_OFFICE = {
  latitude: -6.5829743115324195,
  longitude: 106.77954988686264,
  radiusMeters: 100,
};

const getDistanceMeters = (lat1: number, lon1: number, lat2: number, lon2: number) => {
  const R = 6371e3;
  const dLat = (lat2 - lat1) * (Math.PI / 180);
  const dLon = (lon2 - lon1) * (Math.PI / 180);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * (Math.PI / 180)) * Math.cos(lat2 * (Math.PI / 180)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
};

const AttendanceScreen = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const { width } = useWindowDimensions();
  const isWide = width >= 900;

  const [office, setOffice] = useState(DEFAULT_OFFICE);
  const [location, setLocation] = useState<{ coords: { latitude: number; longitude: number } } | null>(null);
  const [distanceMeters, setDistanceMeters] = useState<number | null>(null);
  const [locLoading, setLocLoading] = useState(false);

  const [todayStatus, setTodayStatus] = useState<string>('Memuat...');
  const [todayInfo, setTodayInfo] = useState<any>(null);
  const [submitting, setSubmitting] = useState(false);

  const [remoteType, setRemoteType] = useState<'Luar Kantor' | 'Work From Home'>('Luar Kantor');
  const [permission, requestPermission] = useCameraPermissions();
  const [showCamera, setShowCamera] = useState(false);
  const [isClockInAction, setIsClockInAction] = useState(true);
  const [capturedPhoto, setCapturedPhoto] = useState<string | null>(null);
  const cameraRef = useRef<CameraView>(null);

  const fetchTodayAndConfig = useCallback(async () => {
    try {
      const [statusRes, settingsRes] = await Promise.all([
        api.get('/attendance/today-status'),
        api.get('/payroll/settings').catch(() => null),
      ]);
      if (statusRes.data.success) {
        setTodayStatus(statusRes.data.data.status);
        setTodayInfo(statusRes.data.data);
      }
      if (settingsRes?.data?.success && settingsRes.data.data) {
        const s = settingsRes.data.data;
        if (s.office_lat && s.office_lng) {
          setOffice({
            latitude: Number(s.office_lat),
            longitude: Number(s.office_lng),
            radiusMeters: Number(s.office_radius_m || 100),
          });
        }
      }
    } catch (e) {
      setTodayStatus('Gagal memuat status');
    }
  }, []);

  const detectLocation = useCallback(async () => {
    setLocLoading(true);
    try {
      const { status: locStatus } = await Location.requestForegroundPermissionsAsync();
      if (locStatus !== 'granted') {
        showToast('Izin lokasi ditolak. Aktifkan GPS untuk deteksi radius kantor.', 'error');
        setLocLoading(false);
        return;
      }
      const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      setLocation(loc);
      const dist = getDistanceMeters(loc.coords.latitude, loc.coords.longitude, office.latitude, office.longitude);
      setDistanceMeters(dist);
    } catch {
      try {
        const res = await fetch('https://ipapi.co/json/');
        const data = await res.json();
        if (data?.latitude && data?.longitude) {
          const ipLoc = { coords: { latitude: Number(data.latitude), longitude: Number(data.longitude) } };
          setLocation(ipLoc);
          setDistanceMeters(getDistanceMeters(ipLoc.coords.latitude, ipLoc.coords.longitude, office.latitude, office.longitude));
          showToast('GPS lemah, lokasi dideteksi via jaringan IP.', 'info');
        }
      } catch {
        setLocation({ coords: { latitude: 0, longitude: 0 } });
        setDistanceMeters(null);
      }
    } finally {
      setLocLoading(false);
    }
  }, [office.latitude, office.longitude, showToast]);

  useEffect(() => {
    fetchTodayAndConfig();
  }, [fetchTodayAndConfig]);

  useEffect(() => {
    detectLocation();
  }, [detectLocation]);

  const isInsideRadius = distanceMeters !== null && distanceMeters <= office.radiusMeters;

  const startAttendanceFlow = async (clockIn: boolean) => {
    setIsClockInAction(clockIn);
    if (!location) {
      await detectLocation();
    }
    const coords = location?.coords || { latitude: 0, longitude: 0 };
    const currentDist = getDistanceMeters(coords.latitude, coords.longitude, office.latitude, office.longitude);
    const inOffice = coords.latitude !== 0 && currentDist <= office.radiusMeters;

    if (inOffice) {
      // Langsung On-Site tanpa perlu selfie approval
      if (clockIn) await submitClockIn(coords, null, 'On-Site');
      else await submitClockOut(coords, null);
    } else {
      // Di luar radius -> wajib kamera selfie untuk approval atasan
      if (!permission || !permission.granted) {
        const camRes = await requestPermission();
        if (!camRes.granted) {
          if (Platform.OS === 'web') {
            showToast('Kamera browser diblokir, pilih foto secara manual.', 'info');
            pickImageFallback();
            return;
          }
          showToast('Izin kamera wajib diaktifkan untuk absen di luar kantor.', 'error');
          return;
        }
      }
      setCapturedPhoto(null);
      setShowCamera(true);
    }
  };

  const takePicture = async () => {
    if (!cameraRef.current) return;
    try {
      const photo = await cameraRef.current.takePictureAsync({ base64: true, quality: 0.35 });
      if (photo?.base64) {
        const b64 = photo.base64.startsWith('data:') ? photo.base64 : `data:image/jpeg;base64,${photo.base64}`;
        setCapturedPhoto(b64);
      }
    } catch {
      showToast('Gagal mengambil foto. Coba tombol Upload Manual.', 'error');
    }
  };

  const pickImageFallback = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({ type: 'image/*' });
      if (!result.canceled && result.assets?.length) {
        const file = result.assets[0];
        const response = await fetch(file.uri);
        const blob = await response.blob();
        const reader = new FileReader();
        reader.onloadend = () => {
          setCapturedPhoto(reader.result as string);
          setShowCamera(true);
        };
        reader.readAsDataURL(blob);
      }
    } catch {
      showToast('Gagal memilih file foto.', 'error');
    }
  };

  const confirmCapturedPhoto = async () => {
    const coords = location?.coords || { latitude: 0, longitude: 0 };
    setShowCamera(false);
    if (isClockInAction) {
      await submitClockIn(coords, capturedPhoto, remoteType);
    } else {
      await submitClockOut(coords, capturedPhoto);
    }
    setCapturedPhoto(null);
  };

  const submitClockIn = async (coords: { latitude: number; longitude: number }, photo: string | null, tipe: string) => {
    setSubmitting(true);
    try {
      await api.post('/attendance/clockin', {
        latitude: coords.latitude,
        longitude: coords.longitude,
        tipe_absensi: tipe,
        selfie_url: photo,
      });
      showToast(
        tipe === 'On-Site'
          ? 'Clock In On-Site berhasil & langsung disetujui!'
          : `Clock In (${tipe}) terkirim, menunggu approval atasan.`,
        'success'
      );
      fetchTodayAndConfig();
    } catch (e: any) {
      showToast(e.response?.data?.message || 'Gagal Clock In.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const submitClockOut = async (coords: { latitude: number; longitude: number }, photo: string | null) => {
    setSubmitting(true);
    try {
      await api.patch('/attendance/clockout', {
        latitude: coords.latitude,
        longitude: coords.longitude,
        selfie_url: photo,
      });
      showToast('Clock Out berhasil dicatat!', 'success');
      fetchTodayAndConfig();
    } catch (e: any) {
      showToast(e.response?.data?.message || 'Gagal Clock Out.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const alreadyClockedIn = todayStatus === 'Sudah Absen Masuk';
  const alreadyClockedOut = todayStatus === 'Sudah Pulang';

  return (
    <View style={styles.flex1}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={[styles.layout, isWide && styles.layoutWide]}>
          {/* MAP PANEL */}
          <View style={[styles.mapCard, isWide && { flex: 1.25, height: 390 }]}>
            <MapViewComponent
              initialRegion={{
                latitude: location ? location.coords.latitude : office.latitude,
                longitude: location ? location.coords.longitude : office.longitude,
                latitudeDelta: 0.008,
                longitudeDelta: 0.008,
              }}
              officeLocation={{ latitude: office.latitude, longitude: office.longitude, radiusMeters: office.radiusMeters }}
              userLocation={location && location.coords.latitude !== 0 ? location.coords : undefined}
            />
          </View>

          {/* ACTION & GEOLOCATION CARD */}
          <View style={[styles.infoCard, isWide && { flex: 1 }]}>
            <View style={styles.cardHeader}>
              <View>
                <Text style={styles.cardTitle}>Absensi Geolocation</Text>
                <Text style={styles.cardSub}>{user?.nama_lengkap} • Radius Kantor {office.radiusMeters} m</Text>
              </View>
              <StatusBadge label={todayStatus} />
            </View>

            <Divider style={{ marginVertical: 14 }} />

            {/* Distance Indicator */}
            <View style={[styles.geoBanner, isInsideRadius ? styles.geoOk : styles.geoFar]}>
              <MaterialCommunityIcons
                name={locLoading ? 'crosshairs-gps' : isInsideRadius ? 'map-marker-check' : 'camera-marker'}
                size={22}
                color={isInsideRadius ? Palette.emerald : Palette.amber}
              />
              <View style={{ flex: 1 }}>
                <Text style={styles.geoTitle}>
                  {locLoading
                    ? 'Mendeteksi koordinat GPS...'
                    : distanceMeters === null
                    ? 'Lokasi belum terdeteksi'
                    : isInsideRadius
                    ? `Di Dalam Radius Kantor (${formatDistance(distanceMeters)})`
                    : `Di Luar Radius Kantor (${formatDistance(distanceMeters)})`}
                </Text>
                <Text style={styles.geoSub}>
                  {isInsideRadius
                    ? 'Absen langsung disetujui otomatis (On-Site).'
                    : 'Wajib foto selfie untuk verifikasi & approval atasan.'}
                </Text>
              </View>
              <Button mode="text" compact onPress={detectLocation} loading={locLoading}>
                Refresh
              </Button>
            </View>

            {/* Pilihan Tipe jika di luar radius */}
            {!isInsideRadius && !alreadyClockedIn && !alreadyClockedOut && (
              <View style={{ marginTop: 14 }}>
                <Text style={styles.fieldLabel}>Tipe Absensi Luar Kantor:</Text>
                <View style={{ flexDirection: 'row', gap: 8, marginTop: 6 }}>
                  {(['Luar Kantor', 'Work From Home'] as const).map((tp) => (
                    <Chip
                      key={tp}
                      selected={remoteType === tp}
                      onPress={() => setRemoteType(tp)}
                      style={{
                        backgroundColor: remoteType === tp ? Palette.primaryLight : Palette.surfaceAlt,
                        borderWidth: 1,
                        borderColor: remoteType === tp ? Palette.indigo : Palette.border,
                      }}
                    >
                      {tp}
                    </Chip>
                  ))}
                </View>
              </View>
            )}

            {/* Today info */}
            {todayInfo?.clockIn && (
              <View style={styles.todaySummary}>
                <Text style={styles.todaySummaryText}>
                  Masuk: {new Date(todayInfo.clockIn).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}
                  {todayInfo.clockOut
                    ? `  •  Pulang: ${new Date(todayInfo.clockOut).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}`
                    : ''}
                </Text>
              </View>
            )}

            <View style={{ gap: 10, marginTop: 20 }}>
              <Button
                mode="contained"
                icon={isInsideRadius ? 'fingerprint' : 'camera'}
                buttonColor={Palette.emerald}
                disabled={submitting || alreadyClockedIn || alreadyClockedOut}
                loading={submitting && isClockInAction}
                contentStyle={{ height: 50 }}
                style={{ borderRadius: 999 }}
                onPress={() => startAttendanceFlow(true)}
              >
                {alreadyClockedIn || alreadyClockedOut
                  ? 'Sudah Clock In Hari Ini'
                  : isInsideRadius
                  ? 'Clock In (On-Site)'
                  : `Clock In + Selfie (${remoteType})`}
              </Button>

              <Button
                mode="outlined"
                icon="logout"
                textColor={submitting || !alreadyClockedIn || alreadyClockedOut ? Palette.textSubtle : Palette.indigo}
                disabled={submitting || !alreadyClockedIn || alreadyClockedOut}
                loading={submitting && !isClockInAction}
                contentStyle={{ height: 48 }}
                style={{
                  borderRadius: 999,
                  borderColor: submitting || !alreadyClockedIn || alreadyClockedOut ? Palette.border : Palette.indigo,
                }}
                onPress={() => startAttendanceFlow(false)}
              >
                {alreadyClockedOut ? 'Sudah Clock Out' : 'Clock Out Sekarang'}
              </Button>
            </View>
          </View>
        </View>
      </ScrollView>

      {/* CAMERA / PHOTO PREVIEW OVERLAY */}
      {showCamera && (
        <View style={styles.cameraOverlay}>
          {capturedPhoto ? (
            <View style={styles.previewWrap}>
              <Image source={{ uri: capturedPhoto }} style={StyleSheet.absoluteFill} resizeMode="contain" />
              <View style={styles.previewHeader}>
                <Text style={styles.previewTitle}>Konfirmasi Foto Selfie ({remoteType})</Text>
              </View>
              <View style={styles.cameraControls}>
                <Button
                  mode="contained"
                  buttonColor={Palette.navyLight}
                  disabled={submitting}
                  onPress={() => setCapturedPhoto(null)}
                >
                  Foto Ulang
                </Button>
                <Button
                  mode="contained"
                  buttonColor={Palette.emerald}
                  icon="send"
                  loading={submitting}
                  disabled={submitting}
                  onPress={confirmCapturedPhoto}
                >
                  Kirim Absensi
                </Button>
              </View>
            </View>
          ) : (
            <View style={{ flex: 1 }}>
              <CameraView style={StyleSheet.absoluteFill} facing="front" ref={cameraRef} />
              <View style={styles.previewHeader}>
                <Text style={styles.previewTitle}>Ambil Foto Selfie ({isClockInAction ? remoteType : 'Clock Out'})</Text>
              </View>
              <View style={styles.cameraControls}>
                <TouchableOpacity disabled={submitting} onPress={() => setShowCamera(false)} style={styles.camPillBtn}>
                  <Text style={{ color: '#FFF', fontWeight: '700' }}>Batal</Text>
                </TouchableOpacity>
                <TouchableOpacity disabled={submitting} onPress={takePicture} style={styles.shutterButton} />
                <TouchableOpacity disabled={submitting} onPress={pickImageFallback} style={styles.camPillBtn}>
                  <Text style={{ color: '#FFF', fontWeight: '700' }}>Galeri</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
        </View>
      )}

      <ProcessingOverlay
        visible={submitting}
        label="Mengirim data absensi & foto verifikasi..."
      />
    </View>
  );
};

const styles = StyleSheet.create({
  flex1: { flex: 1, backgroundColor: Palette.bg },
  scrollContent: { padding: 18, paddingBottom: 32 },
  layout: { maxWidth: '100%', width: '100%', alignSelf: 'center', gap: 16 },
  layoutWide: { flexDirection: 'row', alignItems: 'flex-start' },
  mapCard: {
    height: 270,
    borderRadius: 26,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: Palette.border,
    backgroundColor: Palette.surface,
    ...softCardShadow,
  },
  infoCard: {
    backgroundColor: Palette.surface,
    borderRadius: 26,
    padding: 22,
    borderWidth: 1,
    borderColor: Palette.border,
    ...softCardShadow,
  },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 },
  cardTitle: { fontSize: 18, fontWeight: '800', color: Palette.text },
  cardSub: { fontSize: 12, color: Palette.textMuted, marginTop: 2 },
  geoBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 15,
    borderRadius: 18,
  },
  geoOk: { backgroundColor: Palette.emeraldLight },
  geoFar: { backgroundColor: Palette.amberLight },
  geoTitle: { fontSize: 13, fontWeight: '800', color: Palette.text },
  geoSub: { fontSize: 12, color: Palette.textMuted, marginTop: 2 },
  fieldLabel: { fontSize: 12, fontWeight: '700', color: Palette.textMuted },
  todaySummary: {
    marginTop: 14,
    padding: 12,
    borderRadius: 10,
    backgroundColor: Palette.surfaceAlt,
  },
  todaySummaryText: { fontSize: 13, fontWeight: '600', color: Palette.text },
  cameraOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#000',
    zIndex: 999,
  },
  previewWrap: { flex: 1, backgroundColor: '#000' },
  previewHeader: {
    position: 'absolute',
    top: 32,
    left: 20,
    right: 20,
    alignItems: 'center',
    backgroundColor: 'rgba(15,23,42,0.75)',
    padding: 12,
    borderRadius: 12,
  },
  previewTitle: { color: '#FFF', fontWeight: '700', fontSize: 14 },
  cameraControls: {
    position: 'absolute',
    bottom: 44,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  shutterButton: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#FFF',
    borderWidth: 5,
    borderColor: Palette.sandLine,
  },
  camPillBtn: {
    paddingHorizontal: 18,
    paddingVertical: 10,
    backgroundColor: 'rgba(15,23,42,0.8)',
    borderRadius: 999,
  },
});

export default AttendanceScreen;
