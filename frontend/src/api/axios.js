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

// Split the existing time budget across two attempts for account reads.
// Keep the session bootstrap's own timeout and never replay a write.
api.interceptors.request.use((config) => {
  if (config.method === 'get' && !config.url.startsWith('/auth/') && config.timeout === 30000)
    config.timeout = 15000;
  return config;
});

api.interceptors.response.use(
  (response) => {
    if (response.data?.success !== true)
      throw new Error('The server returned an unexpected response. Try again.');
    return response.data;
  },
  async (error) => {
    const { config, code } = error;
    const status = error.response?.status;
    const transient =
      [502, 503, 504].includes(status) ||
      (!status && ['ECONNABORTED', 'ETIMEDOUT', 'ERR_NETWORK'].includes(code));
    if (
      transient &&
      config?.method === 'get' &&
      !config.url.startsWith('/auth/') &&
      !config.retried &&
      !config.signal?.aborted
    ) {
      await new Promise((resolve) => setTimeout(resolve, 350));
      return api.request({ ...config, retried: true });
    }
    if (status === 401 && !config.url.startsWith('/auth/')) {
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
