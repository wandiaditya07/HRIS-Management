import React from 'react';
import { StyleSheet, View } from 'react-native';
import { ActivityIndicator, Portal, Text } from 'react-native-paper';
import { Palette } from '../../theme/theme';

type ProcessingOverlayProps = {
  visible: boolean;
  label?: string;
};

/**
 * Overlay layar penuh untuk mengunci interaksi selama proses penting berlangsung
 * (misal: upload selfie absensi, auto-generate KPI, finalisasi/reset payroll).
 */
export const ProcessingOverlay: React.FC<ProcessingOverlayProps> = ({
  visible,
  label = 'Sedang memproses, jangan tutup halaman...',
}) => {
  if (!visible) return null;

  return (
    <Portal>
      <View style={styles.backdrop} pointerEvents="auto">
        <View style={styles.box}>
          <ActivityIndicator size="large" color={Palette.indigo} />
          <Text style={styles.label}>{label}</Text>
          <Text style={styles.hint}>Proses tidak dapat diinterupsi hingga selesai.</Text>
        </View>
      </View>
    </Portal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(44, 26, 18, 0.56)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 9999,
    padding: 24,
  },
  box: {
    backgroundColor: Palette.surface,
    borderRadius: 26,
    paddingHorizontal: 28,
    paddingVertical: 24,
    alignItems: 'center',
    gap: 10,
    maxWidth: 320,
    width: '100%',
    borderWidth: 1,
    borderColor: Palette.border,
  },
  label: {
    fontSize: 14,
    fontWeight: '800',
    color: Palette.text,
    textAlign: 'center',
  },
  hint: {
    fontSize: 12,
    color: Palette.textMuted,
    textAlign: 'center',
  },
});
