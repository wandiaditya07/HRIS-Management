import React from 'react';
import { StyleSheet, View, TouchableOpacity, StyleProp, ViewStyle } from 'react-native';
import { Text } from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Palette, softCardShadow } from '../../theme/theme';

type StatCardProps = {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: any;
  accentColor?: string;
  accentBg?: string;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  compactValue?: boolean;
};

export const StatCard: React.FC<StatCardProps> = ({
  title,
  value,
  subtitle,
  icon,
  accentColor = Palette.indigo,
  accentBg = Palette.primaryLight,
  onPress,
  style,
  compactValue = false,
}) => {
  const Wrapper: any = onPress ? TouchableOpacity : View;
  const valStr = String(value);
  const isLongVal = valStr.length >= 12 || compactValue;

  return (
    <Wrapper style={[styles.card, style]} onPress={onPress} activeOpacity={0.8}>
      <View style={styles.topRow}>
        <View style={[styles.iconBox, { backgroundColor: accentBg }]}>
          <MaterialCommunityIcons name={icon} size={19} color={accentColor} />
        </View>
        {onPress && <MaterialCommunityIcons name="chevron-right" size={18} color={Palette.textSubtle} />}
      </View>
      <Text
        style={[styles.value, isLongVal && styles.valueCompact]}
        numberOfLines={2}
      >
        {value}
      </Text>
      <Text style={styles.title} numberOfLines={1}>
        {title}
      </Text>
      {subtitle ? (
        <Text style={styles.subtitle} numberOfLines={2}>
          {subtitle}
        </Text>
      ) : null}
    </Wrapper>
  );
};

const styles = StyleSheet.create({
  card: {
    flexGrow: 1,
    flexShrink: 1,
    minWidth: 0,
    backgroundColor: Palette.surface,
    borderRadius: 24,
    padding: 18,
    borderWidth: 1,
    borderColor: Palette.border,
    overflow: 'hidden',
    ...softCardShadow,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  iconBox: {
    width: 42,
    height: 42,
    borderRadius: 15,
    justifyContent: 'center',
    alignItems: 'center',
  },
  value: {
    fontSize: 20,
    fontWeight: '800',
    color: Palette.text,
    lineHeight: 25,
  },
  valueCompact: {
    fontSize: 16,
    lineHeight: 21,
  },
  title: {
    fontSize: 12,
    fontWeight: '700',
    color: Palette.textMuted,
    marginTop: 4,
  },
  subtitle: {
    fontSize: 11,
    color: Palette.textSubtle,
    marginTop: 3,
    lineHeight: 15,
  },
});
