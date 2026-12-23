import React, { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Text, TextInput } from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../components/ui/ToastContext';
import { MyHrisLogo } from '../../components/ui/MyHrisLogo';
import { Palette, heroShadow } from '../../theme/theme';

const formatWaktu = (val: number): string => (val < 10 ? `0${val}` : `${val}`);
const IS_DEMO_MODE = Platform.OS === 'web' && process.env.EXPO_PUBLIC_DEMO_MODE === 'true';
const DEMO_ACCOUNTS = [
  { role: 'Admin', email: 'admin@myhris.id', password: 'admin123', nama: 'Admin HRIS' },
  { role: 'Direktur', email: 'fuad@myhris.id', password: 'password123', nama: 'Fuad Irwan' },
  { role: 'Manager', email: 'ambalang@myhris.id', password: 'password123', nama: 'Ambalang' },
  { role: 'Officer', email: 'wandi@myhris.id', password: 'password123', nama: 'Wandi Aditya' },
];

const LoginScreen = () => {
  const [email, setEmail] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [currentTime, setCurrentTime] = useState<string>('--:--:--');

  const { login } = useAuth();
  const { showToast } = useToast();
  const { width } = useWindowDimensions();
  const isDesktop = width >= 860;

  useEffect(() => {
    const updateClock = () => {
      const d = new Date();
      setCurrentTime(`${formatWaktu(d.getHours())}:${formatWaktu(d.getMinutes())}:${formatWaktu(d.getSeconds())}`);
    };
    updateClock();
    const timerID = setInterval(updateClock, 1000);
    return () => clearInterval(timerID);
  }, []);

  const handleLogin = async () => {
    setErrorMsg('');
    if (!email.trim() || !password) {
      setErrorMsg('Email dan password wajib diisi.');
      return;
    }
    setIsLoading(true);
    const result = await login(email.trim(), password);
    setIsLoading(false);
    if (!result.success) {
      const msg = result.message || 'Email atau password salah.';
      setErrorMsg(msg);
      showToast(msg, 'error');
    } else {
      showToast('Login berhasil! Selamat bekerja di MyHRIS.', 'success');
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
          <View style={[styles.shell, isDesktop && styles.shellDesktop]}>
            {/* Brand Hero Side */}
            <View style={[styles.heroSide, isDesktop && styles.heroSideDesktop]}>
              {/* Subtle organic decorative circles */}
              <View style={styles.decorCircleLarge} pointerEvents="none" />
              <View style={styles.decorCircleSmall} pointerEvents="none" />

              <View style={styles.logoBadge}>
                <MyHrisLogo size={54} variant="dark" />
              </View>
              <Text style={styles.brandEyebrow}>HUMAN RESOURCE PLATFORM</Text>
              <Text style={styles.brandTitle}>MyHRIS</Text>
              <Text style={[styles.brandSub, !isDesktop && { textAlign: 'center' }]}>
                Absensi geolocation, pengajuan cuti berjenjang, evaluasi KPI, dan payroll otomatis dalam satu ruang kerja hangat & modern.
              </Text>

              <View style={styles.featurePills}>
                {[
                  { icon: 'map-marker-check-outline', label: 'GPS Absensi' },
                  { icon: 'chart-arc', label: 'KPI Otomatis' },
                  { icon: 'cash-multiple', label: 'Auto Payroll' },
                ].map((fp) => (
                  <View key={fp.label} style={styles.featureChip}>
                    <MaterialCommunityIcons name={fp.icon as any} size={14} color={Palette.heroAccent} />
                    <Text style={styles.featureChipText}>{fp.label}</Text>
                  </View>
                ))}
              </View>

              <View style={styles.clockPill}>
                <MaterialCommunityIcons name="clock-outline" size={16} color={Palette.heroAccent} />
                <Text style={styles.clockText}>{currentTime} WIB</Text>
              </View>
            </View>

            {/* Login Form Card */}
            <View style={[styles.formCard, isDesktop && styles.formCardDesktop]}>
              <Text style={styles.formTitle}>Selamat Datang</Text>
              <Text style={styles.formSub}>Masuk menggunakan email perusahaan yang terdaftar di MyHRIS.</Text>

              {errorMsg ? (
                <View style={styles.errorBox}>
                  <MaterialCommunityIcons name="alert-circle-outline" size={18} color={Palette.rose} />
                  <Text style={styles.errorText}>{errorMsg}</Text>
                </View>
              ) : null}

              <TextInput
                nativeID="login-email"
                label="Email Perusahaan"
                value={email}
                onChangeText={setEmail}
                mode="outlined"
                keyboardType="email-address"
                autoCapitalize="none"
                autoComplete="email"
                left={<TextInput.Icon icon="email-outline" color={Palette.textMuted} />}
                style={styles.input}
                outlineStyle={styles.inputOutline}
                outlineColor={Palette.border}
                activeOutlineColor={Palette.indigo}
              />

              <TextInput
                nativeID="login-password"
                label="Password"
                value={password}
                onChangeText={setPassword}
                mode="outlined"
                secureTextEntry={!showPassword}
                autoComplete="password"
                left={<TextInput.Icon icon="lock-outline" color={Palette.textMuted} />}
                right={
                  <TextInput.Icon
                    icon={showPassword ? 'eye-off-outline' : 'eye-outline'}
                    color={Palette.textMuted}
                    onPress={() => setShowPassword(!showPassword)}
                  />
                }
                onSubmitEditing={handleLogin}
                style={styles.input}
                outlineStyle={styles.inputOutline}
                outlineColor={Palette.border}
                activeOutlineColor={Palette.indigo}
              />

              <Button
                mode="contained"
                onPress={handleLogin}
                disabled={isLoading}
                loading={isLoading}
                buttonColor={Palette.indigo}
                contentStyle={{ height: 52 }}
                style={styles.loginBtn}
                labelStyle={{ fontSize: 15, fontWeight: '800', letterSpacing: 0.3 }}
              >
                {isLoading ? 'Memverifikasi...' : 'Masuk ke MyHRIS'}
              </Button>
              <Text style={styles.helpHint}>
                Lupa password atau kendala akun? Hubungi Admin HR perusahaan.
              </Text>

              {IS_DEMO_MODE ? (
                <View style={styles.demoBox}>
                  <Text style={styles.demoTitle}>Akun Demo</Text>
                  <View style={styles.demoGrid}>
                    {DEMO_ACCOUNTS.map((acc) => (
                      <Pressable
                        key={acc.email}
                        style={({ pressed }) => [styles.demoCard, pressed && { opacity: 0.78 }]}
                        onPress={() => {
                          setEmail(acc.email);
                          setPassword(acc.password);
                          setErrorMsg('');
                        }}
                      >
                        <Text style={styles.demoCardRole} numberOfLines={1}>{`${acc.role} — ${acc.nama}`}</Text>
                        <Text style={styles.demoCardMeta} numberOfLines={1}>{acc.email}</Text>
                        <Text style={styles.demoCardMeta}>{`pw: ${acc.password}`}</Text>
                      </Pressable>
                    ))}
                  </View>
                </View>
              ) : null}
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Palette.bg },
  scrollContent: { flexGrow: 1, justifyContent: 'center', padding: 20 },
  shell: { width: '100%', maxWidth: 460, alignSelf: 'center', gap: 16 },
  shellDesktop: {
    maxWidth: 960,
    flexDirection: 'row',
    backgroundColor: Palette.surface,
    borderRadius: 34,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: Palette.border,
    ...heroShadow,
  },
  heroSide: {
    backgroundColor: Palette.navy,
    borderRadius: 28,
    padding: 28,
    alignItems: 'center',
    overflow: 'hidden',
    position: 'relative',
  },
  heroSideDesktop: {
    flex: 1.05,
    borderRadius: 0,
    justifyContent: 'center',
    alignItems: 'flex-start',
    padding: 44,
  },
  decorCircleLarge: {
    position: 'absolute',
    width: 240,
    height: 240,
    borderRadius: 120,
    backgroundColor: 'rgba(176,106,62,0.22)',
    top: -70,
    right: -80,
  },
  decorCircleSmall: {
    position: 'absolute',
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: 'rgba(243,199,148,0.12)',
    bottom: -40,
    left: -40,
  },
  logoBadge: {
    width: 72,
    height: 72,
    borderRadius: 24,
    backgroundColor: Palette.primaryLight,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 18,
  },
  logoMonogram: { fontSize: 32, fontWeight: '900', color: Palette.navy },
  brandEyebrow: {
    fontSize: 11,
    fontWeight: '800',
    color: Palette.heroAccent,
    letterSpacing: 1.4,
    marginBottom: 4,
  },
  brandTitle: { fontSize: 32, fontWeight: '900', color: Palette.white, letterSpacing: -0.5 },
  brandSub: {
    fontSize: 13.5,
    color: Palette.onDarkMuted,
    marginTop: 10,
    lineHeight: 21,
  },
  featurePills: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 18,
  },
  featureChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: 'rgba(255,253,249,0.1)',
    borderWidth: 1,
    borderColor: 'rgba(243,199,148,0.25)',
  },
  featureChipText: { fontSize: 11, fontWeight: '700', color: Palette.onDarkMuted },
  clockPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 22,
    backgroundColor: 'rgba(176,106,62,0.28)',
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 999,
  },
  clockText: { color: Palette.heroAccent, fontWeight: '800', fontSize: 13 },
  formCard: {
    backgroundColor: Palette.surface,
    borderRadius: 28,
    padding: 26,
    borderWidth: 1,
    borderColor: Palette.border,
  },
  formCardDesktop: { flex: 1.05, borderRadius: 0, borderWidth: 0, padding: 44, justifyContent: 'center' },
  formTitle: { fontSize: 25, fontWeight: '900', color: Palette.text },
  formSub: { fontSize: 13.5, color: Palette.textMuted, marginTop: 6, marginBottom: 22, lineHeight: 20 },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Palette.roseLight,
    padding: 12,
    borderRadius: 16,
    marginBottom: 14,
  },
  errorText: { color: Palette.roseText, fontSize: 13, fontWeight: '600', flex: 1 },
  input: { marginBottom: 14, backgroundColor: Palette.white },
  inputOutline: { borderRadius: 16 },
  loginBtn: { marginTop: 8, borderRadius: 999 },
  helpHint: { fontSize: 12, color: Palette.textSubtle, textAlign: 'center', marginTop: 16 },
  demoBox: {
    marginTop: 18,
    backgroundColor: Palette.surfaceAlt,
    borderWidth: 1,
    borderColor: Palette.border,
    borderRadius: 18,
    padding: 12,
  },
  demoTitle: {
    fontSize: 11.5,
    fontWeight: '800',
    color: Palette.textMuted,
    marginBottom: 8,
  },
  demoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  demoCard: {
    flexBasis: '48%',
    flexGrow: 1,
    backgroundColor: Palette.white,
    borderWidth: 1,
    borderColor: Palette.border,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  demoCardRole: { fontSize: 11.5, fontWeight: '800', color: Palette.text },
  demoCardMeta: { fontSize: 10, color: Palette.textMuted, marginTop: 2 },
});

export default LoginScreen;
