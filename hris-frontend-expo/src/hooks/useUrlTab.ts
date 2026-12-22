import { useState, useEffect, useCallback } from 'react';
import { Platform } from 'react-native';

/**
 * Menyinkronkan tab aktif dengan URL hash browser (`#/tabKey`) khusus di Web
 * sehingga refresh halaman (F5) dan tombol Back/Forward browser tetap mempertahankan posisi menu.
 */
export function useUrlTab(defaultKey: string, allowedKeys: string[]) {
  const readHashKey = useCallback((): string => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return defaultKey;
    const raw = window.location.hash.replace(/^#\/?/, '').trim();
    if (raw && allowedKeys.includes(raw)) return raw;
    return defaultKey;
  }, [defaultKey, allowedKeys]);

  const [activeKey, setActiveKeyState] = useState<string>(() => readHashKey());

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    if (!window.location.hash) {
      window.history.replaceState(null, '', `#/${activeKey}`);
    }
    const onHashChange = () => {
      const next = readHashKey();
      setActiveKeyState(next);
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [activeKey, readHashKey]);

  const setActiveKey = useCallback((nextKey: string) => {
    setActiveKeyState(nextKey);
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      const targetHash = `#/${nextKey}`;
      if (window.location.hash !== targetHash) {
        window.location.hash = targetHash;
      }
    }
  }, []);

  return [activeKey, setActiveKey] as const;
}
