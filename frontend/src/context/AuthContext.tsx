import React, { createContext, useContext, useEffect, useState } from 'react';
import type { User, UserRole } from '../types';
import { api, ApiError, errorMessage, getToken, setToken } from '../services/api';

interface AuthContextType {
  user: User | null;
  role: UserRole;
  isAuthenticated: boolean;
  loading: boolean;
  sessionError: string;
  signIn: (session: { token: string; user: User }) => void;
  updateAccount: (data: { name: string; mobile: string }) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(() => !!getToken());
  const [sessionError, setSessionError] = useState('');

  function logout() {
    setToken();
    setUser(null);
    setSessionError('');
  }

  useEffect(() => {
    let current = true;
    window.addEventListener('edumatch:session-expired', logout);
    const token = getToken();
    if (token) {
      api.session().then(account => {
        if (current && getToken() === token) setUser(account);
      }).catch(error => {
        if (!current || getToken() !== token) return;
        if (error instanceof ApiError && error.status === 401) logout();
        else setSessionError(errorMessage(error));
      }).finally(() => {
        if (current) setLoading(false);
      });
    }
    return () => {
      current = false;
      window.removeEventListener('edumatch:session-expired', logout);
    };
  }, []);

  const signIn: AuthContextType['signIn'] = session => {
    setToken(session.token);
    setUser(session.user);
    setSessionError('');
    setLoading(false);
  };

  const updateAccount: AuthContextType['updateAccount'] = async data => {
    const token = getToken();
    const account = await api.updateAccount(data);
    if (token === getToken()) setUser(account);
  };

  return (
    <AuthContext.Provider value={{ user, role: user?.role ?? 'visitor', isAuthenticated: !!user,
      loading, sessionError, signIn, logout, updateAccount }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within an AuthProvider');
  return context;
};
