import React, { useCallback, useEffect, useState } from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import AppLayout from './AppLayout';
import { apiRequest } from '../services/api';
import { getToken } from '../services/auth';
import './AppLayout.css';

// Login ke bina koi page nahi khulega. Har baar token + "Admin active hai ya blocked" server se check hota hai.
function ProtectedRoute() {
  const hasToken = Boolean(getToken());

  const [admin, setAdmin] = useState(null);
  const [checking, setChecking] = useState(true);
  const [error, setError] = useState('');

  const verify = useCallback(async () => {
    setChecking(true);
    setError('');

    try {
      const data = await apiRequest('/admin/me.php');
      setAdmin(data.admin);
    } catch (err) {
      if (!err.handled) setError(err.message);
    } finally {
      setChecking(false);
    }
  }, []);

  // Profile badalne ke baad bina loader dikhaye data taza karo
  const refresh = useCallback(async () => {
    try {
      const data = await apiRequest('/admin/me.php');
      setAdmin(data.admin);
    } catch {
      // purana data chalta rahe
    }
  }, []);

  useEffect(() => {
    if (hasToken) verify();
  }, [hasToken, verify]);

  if (!hasToken) {
    return <Navigate to="/login" replace />;
  }

  if (checking) {
    return (
      <div className="full-loader">
        <div className="spinner" />
      </div>
    );
  }

  if (error || !admin) {
    return (
      <div className="full-loader">
        <p className="loader-error">{error || 'Something went wrong.'}</p>
        <button type="button" className="retry-btn" onClick={verify}>
          Try Again
        </button>
      </div>
    );
  }

  return (
    <AppLayout admin={admin}>
      <Outlet context={{ admin, refreshAdmin: refresh }} />
    </AppLayout>
  );
}

export default ProtectedRoute;
