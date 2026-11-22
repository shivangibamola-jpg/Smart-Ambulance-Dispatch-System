import React, { createContext, useContext, useState, useEffect } from 'react';
import { User } from '../types';
import api from '../services/api';

interface AuthContextType {
  user: User | null;
  token: string | null;
  login: (token: string, user: User) => void;
  logout: () => void;
  switchDemoRole: (role: string) => Promise<void>;
  isLoading: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(localStorage.getItem('reads_token'));
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchUser = async () => {
      const storedToken = localStorage.getItem('reads_token');
      if (storedToken) {
        try {
          const res = await api.get('/auth/me');
          setUser(res.data);
        } catch (e) {
          localStorage.removeItem('reads_token');
          setToken(null);
          setUser(null);
        }
      }
      setIsLoading(false);
    };
    fetchUser();
  }, []);

  const login = (newToken: string, newUser: User) => {
    localStorage.setItem('reads_token', newToken);
    setToken(newToken);
    setUser(newUser);
  };

  const logout = () => {
    localStorage.removeItem('reads_token');
    setToken(null);
    setUser(null);
  };

  const switchDemoRole = async (role: string) => {
    let email = 'dispatcher@reads.org';
    let password = 'dispatch123';
    if (role === 'ADMIN') {
      email = 'admin@reads.org';
      password = 'admin123';
    } else if (role === 'DRIVER') {
      email = 'driver1@reads.org';
      password = 'driver123';
    } else if (role === 'HOSPITAL_OPERATOR') {
      email = 'hospital@reads.org';
      password = 'hosp123';
    }

    const formData = new FormData();
    formData.append('username', email);
    formData.append('password', password);

    const res = await api.post('/auth/token', formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    });
    login(res.data.access_token, res.data.user);
  };

  return (
    <AuthContext.Provider value={{ user, token, login, logout, switchDemoRole, isLoading }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
};
