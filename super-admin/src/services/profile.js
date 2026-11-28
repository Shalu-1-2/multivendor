// Super Admin ki profile (naam, photo) ek baar mangwakar yaad rakhte hain,
// taaki har page par dobara API na bulani pade.
import { apiRequest } from './api';

let cached = null;

export const getCachedProfile = () => cached;

export const clearProfileCache = () => {
  cached = null;
};

export async function loadProfile(force = false) {
  if (cached && !force) return cached;

  const data = await apiRequest('/super-admin/profile.php');
  cached = data.profile;
  return cached;
}

// Profile badalne ke baad header ko turant naya naam/photo dikhane ke liye
export function setCachedProfile(profile) {
  cached = profile;
  window.dispatchEvent(new Event('profile-updated'));
}
