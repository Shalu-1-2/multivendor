import React, { useEffect, useRef, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import BrandLogo from '../Components/BrandLogo';
import Icon from '../Components/Icon';
import { apiRequest } from '../services/api';
import { getToken, setToken, takeLoginNotice } from '../services/auth';
import { showError, showInfo } from '../services/alerts';
import './Login.css';

function Login() {
  const navigate = useNavigate();
  const noticeShown = useRef(false);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  // Session expire / account block hone par yahan message dikhta hai
  useEffect(() => {
    if (noticeShown.current) return;
    noticeShown.current = true;

    const notice = takeLoginNotice();
    if (notice) showInfo(notice, 'Signed Out');
  }, []);

  if (getToken()) {
    return <Navigate to="/dashboard" replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (loading) return;

    if (!email.trim() || !password) {
      showError('Please enter your email and password.', 'Missing Details');
      return;
    }

    setLoading(true);

    try {
      const data = await apiRequest('/admin/login.php', {
        method: 'POST',
        auth: false,
        body: { email: email.trim(), password },
      });

      setToken(data.token);
      navigate('/dashboard', { replace: true });
    } catch (err) {
      showError(
        err.message,
        err.code === 'account_blocked'
          ? 'Account Blocked'
          : err.code === 'too_many_attempts'
            ? 'Too Many Attempts'
            : 'Login Failed'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-page">
      <div className="login-hero">
        <BrandLogo size={84} />
        <h1>MultiVendor</h1>
        <span>ADMIN APP</span>
      </div>

      <div className="login-sheet">
        <h2>Welcome back</h2>
        <p className="login-sub">Sign in to manage your stock and orders.</p>

        <form onSubmit={handleSubmit} noValidate>
          <label className="login-label" htmlFor="email">Email Address</label>
          <div className="login-input">
            <Icon name="mail" size={20} />
            <input
              id="email"
              type="email"
              autoComplete="username"
              placeholder="Enter your email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <label className="login-label" htmlFor="password">Password</label>
          <div className="login-input">
            <Icon name="lock" size={20} />
            <input
              id="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              placeholder="Enter your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <button
              type="button"
              className="login-eye"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              <Icon name={showPassword ? 'eyeOff' : 'eye'} size={20} />
            </button>
          </div>

          <button type="submit" className="login-btn" disabled={loading}>
            {loading ? 'Signing In...' : 'Sign In'}
          </button>
        </form>

        <p className="login-help">
          Don&apos;t have an account? Please contact your administrator.
        </p>
      </div>
    </div>
  );
}

export default Login;
