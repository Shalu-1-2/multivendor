// Saari API calls yahin se jayengi. React Native me bhi yahi logic reuse ho sakta hai.

export const API_URL =
  import.meta.env.VITE_API_URL || '/api';

export async function apiRequest(path, { method = 'GET', body, params } = {}) {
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

  const response = await fetch(url, {
    method,
    credentials: 'include',
    headers: body && !isForm ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? (isForm ? body : JSON.stringify(body)) : undefined,
  });

  let data = null;
  try {
    data = await response.json();
  } catch {
    // JSON nahi aaya
  }

  if (response.status === 401) {
    sessionStorage.removeItem('isSuperAdminLoggedIn');
    sessionStorage.removeItem('superAdmin');
    window.location.href = '/login';
    throw new Error('Session expired. Please login again.');
  }

  if (!response.ok || !data || !data.success) {
    const error = new Error(data?.message || 'Something went wrong');
    error.status = response.status;
    error.errors = data?.errors || {};
    throw error;
  }

  return data;
}

export function formatDate(value) {
  if (!value) return '-';
  const date = new Date(value.replace(' ', 'T'));
  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

// Profile photo ka poora link (backend sirf "/uploads/..." deta hai)
export const assetUrl = (path) =>
  path ? `${import.meta.env.VITE_ASSET_URL || ''}${path}` : null;
