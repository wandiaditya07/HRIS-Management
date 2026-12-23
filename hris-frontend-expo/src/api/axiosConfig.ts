import axios from 'axios';
import { Platform } from 'react-native';
import { API_URL } from '@env';

const IS_DEMO_MODE =
  Platform.OS === 'web' && process.env.EXPO_PUBLIC_DEMO_MODE === 'true';

const resolveBaseURL = (): string => {
  if (IS_DEMO_MODE) return '/api';
  // Pada Web, otomatis ikuti hostname browser agar tidak pernah kena IP lama / cache
  if (Platform.OS === 'web' && typeof window !== 'undefined' && window.location?.hostname) {
    return `${window.location.protocol}//${window.location.hostname}:5000/api`;
  }
  return process.env.EXPO_PUBLIC_API_URL || API_URL || 'http://localhost:5000/api';
};

const baseURL = resolveBaseURL();

/** Origin server tanpa suffix `/api` untuk mengakses file statis `/uploads/...` */
export const API_ROOT_URL = IS_DEMO_MODE ? '' : baseURL.replace(/\/api\/?$/, '');

const api = axios.create({
  baseURL,
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
    'ngrok-skip-browser-warning': 'true',
  },
});

if (IS_DEMO_MODE) {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const { demoAdapter } = require('../demo/demoAdapter');
  api.defaults.adapter = demoAdapter;
}

export default api;
