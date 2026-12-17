import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  deleteUserAccount,
  fetchCurrentUser,
  loginUser,
  registerUser,
} from '../services/api';

const AuthContext = createContext(null);
const TOKEN_KEY = 'tradewise_auth_token';

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);

  useEffect(() => {
    const token = window.localStorage.getItem(TOKEN_KEY);
    if (!token) {
      setAuthLoading(false);
    } else {
      fetchCurrentUser()
        .then((res) => setUser(res.data || null))
        .catch(() => {
          window.localStorage.removeItem(TOKEN_KEY);
          setUser(null);
        })
        .finally(() => setAuthLoading(false));
    }

    const handleExpired = () => {
      window.localStorage.removeItem(TOKEN_KEY);
      setUser(null);
    };
    window.addEventListener('tradewise:auth-expired', handleExpired);
    return () => window.removeEventListener('tradewise:auth-expired', handleExpired);
  }, []);

  const login = async (email, password) => {
    const res = await loginUser({ email, password });
    window.localStorage.setItem(TOKEN_KEY, res.data.token);
    setUser(res.data.user);
    return res.data.user;
  };

  const register = async (name, email, password) => {
    const res = await registerUser({ name, email, password });
    window.localStorage.setItem(TOKEN_KEY, res.data.token);
    setUser(res.data.user);
    return res.data.user;
  };

  const logout = () => {
    window.localStorage.removeItem(TOKEN_KEY);
    setUser(null);
  };

  const deleteAccount = async (password) => {
    const res = await deleteUserAccount(password);
    window.localStorage.removeItem(TOKEN_KEY);
    setUser(null);
    return res;
  };

  return (
    <AuthContext.Provider value={{ user, authLoading, login, register, logout, deleteAccount }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
