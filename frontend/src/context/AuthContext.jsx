import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import api from '../services/api';
import { disconnectSocket } from '../services/socket';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadUser = useCallback(async () => {
    const token = localStorage.getItem('cinecrew_token');
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }

    try {
      const { data } = await api.get('/auth/me');
      setUser(data.user);
    } catch {
      localStorage.removeItem('cinecrew_token');
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadUser();
  }, [loadUser]);

  const login = async (email, password) => {
    const { data } = await api.post('/auth/login', { email, password });
    if (!data?.token || !data?.user) {
      throw new Error(
        data?.message || 'Unexpected response from server. Check VITE_API_URL configuration.'
      );
    }
    localStorage.setItem('cinecrew_token', data.token);
    setUser(data.user);
    return data.user;
  };

  const register = async (name, email, password, avatar = null) => {
    const { data } = await api.post('/auth/register', { name, email, password, avatar });
    if (!data?.token || !data?.user) {
      throw new Error(
        data?.message || 'Unexpected response from server. Check VITE_API_URL configuration.'
      );
    }
    localStorage.setItem('cinecrew_token', data.token);
    setUser(data.user);
    return data.user;
  };

  const logout = async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // Proceed with local cleanup even if request fails
    } finally {
      localStorage.removeItem('cinecrew_token');
      disconnectSocket();
      setUser(null);
    }
  };

  const updateUser = (updatedUser) => {
    setUser(updatedUser);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        login,
        register,
        logout,
        updateUser,
        refreshUser: loadUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
};
