import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Text } from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Palette } from '../../theme/theme';

type EmptyStateProps = {
  icon?: any;
  title: string;
  subtitle?: string;
  actionLabel?: string;
  onAction?: () => void;
};

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon = 'inbox-outline',
  title,
  subtitle,
  actionLabel,
  onAction,
}) => (
  <View style={styles.container}>
    <View style={styles.iconCircle}>
      <MaterialCommunityIcons name={icon} size={32} color={Palette.primary} />
    </View>
    <Text style={styles.title}>{title}</Text>
    {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
    {actionLabel && onAction ? (
      <Button mode="contained" onPress={onAction} style={styles.btn}>
        {actionLabel}
      </Button>
    ) : null}
  </View>
);

const styles = StyleSheet.create({
  container: { alignItems: 'center', justifyContent: 'center', padding: 32 },
  iconCircle: {
    width: 68,
    height: 68,
    borderRadius: 26,
    backgroundColor: Palette.primaryLight,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 14,
  },
  title: { fontSize: 16, fontWeight: '800', color: Palette.text, textAlign: 'center' },
  subtitle: { fontSize: 13, color: Palette.textMuted, textAlign: 'center', marginTop: 6, maxWidth: 320, lineHeight: 19 },
  btn: { marginTop: 16, borderRadius: 999 },
});
