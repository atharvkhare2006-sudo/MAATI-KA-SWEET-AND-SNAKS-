const rawBase = import.meta.env.VITE_API_URL || '';
const API_BASE = rawBase.replace(/\/$/, '');

export function resolveImageUrl(imagePath) {
  if (!imagePath) return `${API_BASE}/images/modak.jpg`;
  if (/^https?:\/\//i.test(imagePath)) return imagePath;
  return `${API_BASE}${imagePath.startsWith('/') ? '' : '/'}${imagePath}`;
}

export async function apiRequest(endpoint, { method = 'GET', body, token } = {}) {
  const activeToken = token ?? localStorage.getItem('maati_customer_token');
  const headers = {
    'Content-Type': 'application/json',
  };
  if (activeToken) {
    headers.Authorization = `Bearer ${activeToken}`;
  }

  const response = await fetch(`${API_BASE}${endpoint}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.error || 'Something went wrong. Please try again.');
    error.status = response.status;
    throw error;
  }
  return data;
}
