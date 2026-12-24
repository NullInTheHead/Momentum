import axios from 'axios';

const api = axios.create({
  baseURL: '/api',
  withCredentials: true,
  timeout: 30000,
  headers: {
    'X-Momentum': '1',
    'X-Time-Zone': Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
  },
});

api.interceptors.response.use(
  (response) => {
    if (response.data?.success !== true)
      throw new Error('The server returned an unexpected response. Try again.');
    return response.data;
  },
  (error) => {
    const status = error.response?.status;
    if (status === 401 && !error.config.url.startsWith('/auth/')) {
      window.dispatchEvent(new Event('session-ended'));
    }
    const unavailable = 'The account service is unavailable. Retry shortly or explore the demo.';
    const reason =
      status >= 500 || !status
        ? unavailable
        : error.response.data?.error || 'This request could not be completed.';
    const result = new Error(reason);
    result.status = status;
    throw result;
  },
);

export default api;
