import React, { useState } from 'react';
import DashboardLayout from '../Components/DashboardLayout';
import { apiRequest } from '../services/api';
import { showError, showSuccess } from '../services/alerts';
import './CSS/CreateAdmin.css';
import './CSS/Pages.css';

const EMPTY = { current: '', next: '', confirm: '' };

function ChangePassword() {
  const [form, setForm] = useState(EMPTY);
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
      await apiRequest('/super-admin/change-password.php', {
        method: 'POST',
        body: { current_password: form.current, new_password: form.next },
      });

      setForm(EMPTY);
      showSuccess('Password Updated', 'Your password has been changed successfully.');
    } catch (err) {
      showError(err.message, 'Could Not Change Password');
    } finally {
      setSaving(false);
    }
  };

  const field = (name, label, placeholder) => (
    <div className="form-group">
      <label htmlFor={name}>{label}</label>
      <input
        id={name}
        className={errors[name] ? 'input-error' : ''}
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
    <DashboardLayout>
      <div className="create-admin-page">
        <div className="page-heading">
          <div>
            <h2>Change Password</h2>
            <p>Keep your Super Admin account secure with a strong password.</p>
          </div>
        </div>

        <div className="admin-form-card">
          <div className="form-card-heading">
            <h3>Update Your Password</h3>
            <p>Enter your current password, then choose a new one.</p>
          </div>

          <form onSubmit={handleSubmit} noValidate>
            <div className="admin-form-grid">
              {field('current', 'Current Password', 'Enter current password')}
              {field('next', 'New Password', 'At least 8 characters')}
              {field('confirm', 'Confirm New Password', 'Type the new password again')}
            </div>

            <label style={{ display: 'flex', alignItems: 'center', gap: 8, margin: '4px 0 18px', fontSize: 13, color: '#4b5563' }}>
              <input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} />
              Show passwords
            </label>

            <div className="form-actions">
              <button type="button" className="reset-btn" onClick={() => { setForm(EMPTY); setErrors({}); }}>
                Reset
              </button>
              <button type="submit" className="create-btn" disabled={saving}>
                {saving ? 'Updating...' : 'Update Password'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </DashboardLayout>
  );
}

export default ChangePassword;
