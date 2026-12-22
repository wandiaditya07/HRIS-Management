import React from 'react';
import { View, StyleSheet } from 'react-native';
import { ActivityIndicator } from 'react-native-paper';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useAuth } from '../context/AuthContext';
import { Palette } from '../theme/theme';
import { shouldUseAdminShell } from '../utils/permissions';

import LoginScreen from '../screens/auth/LoginScreen';
import EmployeeShell from './EmployeeShell';
import AdminShell from './AdminShell';

const Stack = createNativeStackNavigator();

const SplashScreen = () => (
  <View style={styles.container}>
    <ActivityIndicator size="large" color={Palette.indigo} />
  </View>
);

const AppNavigator = () => {
  const { token, isLoading, user } = useAuth();
  const role = user?.role || user?.role_name;
  const hasSession = Boolean(token && user && role);

  if (isLoading) {
    return <SplashScreen />;
  }

  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      {hasSession ? (
        shouldUseAdminShell(user) ? (
          <Stack.Screen name="AdminApp" component={AdminShell} />
        ) : (
          <Stack.Screen name="EmployeeApp" component={EmployeeShell} />
        )
      ) : (
        <Stack.Screen name="Login" component={LoginScreen} />
      )}
    </Stack.Navigator>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: Palette.bg },
});

export default AppNavigator;
