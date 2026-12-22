import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { ActivityIndicator, Divider, IconButton, Modal, Portal, Text } from 'react-native-paper';
import { Palette, heroShadow } from '../../theme/theme';

type ProtectedModalProps = {
  visible: boolean;
  title: string;
  subtitle?: string;
  busy?: boolean;
  busyLabel?: string;
  maxWidth?: number;
  maxHeight?: number;
  onClose: () => void;
  footer?: React.ReactNode;
  children: React.ReactNode;
};

/**
 * ProtectedModal:
 * - Tidak pernah tertutup saat klik area luar (backdrop) atau tombol back Android.
 * - Hanya bisa ditutup lewat tombol silang (×) atau tombol Batal eksplisit saat tidak sedang memproses.
 * - Saat `busy={true}`, seluruh isi modal terkunci dengan overlay loading agar proses tidak terinterupsi.
 */
export const ProtectedModal: React.FC<ProtectedModalProps> = ({
  visible,
  title,
  subtitle,
  busy = false,
  busyLabel = 'Sedang memproses, mohon tunggu...',
  maxWidth = 560,
  maxHeight = 460,
  onClose,
  footer,
  children,
}) => {
  const safeClose = () => {
    if (busy) return;
    onClose();
  };

  return (
    <Portal>
      <Modal
        visible={visible}
        dismissable={false}
        dismissableBackButton={false}
        onDismiss={safeClose}
        contentContainerStyle={[styles.card, { maxWidth }]}
      >
        {/* Header with explicit X close button */}
        <View style={styles.header}>
          <View style={{ flex: 1, minWidth: 0, paddingRight: 8 }}>
            <Text style={styles.title} numberOfLines={2}>
              {title}
            </Text>
            {subtitle ? (
              <Text style={styles.subtitle} numberOfLines={2}>
                {subtitle}
              </Text>
            ) : null}
          </View>
          <IconButton
            icon="close"
            size={22}
            disabled={busy}
            iconColor={busy ? Palette.textSubtle : Palette.textMuted}
            onPress={safeClose}
            style={styles.closeBtn}
            accessibilityLabel="Tutup modal"
          />
        </View>

        <Divider />

        {/* Body */}
        <View style={styles.bodyWrap}>
          <ScrollView style={{ maxHeight }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
            {children}
          </ScrollView>
        </View>

        {/* Footer */}
        {footer ? (
          <>
            <Divider style={{ marginTop: 12 }} />
            <View style={styles.footer}>{footer}</View>
          </>
        ) : null}

        {/* Non-interruptible busy shield */}
        {busy && (
          <View style={styles.busyOverlay} pointerEvents="auto">
            <View style={styles.busyBox}>
              <ActivityIndicator size="large" color={Palette.indigo} />
              <Text style={styles.busyText}>{busyLabel}</Text>
            </View>
          </View>
        )}
      </Modal>
    </Portal>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: Palette.surface,
    margin: 16,
    borderRadius: 28,
    width: '94%',
    alignSelf: 'center',
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: Palette.border,
    ...heroShadow,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingLeft: 20,
    paddingRight: 8,
    paddingVertical: 12,
  },
  title: {
    fontSize: 17,
    fontWeight: '800',
    color: Palette.text,
  },
  subtitle: {
    fontSize: 12,
    color: Palette.textMuted,
    marginTop: 2,
  },
  closeBtn: {
    margin: 0,
  },
  bodyWrap: {
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 6,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 20,
    paddingVertical: 14,
    flexWrap: 'wrap',
  },
  busyOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(250,243,235,0.86)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 50,
    padding: 20,
  },
  busyBox: {
    backgroundColor: Palette.surface,
    borderRadius: 22,
    paddingHorizontal: 26,
    paddingVertical: 22,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Palette.border,
    gap: 12,
  },
  busyText: {
    fontSize: 13,
    fontWeight: '700',
    color: Palette.indigo,
    textAlign: 'center',
  },
});
