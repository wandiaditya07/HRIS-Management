import axios from 'axios';
import { Platform } from 'react-native';
import { API_URL } from '@env';

const resolveBaseURL = (): string => {
  // Pada Web, otomatis ikuti hostname browser agar tidak pernah kena IP lama / cache
  if (Platform.OS === 'web' && typeof window !== 'undefined' && window.location?.hostname) {
    return `${window.location.protocol}//${window.location.hostname}:5000/api`;
  }
  return process.env.EXPO_PUBLIC_API_URL || API_URL || 'http://localhost:5000/api';
};

const baseURL = resolveBaseURL();

/** Origin server tanpa suffix `/api` untuk mengakses file statis `/uploads/...` */
export const API_ROOT_URL = baseURL.replace(/\/api\/?$/, '');

console.log('API Base URL:', baseURL);

const api = axios.create({
  baseURL,
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
    'ngrok-skip-browser-warning': 'true',
  },
});

export default api;
