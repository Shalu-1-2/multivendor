import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Icon from '../Components/Icon';
import SubHeader from '../Components/SubHeader';
import { apiRequest } from '../services/api';
import { showError, showSuccess } from '../services/alerts';
import './Customer.css';
import './Payments.css';

function ChangePassword() {
  const navigate = useNavigate();

  const [form, setForm] = useState({ current: '', next: '', confirm: '' });
  const [errors, setErrors] = useState({});
  const [show, setShow] = useState(false);
  const [saving, setSaving] = useState(false);

  const setField = (name) => (e) => {
    setForm((prev) => ({ ...prev, [name]: e.target.value }));
    setErrors((prev) => ({ ...prev, [name]: '' }));
  };

  const validate = () => {
    const found = {};

    if (!form.current) found.current = 'Enter your current password';
    if (form.next.length < 8) found.next = 'Use at least 8 characters';
    else if (form.next === form.current) found.next = 'Must be different from the current password';
    if (form.confirm !== form.next) found.confirm = 'Passwords do not match';

    return found;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (saving) return;

    const found = validate();
    if (Object.keys(found).length > 0) {
      setErrors(found);
      return;
    }

    setSaving(true);

    try {
      await apiRequest('/customer/change-password.php', {
        method: 'POST',
        body: { current_password: form.current, new_password: form.next },
      });

      await showSuccess('Password Updated', 'Your password has been changed. You have been signed out on your other devices.');
      navigate('/profile', { replace: true });
    } catch (err) {
      if (err.handled) return;
      showError(err.message, 'Could Not Change Password');
    } finally {
      setSaving(false);
    }
  };

  const field = (name, label, placeholder) => (
    <div className="form-field">
      <label>{label}</label>
      <input
        className={errors[name] ? 'has-error' : ''}
        type={show ? 'text' : 'password'}
        autoComplete={name === 'current' ? 'current-password' : 'new-password'}
        placeholder={placeholder}
        maxLength={72}
        value={form[name]}
        onChange={setField(name)}
      />
      {errors[name] && <span className="field-error">{errors[name]}</span>}
    </div>
  );

  return (
    <div>
      <SubHeader title="Change Password" to="/profile" />

      <form onSubmit={handleSubmit} noValidate>
        <div className="card plain">
          {field('current', 'Current password', 'Enter current password')}
          {field('next', 'New password', 'At least 8 characters')}
          {field('confirm', 'Confirm new password', 'Type the new password again')}

          <button type="button" className="show-toggle" onClick={() => setShow((v) => !v)}>
            <Icon name={show ? 'eyeOff' : 'eye'} size={18} />
            {show ? 'Hide passwords' : 'Show passwords'}
          </button>
        </div>

        <p className="pw-note">After you change your password, you will be signed out on all your other devices.</p>

        <button type="submit" className="primary-btn" disabled={saving}>
          {saving ? 'Updating...' : 'Update Password'}
        </button>
      </form>
    </div>
  );
}

export default ChangePassword;
