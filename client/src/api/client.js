const API_BASE = import.meta.env.VITE_API_URL || '/api';
const TOKEN_KEY = 'sweety_token';

export function getStoredToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

async function request(path, options = {}) {
  const token = getStoredToken();
  const headers = {
    'Content-Type': 'application/json',
    ...options.headers,
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, { ...options, headers });
  } catch {
    throw new ApiError('Cannot reach the server. Check your connection and try again.', 0);
  }

  let payload = null;
  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    payload = await response.json();
  }

  if (!response.ok) {
    if (response.status === 401 && token && !path.startsWith('/auth/login')) {
      setStoredToken(null);
      window.dispatchEvent(new Event('sweety:unauthorized'));
    }
    const message = payload?.error || 'Something went wrong. Please try again.';
    throw new ApiError(message, response.status);
  }

  return payload;
}

export const api = {
  register: (data) =>
    request('/auth/register', { method: 'POST', body: JSON.stringify(data) }),
  login: (data) =>
    request('/auth/login', { method: 'POST', body: JSON.stringify(data) }),
  me: () => request('/auth/me'),

  getReadings: ({ page = 1, limit = 20, date, slot } = {}) => {
    const params = new URLSearchParams({ page: String(page), limit: String(limit) });
    if (date) params.set('date', date);
    if (slot) params.set('slot', slot);
    return request(`/readings?${params.toString()}`);
  },
  createReading: (data) =>
    request('/readings', { method: 'POST', body: JSON.stringify(data) }),
  updateReading: (id, data) =>
    request(`/readings/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteReading: (id) =>
    request(`/readings/${id}`, { method: 'DELETE' }),

  getReports: (date) => {
    const params = new URLSearchParams();
    if (date) params.set('date', date);
    const query = params.toString();
    return request(`/reports${query ? `?${query}` : ''}`);
  },
};
