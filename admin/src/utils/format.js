// Numbers aur dates ko dikhane layak banane ke helpers

export const formatNumber = (value) => {
  if (value === null || value === undefined || value === '') return '';
  const n = Number(value);
  return Number.isFinite(n) ? n.toLocaleString('en-IN', { maximumFractionDigits: 2 }) : String(value);
};

export const formatPrice = (min, max) => {
  const hasMin = min !== null && min !== undefined && min !== '';
  const hasMax = max !== null && max !== undefined && max !== '';

  if (hasMin && hasMax) return `₹${formatNumber(min)} – ₹${formatNumber(max)}`;
  if (hasMin) return `From ₹${formatNumber(min)}`;
  if (hasMax) return `Up to ₹${formatNumber(max)}`;
  return 'Price on request';
};

export const formatDate = (value) => {
  if (!value) return '-';
  const date = new Date(value.replace(' ', 'T'));
  return date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
};

// Number wale input me sirf digits aur ek dot rehne dete hain
export const cleanNumberInput = (value) =>
  value.replace(/[^0-9.]/g, '').replace(/(\..*)\./g, '$1');

export const formatDateTime = (value) => {
  if (!value) return '-';
  const date = new Date(value.replace(' ', 'T'));
  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

// Aaj ki date (date input ke "min" ke liye)
export const todayInput = () => {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
