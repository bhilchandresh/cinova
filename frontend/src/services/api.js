import axios from 'axios';

const DEFAULT_PROD_API_URL = 'https://cinova-backend-u61o.onrender.com';

export const API_BASE = (
  import.meta.env.VITE_API_URL ||
  (import.meta.env.PROD ? DEFAULT_PROD_API_URL : '')
)
  .trim()
  .replace(/\/+$/, '');

const api = axios.create({
  baseURL: `${API_BASE}/api`,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('cinecrew_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      const isAuthRoute = error.config?.url?.includes('/auth/login') ||
        error.config?.url?.includes('/auth/register');
      if (!isAuthRoute) {
        localStorage.removeItem('cinecrew_token');
      }
    }
    return Promise.reject(error);
  }
);

export const getVideoStreamUrl = (videoId) => {
  const token = localStorage.getItem('cinecrew_token') || '';
  return `${API_BASE}/api/videos/${videoId}/stream?token=${encodeURIComponent(token)}`;
};

export default api;
