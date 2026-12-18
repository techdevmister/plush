const API_BASE = import.meta.env.VITE_API_URL || '/api';

function getTgId() {
  const tg = window.Telegram?.WebApp;
  if (tg?.initDataUnsafe?.user?.id) {
    return tg.initDataUnsafe.user.id;
  }
  const urlParams = new URLSearchParams(window.location.search);
  return urlParams.get('tg_id');
}

async function request(path, options = {}) {
  const tgId = getTgId();
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      'X-Tg-Id': tgId || '',
      ...(options.headers || {}),
    },
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: 'unknown' }));
    throw new Error(err.error || `HTTP ${res.status}`);
  }
  return res.json();
}

export const api = {
  getMe: () => request('/me'),
  setTz: (tz) => request('/me/tz', { method: 'POST', body: JSON.stringify({ tz }) }),
  joinByCode: (code) => request('/pairs/join', {
    method: 'POST',
    body: JSON.stringify({ code }),
  }),
  getPair: (pairId) => request(`/pairs/${pairId}`),
  recreate: (pairId) => request(`/pairs/${pairId}/recreate`, { method: 'POST' }),
};