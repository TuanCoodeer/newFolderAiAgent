import React, { createContext, useContext, useState, useEffect } from 'react';
import { api } from '../api/client';
import type { ApiError } from '../api/client';

export interface User {
  id: string;
  username: string;
  email: string;
  fullName: string;
  role: 'student' | 'admin' | 'teacher';
  emailVerified: boolean;
  isActive: boolean;
  createdAt?: string;
}

interface AuthContextType {
  user: User | null;
  accessToken: string | null;
  isLoading: boolean;
  login: (credentials: { identifier: string; password: string }) => Promise<User>;
  register: (data: { username: string; email: string; fullName: string; password: string }) => Promise<any>;
  logout: () => Promise<void>;
  verifyEmail: (token: string) => Promise<any>;
  forgotPassword: (email: string) => Promise<any>;
  resetPassword: (payload: { token: string; newPassword: string }) => Promise<any>;
  refreshProfile: () => Promise<User | null>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(() => {
    const saved = localStorage.getItem('user');
    return saved ? JSON.parse(saved) : null;
  });
  const [accessToken, setAccessToken] = useState<string | null>(() => {
    return localStorage.getItem('access_token');
  });
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const refreshProfile = async (): Promise<User | null> => {
    try {
      if (!localStorage.getItem('access_token')) {
        setUser(null);
        return null;
      }
      const data = await api.get<{ success: boolean; user: User }>('/auth/me');
      if (data?.user) {
        setUser(data.user);
        localStorage.setItem('user', JSON.stringify(data.user));
        return data.user;
      }
      return null;
    } catch (err) {
      const apiErr = err as ApiError;
      if (apiErr.status === 401) {
        setUser(null);
        api.clearTokens();
      }
      return null;
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    refreshProfile();
  }, []);

  const login = async (credentials: { identifier: string; password: string }): Promise<User> => {
    const data = await api.post<{
      success: boolean;
      user: User;
      access_token?: string;
      accessToken?: string;
      refresh_token?: string;
      refreshToken?: string;
    }>('/auth/login', {
      username: credentials.identifier.includes('@') ? undefined : credentials.identifier,
      email: credentials.identifier.includes('@') ? credentials.identifier : undefined,
      password: credentials.password,
    });

    const token = data.access_token || data.accessToken || '';
    const refToken = data.refresh_token || data.refreshToken;

    api.setTokens(token, refToken);
    setAccessToken(token);
    setUser(data.user);
    localStorage.setItem('user', JSON.stringify(data.user));

    return data.user;
  };

  const register = async (regData: {
    username: string;
    email: string;
    fullName: string;
    password: string;
  }): Promise<any> => {
    return api.post('/auth/register', regData);
  };

  const logout = async (): Promise<void> => {
    try {
      const refreshToken = localStorage.getItem('refresh_token');
      if (refreshToken) {
        await api.post('/auth/logout', { refreshToken }).catch(() => {});
      }
    } finally {
      api.clearTokens();
      setUser(null);
      setAccessToken(null);
    }
  };

  const verifyEmail = async (token: string): Promise<any> => {
    return api.post('/auth/verify-email', { token });
  };

  const forgotPassword = async (email: string): Promise<any> => {
    return api.post('/auth/forgot-password', { email });
  };

  const resetPassword = async (payload: { token: string; newPassword: string }): Promise<any> => {
    return api.post('/auth/reset-password', payload);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        accessToken,
        isLoading,
        login,
        register,
        logout,
        verifyEmail,
        forgotPassword,
        resetPassword,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
