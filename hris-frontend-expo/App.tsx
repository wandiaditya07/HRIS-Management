import 'react-native-gesture-handler';
import React, { useEffect } from 'react';
import { Platform, Text as RNText, View, ActivityIndicator } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { Provider as PaperProvider } from 'react-native-paper';
import {
  useFonts,
  Nunito_400Regular,
  Nunito_500Medium,
  Nunito_600SemiBold,
  Nunito_700Bold,
  Nunito_800ExtraBold,
  Nunito_900Black,
} from '@expo-google-fonts/nunito';
import { AuthProvider } from './src/context/AuthContext';
import { ToastProvider } from './src/components/ui/ToastContext';
import AppNavigator from './src/navigation/AppNavigator';
import { AppTheme, FontFamily, Palette } from './src/theme/theme';

// Apply rounded Nunito as the default font on native RNText
if (Platform.OS !== 'web') {
  const defaultText = RNText as any;
  defaultText.defaultProps = defaultText.defaultProps || {};
  defaultText.defaultProps.style = [{ fontFamily: FontFamily.regular }, defaultText.defaultProps.style];
}

export default function App() {
  const [fontsLoaded] = useFonts({
    Nunito_400Regular,
    Nunito_500Medium,
    Nunito_600SemiBold,
    Nunito_700Bold,
    Nunito_800ExtraBold,
    Nunito_900Black,
  });

  // Inject Google Font Nunito & safe global font rules on Web (preserves icon fonts!)
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;

    const linkId = 'myhris-nunito-font';
    if (!document.getElementById(linkId)) {
      const link = document.createElement('link');
      link.id = linkId;
      link.rel = 'stylesheet';
      link.href = 'https://fonts.googleapis.com/css2?family=Nunito:wght@400;500;600;700;800;900&display=swap';
      document.head.appendChild(link);
    }

    const styleId = 'myhris-global-font-style';
    if (!document.getElementById(styleId)) {
      const style = document.createElement('style');
      style.id = styleId;
      style.textContent = `
        html, body, #root, input, textarea, select, button {
          font-family: 'Nunito', 'Nunito_400Regular', system-ui, -apple-system, sans-serif;
          -webkit-font-smoothing: antialiased;
          -moz-osx-font-smoothing: grayscale;
          background-color: ${Palette.bg};
        }
        body {
          color: ${Palette.text};
        }
        ::selection {
          background-color: ${Palette.primaryLight};
          color: ${Palette.navy};
        }
      `;
      document.head.appendChild(style);
    }
    document.title = 'MyHRIS — Workspace & Payroll';

    // Set dynamic SVG favicon matching Logo #5 (Espresso & Caramel/Gold)
    const favId = 'myhris-dynamic-favicon';
    if (!document.getElementById(favId)) {
      const svgIcon = encodeURIComponent(
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" fill="none"><rect width="120" height="120" rx="28" fill="#2C1A12"/><path d="M 27 33 A 43 43 0 0 1 93 33" stroke="#F3C794" stroke-width="5.8" stroke-linecap="round"/><path d="M 93 87 A 43 43 0 0 1 27 87" stroke="#C98552" stroke-width="5.8" stroke-linecap="round"/><path d="M 22 73 V 48 L 42 64 L 62 48 V 73" stroke="#FAF3EB" stroke-width="10.6" stroke-linecap="round" stroke-linejoin="round"/><path d="M 62 60.5 H 95" stroke="#FAF3EB" stroke-width="10.2" stroke-linecap="round"/><path d="M 95 48 V 73" stroke="#FAF3EB" stroke-width="10.6" stroke-linecap="round"/></svg>`
      );
      const fav = document.createElement('link');
      fav.id = favId;
      fav.rel = 'icon';
      fav.type = 'image/svg+xml';
      fav.href = `data:image/svg+xml,${svgIcon}`;
      document.head.appendChild(fav);
    }
  }, []);

  if (!fontsLoaded && Platform.OS !== 'web') {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: Palette.bg }}>
        <ActivityIndicator size="large" color={Palette.indigo} />
      </View>
    );
  }

  return (
    <PaperProvider theme={AppTheme}>
      <ToastProvider>
        <AuthProvider>
          <NavigationContainer>
            <AppNavigator />
          </NavigationContainer>
        </AuthProvider>
      </ToastProvider>
    </PaperProvider>
  );
}
