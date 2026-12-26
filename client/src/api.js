import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api',
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// A blocked account is sent back to the login page
api.interceptors.response.use(
  (res) => res,
  (err) => {
    const blocked = err.response?.status === 403 && String(err.response.data?.message).includes('blocked');
    if (blocked && !err.config.url.includes('/auth/login')) {
      localStorage.removeItem('token');
      window.location.href = '/login';
    }
    return Promise.reject(err);
  }
);

export const errorMessage = (err) =>
  err.response?.data?.message || 'Cannot reach the server. Please try again in a moment.';

export const imgUrl = (id) => `${api.defaults.baseURL}/images/${id}`;

export default api;
