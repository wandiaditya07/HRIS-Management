import React, { useState, useEffect } from 'react';
import { View, StyleSheet, TouchableOpacity, Modal, useWindowDimensions, ScrollView } from 'react-native';
import { Text, Button, IconButton, useTheme, Card } from 'react-native-paper';

interface CustomRangeCalendarProps {
  visible: boolean;
  onDismiss: () => void;
  onConfirm: (startDate: Date, endDate: Date) => void;
}

const CustomRangeCalendar: React.FC<CustomRangeCalendarProps> = ({ visible, onDismiss, onConfirm }) => {
  const theme = useTheme();
  const { width, height } = useWindowDimensions();
  const isDesktop = width > 768; 

  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [startDate, setStartDate] = useState<Date | null>(null);
  const [endDate, setEndDate] = useState<Date | null>(null);
  const [isYearView, setIsYearView] = useState(false); // Mode Tahun

  useEffect(() => {
    if (visible) {
      setStartDate(null);
      setEndDate(null);
      setCurrentMonth(new Date());
      setIsYearView(false);
    }
  }, [visible]);

  const getDaysInMonth = (year: number, month: number) => new Date(year, month + 1, 0).getDate();
  const getFirstDayOfMonth = (year: number, month: number) => new Date(year, month, 1).getDay();

  const handleDayPress = (day: number) => {
    const selected = new Date(currentMonth.getFullYear(), currentMonth.getMonth(), day);
    if (!startDate || (startDate && endDate)) {
      setStartDate(selected);
      setEndDate(null);
    } else {
      if (selected < startDate) {
        setStartDate(selected); 
      } else {
        setEndDate(selected);
      }
    }
  };

  const handleConfirm = () => {
    if (startDate) {
      onConfirm(startDate, endDate || startDate);
    }
  };

  const changeMonth = (delta: number) => {
    const newDate = new Date(currentMonth.setMonth(currentMonth.getMonth() + delta));
    setCurrentMonth(new Date(newDate));
  };

  const handleYearSelect = (year: number) => {
    const newDate = new Date(currentMonth);
    newDate.setFullYear(year);
    setCurrentMonth(newDate);
    setIsYearView(false); // Kembali ke tanggal
  };

  const renderYears = () => {
    const currentYear = new Date().getFullYear();
    const years = [];
    // Tampilkan 100 tahun ke belakang sampai 10 tahun ke depan
    for (let y = currentYear - 100; y <= currentYear + 10; y++) {
      const isSelected = currentMonth.getFullYear() === y;
      years.push(
        <TouchableOpacity 
          key={y} 
          style={[styles.yearCell, isSelected && { backgroundColor: theme.colors.primaryContainer }]}
          onPress={() => handleYearSelect(y)}
        >
          <Text style={{ fontSize: 16, fontWeight: isSelected ? 'bold' : 'normal', color: '#333' }}>{y}</Text>
        </TouchableOpacity>
      );
    }
    return (
      <ScrollView style={{height: 300}}>
        <View style={styles.yearsGrid}>{years}</View>
      </ScrollView>
    );
  };

  const renderCalendar = () => {
    const year = currentMonth.getFullYear();
    const month = currentMonth.getMonth();
    const daysInMonth = getDaysInMonth(year, month);
    const firstDay = getFirstDayOfMonth(year, month);

    const days = [];
    for (let i = 0; i < firstDay; i++) {
      days.push(<View key={`empty-${i}`} style={styles.dayCell} />);
    }

    for (let day = 1; day <= daysInMonth; day++) {
      const date = new Date(year, month, day);
      let isSelected = false;
      let isRange = false;

      if (startDate && date.getTime() === startDate.getTime()) isSelected = true;
      if (endDate && date.getTime() === endDate.getTime()) isSelected = true;
      if (startDate && endDate && date > startDate && date < endDate) isRange = true;

      days.push(
        <TouchableOpacity 
          key={day} 
          style={[
            styles.dayCell, 
            isSelected && { backgroundColor: theme.colors.primary, borderRadius: 20 },
            isRange && { backgroundColor: theme.colors.primaryContainer }
          ]} 
          onPress={() => handleDayPress(day)}
        >
          <Text style={{ color: isSelected ? '#FFF' : theme.colors.onSurface }}>{day}</Text>
        </TouchableOpacity>
      );
    }
    return <View style={styles.daysGrid}>{days}</View>;
  };

  return (
    <Modal 
      visible={visible} 
      transparent={true} 
      animationType="fade" 
      onRequestClose={onDismiss}
      statusBarTranslucent={true} 
    >
      <View style={[styles.modalOverlay, { width, height }]}>
        <View style={[styles.calendarContainer, isDesktop && styles.calendarContainerDesktop]}>
          <Card style={styles.card}>
            <Card.Content>
              <View style={styles.header}>
                {!isYearView && <IconButton icon="chevron-left" onPress={() => changeMonth(-1)} />}
                
                <TouchableOpacity onPress={() => setIsYearView(!isYearView)}>
                  <Text style={styles.monthTitle}>
                    {currentMonth.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' })} 
                    <Text style={{fontSize: 12, color: 'gray'}}> (Ubah Thn)</Text>
                  </Text>
                </TouchableOpacity>

                {!isYearView && <IconButton icon="chevron-right" onPress={() => changeMonth(1)} />}
              </View>

              {!isYearView && (
                <View style={styles.weekRow}>
                  {['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'].map(d => (
                    <Text key={d} style={styles.dayHeader}>{d}</Text>
                  ))}
                </View>
              )}

              {isYearView ? renderYears() : renderCalendar()}

              <View style={styles.infoContainer}>
                <Text>Mulai: {startDate ? startDate.toLocaleDateString('id-ID') : '-'}</Text>
                <Text>Sampai: {endDate ? endDate.toLocaleDateString('id-ID') : '-'}</Text>
              </View>

              <View style={styles.actions}>
                <Button onPress={onDismiss}>Batal</Button>
                <Button mode="contained" onPress={handleConfirm} disabled={!startDate} buttonColor={theme.colors.primary}>
                  Pilih
                </Button>
              </View>
            </Card.Content>
          </Card>
        </View>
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
  },
  calendarContainer: {
    width: '90%', 
    maxWidth: 400, 
  },
  calendarContainerDesktop: {
    width: 400, 
  },
  card: {
    backgroundColor: '#FFF',
    borderRadius: 10,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  monthTitle: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  weekRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: 10,
  },
  dayHeader: {
    width: 35,
    textAlign: 'center',
    fontWeight: 'bold',
    color: 'gray',
  },
  daysGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  dayCell: {
    width: '14.28%', 
    aspectRatio: 1,
    justifyContent: 'center',
    alignItems: 'center',
    marginVertical: 2,
  },
  yearsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center'
  },
  yearCell: {
    width: '25%', 
    padding: 10,
    alignItems: 'center',
    borderWidth: 0.5,
    borderColor: '#eee'
  },
  infoContainer: {
    marginTop: 20,
    marginBottom: 10,
    padding: 10,
    backgroundColor: '#f0f0f0',
    borderRadius: 5,
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
  }
});

export default CustomRangeCalendar;
