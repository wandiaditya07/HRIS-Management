import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { Palette } from '../../theme/theme';

type StatusBadgeProps = {
  label: string;
  tone?: 'success' | 'warning' | 'danger' | 'info' | 'neutral';
};

const inferTone = (label: string): StatusBadgeProps['tone'] => {
  const lower = String(label || '').trim().toLowerCase();

  // Check negative/danger states first
  if (
    lower === 'grade d' ||
    lower === 'd' ||
    ['rejected', 'ditolak', 'alpha', 'terlambat', 'gagal'].some((k) => lower.includes(k))
  ) {
    return 'danger';
  }

  // Check neutral / unstarted / waiting states BEFORE positive states
  if (
    ['belum absen', 'belum dinilai', 'memuat', 'belum final', 'belum ada', 'menunggu finalisasi'].some((k) =>
      lower.includes(k)
    )
  ) {
    return 'neutral';
  }

  // Check warning / pending / remote states
  if (
    lower === 'grade b' ||
    lower === 'b' ||
    ['pending', 'menunggu', 'luar kantor', 'wfh', 'work from home', 'sedang diproses', 'draft', 'sudah absen masuk'].some(
      (k) => lower.includes(k)
    )
  ) {
    return 'warning';
  }

  // Check info states
  if (
    lower === 'grade c' ||
    lower === 'c' ||
    ['lembur', 'cuti', 'izin', 'role:', 'nik:', 'officer', 'manager', 'direktur', 'admin'].some((k) =>
      lower.includes(k)
    )
  ) {
    return 'info';
  }

  // Check positive / approved states strictly
  if (
    lower === 'grade a' ||
    lower === 'a' ||
    ['approved', 'disetujui', 'on-site', 'tepat waktu', 'hadir', 'siap diunduh', 'sudah pulang', 'final'].some((k) =>
      lower.includes(k)
    )
  ) {
    return 'success';
  }

  return 'neutral';
};

const TONE_MAP = {
  success: { bg: Palette.emeraldLight, fg: Palette.sageText, border: '#BBDAC7' },
  warning: { bg: Palette.amberLight, fg: Palette.amberText, border: '#F0CFA0' },
  danger: { bg: Palette.roseLight, fg: Palette.roseText, border: '#EBC3BD' },
  info: { bg: Palette.primaryLight, fg: Palette.indigo, border: '#DEC5AD' },
  neutral: { bg: Palette.surfaceAlt, fg: Palette.textMuted, border: Palette.sandLine },
};

export const StatusBadge: React.FC<StatusBadgeProps> = ({ label, tone }) => {
  const resolved = tone || inferTone(label) || 'neutral';
  const palette = TONE_MAP[resolved];

  return (
    <View style={[styles.badge, { backgroundColor: palette.bg, borderColor: palette.border }]}>
      <Text style={[styles.text, { color: palette.fg }]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  badge: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
    alignSelf: 'flex-start',
    borderWidth: 1,
    maxWidth: '100%',
  },
  text: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
});
