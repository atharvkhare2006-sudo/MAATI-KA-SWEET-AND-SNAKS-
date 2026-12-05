const rawBase = import.meta.env.VITE_API_URL || '';
const API_BASE = rawBase.replace(/\/$/, '');

export function resolveImageUrl(imagePath) {
  if (!imagePath) return `${API_BASE}/images/modak.jpg`;
  if (/^https?:\/\//i.test(imagePath)) return imagePath;
  return `${API_BASE}${imagePath.startsWith('/') ? '' : '/'}${imagePath}`;
}

export async function adminRequest(endpoint, { method = 'GET', body, token, isFormData = false } = {}) {
  const activeToken = token ?? localStorage.getItem('maati_admin_token');
  const headers = {};
  if (!isFormData) {
    headers['Content-Type'] = 'application/json';
  }
  if (activeToken) {
    headers.Authorization = `Bearer ${activeToken}`;
  }

  const response = await fetch(`${API_BASE}${endpoint}`, {
    method,
    headers,
    body: body ? (isFormData ? body : JSON.stringify(body)) : undefined,
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || 'Admin request failed.');
  }
  return data;
}
