import React, { useState } from 'react';
import { View, StyleSheet, ScrollView, TouchableOpacity, Modal } from 'react-native';
import { Text, Button, Card, useTheme } from 'react-native-paper';

interface CustomTimePickerProps {
  visible: boolean;
  onDismiss: () => void;
  onConfirm: (time: Date) => void;
  title?: string;
}

const CustomTimePicker: React.FC<CustomTimePickerProps> = ({ visible, onDismiss, onConfirm, title = "Pilih Waktu" }) => {
  const theme = useTheme();
  const [selectedHour, setSelectedHour] = useState('08');
  const [selectedMinute, setSelectedMinute] = useState('00');

  const hours = Array.from({ length: 24 }, (_, i) => i.toString().padStart(2, '0'));
  const minutes = Array.from({ length: 12 }, (_, i) => (i * 5).toString().padStart(2, '0')); // Interval 5 menit biar ga kepanjangan

  const handleConfirm = () => {
    const now = new Date();
    now.setHours(parseInt(selectedHour), parseInt(selectedMinute), 0, 0);
    onConfirm(now);
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onDismiss}>
      <View style={styles.modalOverlay}>
        <Card style={styles.card}>
          <Card.Title title={title} titleStyle={{textAlign: 'center'}} />
          <Card.Content>
            <View style={styles.pickerContainer}>
              {/* Kolom Jam */}
              <View style={styles.column}>
                <Text style={styles.columnHeader}>Jam</Text>
                <ScrollView style={styles.scroll} showsVerticalScrollIndicator={false}>
                  {hours.map(h => (
                    <TouchableOpacity 
                      key={h} 
                      style={[styles.item, selectedHour === h && { backgroundColor: theme.colors.primaryContainer }]}
                      onPress={() => setSelectedHour(h)}
                    >
                      <Text style={[styles.text, selectedHour === h && { color: theme.colors.primary, fontWeight: 'bold' }]}>{h}</Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>

              <Text style={styles.separator}>:</Text>

              {/* Kolom Menit */}
              <View style={styles.column}>
                <Text style={styles.columnHeader}>Menit</Text>
                <ScrollView style={styles.scroll} showsVerticalScrollIndicator={false}>
                  {minutes.map(m => (
                    <TouchableOpacity 
                      key={m} 
                      style={[styles.item, selectedMinute === m && { backgroundColor: theme.colors.primaryContainer }]}
                      onPress={() => setSelectedMinute(m)}
                    >
                      <Text style={[styles.text, selectedMinute === m && { color: theme.colors.primary, fontWeight: 'bold' }]}>{m}</Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>
            </View>

            <View style={styles.actions}>
              <Button onPress={onDismiss}>Batal</Button>
              <Button mode="contained" onPress={handleConfirm}>Pilih</Button>
            </View>
          </Card.Content>
        </Card>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  card: {
    width: '90%',
    maxWidth: 350,
    backgroundColor: '#FFF',
    borderRadius: 10,
    maxHeight: 400,
  },
  pickerContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    height: 200,
  },
  column: {
    width: 80,
    alignItems: 'center',
    height: '100%',
  },
  columnHeader: {
    fontWeight: 'bold',
    marginBottom: 5,
  },
  scroll: {
    width: '100%',
  },
  item: {
    paddingVertical: 10,
    alignItems: 'center',
    borderRadius: 5,
  },
  text: {
    fontSize: 18,
  },
  separator: {
    fontSize: 30,
    fontWeight: 'bold',
    marginHorizontal: 10,
    paddingBottom: 20, // Align with items
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginTop: 20,
    gap: 10,
  }
});

export default CustomTimePicker;
