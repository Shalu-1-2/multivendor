// Saari API calls yahin se jayengi. React Native me bhi yahi logic reuse hoga.
import { getToken, clearToken, setLoginNotice } from './auth';

export const API_URL = import.meta.env.VITE_API_URL || '/api';

/**
 * auth: false  -> bina token ki call (jaise login)
 * Token galat/expire ya account blocked ho to khud login page par bhej deta hai
 * aur error.handled = true set karta hai (caller ko popup nahi dikhana chahiye).
 */
export async function apiRequest(path, { method = 'GET', body, params, auth = true } = {}) {
  const url = new URL(`${API_URL}${path}`, window.location.origin);

  if (params) {
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        url.searchParams.set(key, value);
      }
    });
  }

  // FormData (photo upload) me Content-Type browser khud lagata hai
  const isForm = typeof FormData !== 'undefined' && body instanceof FormData;

  const headers = {};
  if (body && !isForm) headers['Content-Type'] = 'application/json';

  const token = getToken();
  if (auth && token) headers.Authorization = `Bearer ${token}`;

  // Server jawab hi na de to app hamesha ke liye "loading" par na atke
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), isForm ? 60000 : 20000);

  let response;
  try {
    response = await fetch(url, {
      method,
      headers,
      body: body ? (isForm ? body : JSON.stringify(body)) : undefined,
      signal: controller.signal,
    });
  } catch (err) {
    if (err.name === 'AbortError') {
      throw new Error(
        'The server is taking too long to respond. Make sure the PHP server is running, then try again.'
      );
    }
    throw new Error('Unable to connect to the server. Please check your connection.');
  } finally {
    clearTimeout(timer);
  }

  let data = null;
  try {
    data = await response.json();
  } catch {
    // JSON nahi aaya
  }

  const blocked = response.status === 403 && data?.code === 'account_blocked';

  if (auth && (response.status === 401 || blocked)) {
    clearToken();
    setLoginNotice(data?.message || 'Your session has expired. Please login again.');
    window.location.replace('/login');

    const error = new Error(data?.message || 'Session expired');
    error.handled = true;
    throw error;
  }

  if (!response.ok || !data || !data.success) {
    const error = new Error(data?.message || 'Something went wrong. Please try again.');
    error.status = response.status;
    error.code = data?.code;
    error.errors = data?.errors || {};
    throw error;
  }

  return data;
}

// Product ki photo ka poora link (backend sirf "/uploads/..." deta hai)
export const assetUrl = (path) =>
  path ? `${import.meta.env.VITE_ASSET_URL || ''}${path}` : null;

/**
 * PDF download (bill). Token header ke saath file mangwakar browser me save karwata hai.
 * React Native me sirf is function ko file-system wale code se badalna hoga.
 */
export async function downloadPdf(path, params, filename) {
  const url = new URL(`${API_URL}${path}`, window.location.origin);

  Object.entries(params || {}).forEach(([key, value]) => url.searchParams.set(key, value));

  const token = getToken();

  let response;
  try {
    response = await fetch(url, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
  } catch {
    throw new Error('Unable to connect to the server. Please check your connection.');
  }

  const type = response.headers.get('Content-Type') || '';

  if (!response.ok || !type.includes('application/pdf')) {
    let data = null;
    try {
      data = await response.json();
    } catch {
      // JSON nahi aaya
    }

    const blocked = response.status === 403 && data?.code === 'account_blocked';

    if (response.status === 401 || blocked) {
      clearToken();
      setLoginNotice(data?.message || 'Your session has expired. Please login again.');
      window.location.replace('/login');

      const error = new Error(data?.message || 'Session expired');
      error.handled = true;
      throw error;
    }

    throw new Error(data?.message || 'Could not download the bill. Please try again.');
  }

  const blob = await response.blob();
  const blobUrl = URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.href = blobUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();

  setTimeout(() => URL.revokeObjectURL(blobUrl), 2000);
}
