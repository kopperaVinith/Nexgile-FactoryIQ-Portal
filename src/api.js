const TOKEN_KEY = 'factoryiq_token';
const USER_KEY = 'factoryiq_user';

export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function getSavedUser() {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function saveSession(token, user) {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function clearSession() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

export function hasCapability(user, cap) {
  return Array.isArray(user?.capabilities) && user.capabilities.includes(cap);
}

export function hasModule(user, mod) {
  return Array.isArray(user?.modules) && user.modules.includes(mod);
}

export function emitToast(text, tone = 'success') {
  window.dispatchEvent(new CustomEvent('fiq:toast', { detail: { text, tone } }));
}

export async function apiFetch(path, options = {}) {
  const token = getToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };

  const res = await fetch(path, { ...options, headers });
  if (res.status === 401) {
    clearSession();
    window.location.reload();
    throw new Error('Unauthorized');
  }
  if (!res.ok) {
    let errMsg = `HTTP ${res.status}`;
    try {
      const data = await res.json();
      if (data.error) errMsg = data.error;
    } catch {
      // ignore
    }
    emitToast(errMsg, 'error');
    throw new Error(errMsg);
  }
  const data = await res.json();
  if (options.method && ['POST', 'PATCH', 'PUT', 'DELETE'].includes(options.method.toUpperCase())) {
    emitToast('Saved to SQLite database', 'success');
  }
  return data;
}

export async function downloadExport(path, filename) {
  const token = getToken();
  const res = await fetch(path, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) {
    let errMsg = `Export failed (${res.status})`;
    try {
      const data = await res.json();
      if (data.error) errMsg = data.error;
    } catch {
      // ignore
    }
    throw new Error(errMsg);
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  emitToast(`Downloaded ${filename}`, 'success');
}
