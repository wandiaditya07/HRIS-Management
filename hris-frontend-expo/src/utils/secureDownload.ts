import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FileSystem from 'expo-file-system';
import api from '../api/axiosConfig';

/**
 * Mengunduh file terproteksi (PDF / Excel) menggunakan header Authorization Bearer
 * tanpa menaruh JWT token di URL query string.
 */
export async function downloadProtectedFile(
  endpoint: string,
  fallbackFilename: string,
  mimeType: string
): Promise<{ success: boolean; message?: string }> {
  try {
    if (Platform.OS === 'web') {
      const response = await api.get(endpoint, { responseType: 'blob' });
      const disposition = String(response.headers?.['content-disposition'] || '');
      const match = disposition.match(/filename="?([^";]+)"?/i);
      const filename = match?.[1] || fallbackFilename;

      const blob = new Blob([response.data], { type: mimeType || response.data?.type || 'application/octet-stream' });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => window.URL.revokeObjectURL(url), 1000);
      return { success: true };
    }

    // Native (Android / iOS): download dengan header Authorization ke direktori cache
    const token = await AsyncStorage.getItem('userToken');
    const baseUrl = String(api.defaults.baseURL || '').replace(/\/$/, '');
    const fullUrl = `${baseUrl}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`;
    const targetUri = `${FileSystem.documentDirectory || FileSystem.cacheDirectory}${fallbackFilename}`;

    const res = await FileSystem.downloadAsync(fullUrl, targetUri, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (res.status < 200 || res.status >= 300) {
      return { success: false, message: `Server menolak unduhan (HTTP ${res.status}).` };
    }
    return { success: true, message: `File disimpan ke: ${res.uri}` };
  } catch (err: any) {
    console.error('[DOWNLOAD] Error:', err);
    return {
      success: false,
      message: err?.response?.data?.message || 'Gagal mengunduh file dari server.',
    };
  }
}
