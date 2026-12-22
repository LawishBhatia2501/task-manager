import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  timeout: 15000,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = 'Bearer ' + token;
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (
      error.response?.status === 401 &&
      !['/auth/login', '/auth/register'].includes(error.config.url)
    ) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.location.replace('/login?expired=1');
    }
    return Promise.reject(error);
  }
);

export function message(error) {
  const info = error.response?.data?.error;
  return (
    info?.details?.[0]?.message ||
    info?.errors?.[0]?.message ||
    info?.message ||
    (error.response
      ? 'Something went wrong. Please try again.'
      : 'Cannot reach the server. Check your connection and try again.')
  );
}

export default api;
