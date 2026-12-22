import React from 'react';
import { Button, Dialog, Portal, Text } from 'react-native-paper';
import { Palette } from '../../theme/theme';

type ConfirmDialogProps = {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
};

/**
 * ConfirmDialog terproteksi:
 * - Tidak tertutup saat klik di luar dialog atau tombol back Android.
 * - Saat `loading={true}`, kedua tombol terkunci agar proses tidak dapat diinterupsi.
 */
export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  visible,
  title,
  message,
  confirmLabel = 'Ya, Lanjutkan',
  cancelLabel = 'Batal',
  destructive = false,
  loading = false,
  onConfirm,
  onCancel,
}) => {
  const safeCancel = () => {
    if (loading) return;
    onCancel();
  };

  return (
    <Portal>
      <Dialog
        visible={visible}
        dismissable={false}
        dismissableBackButton={false}
        onDismiss={safeCancel}
        style={{ borderRadius: 28, backgroundColor: Palette.surface, borderWidth: 1, borderColor: Palette.border }}
      >
        <Dialog.Title style={{ fontWeight: '800', color: Palette.text }}>{title}</Dialog.Title>
        <Dialog.Content>
          <Text style={{ color: Palette.textMuted, fontSize: 14, lineHeight: 20 }}>
            {loading ? 'Sedang memproses, mohon jangan tutup atau membatalkan...' : message}
          </Text>
        </Dialog.Content>
        <Dialog.Actions style={{ paddingHorizontal: 18, paddingBottom: 18, gap: 6 }}>
          <Button onPress={safeCancel} disabled={loading} textColor={Palette.textMuted} style={{ borderRadius: 999 }}>
            {cancelLabel}
          </Button>
          <Button
            mode="contained"
            onPress={onConfirm}
            loading={loading}
            disabled={loading}
            buttonColor={destructive ? Palette.rose : Palette.indigo}
            style={{ borderRadius: 999 }}
          >
            {loading ? 'Memproses...' : confirmLabel}
          </Button>
        </Dialog.Actions>
      </Dialog>
    </Portal>
  );
};
