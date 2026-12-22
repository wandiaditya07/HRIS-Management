import React, { createContext, useContext, useState, ReactNode, useCallback } from 'react';
import { StyleSheet, View } from 'react-native';
import { Snackbar, Text } from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Palette } from '../../theme/theme';

type ToastVariant = 'success' | 'error' | 'info';

interface ToastContextType {
  showToast: (message: string, variant?: ToastVariant) => void;
}

const ToastContext = createContext<ToastContextType>({ showToast: () => {} });

export const ToastProvider = ({ children }: { children: ReactNode }) => {
  const [visible, setVisible] = useState(false);
  const [message, setMessage] = useState('');
  const [variant, setVariant] = useState<ToastVariant>('info');

  const showToast = useCallback((msg: string, type: ToastVariant = 'info') => {
    setMessage(msg);
    setVariant(type);
    setVisible(true);
  }, []);

  const bgMap: Record<ToastVariant, string> = {
    success: Palette.emerald,
    error: Palette.rose,
    info: Palette.navy,
  };

  const iconMap: Record<ToastVariant, any> = {
    success: 'check-circle',
    error: 'alert-circle',
    info: 'information',
  };

  return (
    <ToastContext.Provider value={{ showToast }}>
      <View style={{ flex: 1 }}>
        {children}
        <Snackbar
          visible={visible}
          onDismiss={() => setVisible(false)}
          duration={3200}
          style={[styles.snackbar, { backgroundColor: bgMap[variant] }]}
          action={{
            label: 'Tutup',
            textColor: '#FFFFFF',
            onPress: () => setVisible(false),
          }}
        >
          <View style={styles.row}>
            <MaterialCommunityIcons name={iconMap[variant]} size={18} color="#FFFFFF" />
            <Text style={styles.text}>{message}</Text>
          </View>
        </Snackbar>
      </View>
    </ToastContext.Provider>
  );
};

export const useToast = () => useContext(ToastContext);

const styles = StyleSheet.create({
  snackbar: { borderRadius: 999, marginBottom: 18, marginHorizontal: 18 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  text: { color: '#FFFFFF', fontSize: 13, fontWeight: '600', flexShrink: 1 },
});
