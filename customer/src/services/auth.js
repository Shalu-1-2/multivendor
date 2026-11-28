// Customer login token yahin se padha/likha jayega.
// Browser me localStorage; React Native me sirf is file me AsyncStorage lagega.

const TOKEN_KEY = 'customerToken';
const NOTICE_KEY = 'customerLoginNotice';

export const getToken = () => {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
};

export const setToken = (token) => {
  try {
    localStorage.setItem(TOKEN_KEY, token);
  } catch {
    // storage available nahi
  }
};

export const clearToken = () => {
  try {
    localStorage.removeItem(TOKEN_KEY);
  } catch {
    // storage available nahi
  }
};

export const setLoginNotice = (message) => {
  try {
    sessionStorage.setItem(NOTICE_KEY, message);
  } catch {
    // storage available nahi
  }
};

export const takeLoginNotice = () => {
  try {
    const message = sessionStorage.getItem(NOTICE_KEY);
    sessionStorage.removeItem(NOTICE_KEY);
    return message;
  } catch {
    return null;
  }
};
