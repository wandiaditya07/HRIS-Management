import React, { createContext, useState, useContext, useEffect, ReactNode } from 'react';
import { Alert } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import api from '../api/axiosConfig';
import { User } from '../types'; 

interface AuthContextType {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<{ success: boolean; message?: string }>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const logout = async () => {
    console.log('[AUTH] Logging out...');
    setToken(null);
    setUser(null);
    delete api.defaults.headers.common['Authorization'];
    await AsyncStorage.removeItem('userToken');
    await AsyncStorage.removeItem('userData');
  };

  const fetchFullUserData = async () => {
    try {
      console.log('[AUTH] Fetching full user data...');
      const response = await api.get('/auth/me');
      if (response.data.success) {
        const userData = response.data.user;
        setUser(userData);
        await AsyncStorage.setItem('userData', JSON.stringify(userData));
        console.log('[AUTH] User data updated from API');
      } 
    } catch (e: any) {
      console.error('[AUTH] Gagal fetch user data:', e.message);
      if (e.response && e.response.status === 401) {
          console.log('[AUTH] Token expired (401) detected during fetch.');
          logout();
      }
    }
  };

  useEffect(() => {
    const interceptor = api.interceptors.response.use(
      (response) => response,
      (error) => {
        if (error.response && error.response.status === 401) {
          console.log('[AUTH] Interceptor: Token expired (401). Logging out...');
          logout();
        }
        return Promise.reject(error);
      }
    );
    return () => { api.interceptors.response.eject(interceptor); };
  }, [logout]);

  useEffect(() => {
    const loadToken = async () => {
      setIsLoading(true);
      try {
        const storedToken = await AsyncStorage.getItem('userToken');
        const storedUser = await AsyncStorage.getItem('userData');
        
        console.log('[AUTH] Token di Storage:', !!storedToken);
        console.log('[AUTH] User di Storage:', !!storedUser);

        if (storedToken) {
          setToken(storedToken);
          api.defaults.headers.common['Authorization'] = `Bearer ${storedToken}`;
          
          if (storedUser) {
              try {
                const parsedUser = JSON.parse(storedUser);
                setUser(parsedUser);
                console.log('[AUTH] User restored from cache:', parsedUser.email);
              } catch (e) { 
                console.error("[AUTH] Error parsing user cache", e); 
              }
          }

          await fetchFullUserData(); 
        }
      } catch (e) { 
        console.error('[AUTH] Gagal load token', e); 
      } finally {
        setIsLoading(false); 
      }
    };
    loadToken();
  }, []);

  const login = async (email: string, password: string) => {
    try {
      const response = await api.post('/auth/login', { email, password });

      if (response.data.success) {
        const { token, user } = response.data;
        console.log('[AUTH] Login successful:', user.email);
        
        api.defaults.headers.common['Authorization'] = `Bearer ${token}`;

        setToken(token);
        setUser(user);
        await AsyncStorage.setItem('userToken', token);
        await AsyncStorage.setItem('userData', JSON.stringify(user));
        return { success: true };
      } else {
        return { success: false, message: response.data.message };
      }
    } catch (e: any) { 
      console.error('[AUTH] Login gagal ke', api.defaults.baseURL, '->', e.response?.data?.message || e.message);
      return { success: false, message: e.response?.data?.message || `Login gagal (${e.message})` };
    }
  };

  return (
    <AuthContext.Provider value={{ user, token, isLoading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth harus dipakai di dalam AuthProvider');
  }
  return context;
};