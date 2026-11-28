import React, { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import BrandLogo from '../Components/BrandLogo';
import Icon from '../Components/Icon';
import { apiRequest } from '../services/api';
import { getToken, setToken } from '../services/auth';
import { showError } from '../services/alerts';
import { cleanNumberInput } from '../utils/format';
import './Login.css';

const EMPTY = {
  name: '',
  email: '',
  mobile: '',
  address: '',
  city: '',
  pincode: '',
  password: '',
};

function Register() {
  const navigate = useNavigate();

  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  if (getToken()) {
    return <Navigate to="/home" replace />;
  }

  const setField = (name, clean) => (e) => {
    const value = clean ? clean(e.target.value) : e.target.value;
    setForm((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => ({ ...prev, [name]: '' }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (loading) return;

    const missing = {};
    Object.keys(EMPTY).forEach((key) => {
      if (!String(form[key]).trim()) missing[key] = 'This field is required';
    });

    if (Object.keys(missing).length > 0) {
      setErrors(missing);
      return;
    }

    setLoading(true);

    try {
      const data = await apiRequest('/customer/register.php', {
        method: 'POST',
        auth: false,
        body: { ...form, email: form.email.trim() },
      });

      setToken(data.token);
      navigate('/home', { replace: true });
    } catch (err) {
      setErrors(err.errors || {});
      showError(err.message, 'Could Not Create Account');
    } finally {
      setLoading(false);
    }
  };

  const input = (name, label, props = {}) => (
    <>
      <label className="login-label" htmlFor={name}>{label}</label>
      <div className={`login-input ${errors[name] ? 'has-error' : ''}`}>
        {props.icon && <Icon name={props.icon} size={20} />}
        <input
          id={name}
          type={props.type || 'text'}
          inputMode={props.inputMode}
          autoComplete={props.autoComplete}
          maxLength={props.maxLength}
          placeholder={props.placeholder}
          value={form[name]}
          onChange={setField(name, props.clean)}
        />
        {props.right}
      </div>
      {errors[name] && <span className="reg-error">{errors[name]}</span>}
    </>
  );

  return (
    <div className="login-page">
      <div className="login-hero compact">
        <BrandLogo size={64} />
        <h1>Create Account</h1>
        <span>CUSTOMER APP</span>
      </div>

      <div className="login-sheet">
        <h2>Welcome</h2>
        <p className="login-sub">Fill in your details to start ordering.</p>

        <form onSubmit={handleSubmit} noValidate>
          {input('name', 'Full Name', { icon: 'user', placeholder: 'Enter your name', autoComplete: 'name', maxLength: 100 })}
          {input('email', 'Email Address', { icon: 'mail', type: 'email', placeholder: 'Enter your email', autoComplete: 'username' })}
          {input('mobile', 'Mobile Number', { icon: 'phone', type: 'tel', inputMode: 'numeric', placeholder: '10 digit mobile number', autoComplete: 'tel', maxLength: 14 })}
          {input('address', 'Address', { icon: 'pin', placeholder: 'House no, street, area', autoComplete: 'street-address', maxLength: 500 })}
          {input('city', 'City', { icon: 'store', placeholder: 'e.g. Lucknow', autoComplete: 'address-level2', maxLength: 80 })}
          {input('pincode', 'Pincode', {
            icon: 'pin',
            inputMode: 'numeric',
            placeholder: '6 digit pincode',
            autoComplete: 'postal-code',
            maxLength: 6,
            clean: (v) => cleanNumberInput(v).replace('.', ''),
          })}
          {input('password', 'Password', {
            icon: 'lock',
            type: showPassword ? 'text' : 'password',
            placeholder: 'Minimum 8 characters',
            autoComplete: 'new-password',
            maxLength: 72,
            right: (
              <button
                type="button"
                className="login-eye"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                <Icon name={showPassword ? 'eyeOff' : 'eye'} size={20} />
              </button>
            ),
          })}

          <button type="submit" className="login-btn" disabled={loading}>
            {loading ? 'Creating account...' : 'Create Account'}
          </button>
        </form>

        <p className="login-help">
          Already have an account? <Link to="/login">Sign in</Link>
        </p>
      </div>
    </div>
  );
}

export default Register;
