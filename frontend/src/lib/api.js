export const API_URL = (import.meta.env.VITE_API_URL || (import.meta.env.DEV ? 'http://localhost:5000' : '/api')).replace(/\/$/, '');

export async function apiFetch(path, options = {}) {
  const headers = new Headers(options.headers);
  const token = localStorage.getItem('access_token');
  if (token) headers.set('Authorization', `Bearer ${token}`);
  const response = await fetch(`${API_URL}${path.startsWith('/') ? path : `/${path}`}`, { ...options, headers });
  if (response.status === 401 && !path.startsWith('/login/')) {
    clearSession();
    window.dispatchEvent(new Event('auth-changed'));
  }
  return response;
}

export function clearSession() {
  for (const key of ['access_token', 'user_id', 'userType', 'username', 'cartItems']) localStorage.removeItem(key);
}

export async function logout() {
  try { await apiFetch('/auth/logout', { method: 'POST' }); }
  finally {
    clearSession();
    window.dispatchEvent(new Event('auth-changed'));
    window.location.assign('/Login');
  }
}

export async function readError(response, fallback = 'The request failed.') {
  const body = await response.json().catch(() => ({}));
  return body.message || fallback;
}
