import React, { useEffect, useRef, useState } from 'react';
import { useNavigate, useOutletContext } from 'react-router-dom';
import Icon from '../Components/Icon';
import SubHeader from '../Components/SubHeader';
import { apiRequest, assetUrl } from '../services/api';
import { showError, showToast } from '../services/alerts';
import { cleanNumberInput } from '../utils/format';
import './Products.css';
import './EditProfile.css';

function Field({ label, error, hint, children }) {
  return (
    <div className="pf-field">
      <label>{label}</label>
      {children}
      {error ? <span className="pf-error">{error}</span> : hint && <span className="pf-hint">{hint}</span>}
    </div>
  );
}

function EditProfile() {
  const { admin, refreshAdmin } = useOutletContext();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    name: admin.name || '',
    mobile: admin.mobile || '',
    company_name: admin.company_name || '',
    address: admin.address || '',
    city: admin.city || '',
    pincode: admin.pincode || '',
  });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const fileRef = useRef(null);
  const objectUrl = useRef(null);
  const [imageFile, setImageFile] = useState(null);
  const [preview, setPreview] = useState(admin.profile_image_url ? assetUrl(admin.profile_image_url) : null);
  const [removeImage, setRemoveImage] = useState(false);

  // Page chhodte waqt photo ka temporary link saaf
  useEffect(
    () => () => {
      if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
    },
    []
  );

  const setText = (name, clean) => (e) => {
    const value = clean ? clean(e.target.value) : e.target.value;
    setForm((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => ({ ...prev, [name]: '' }));
  };

  const handlePick = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) {
      showError('Please choose a JPG, PNG or WEBP photo.', 'Invalid Photo');
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      showError('Photo must be smaller than 2 MB.', 'Photo Too Large');
      return;
    }

    if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
    objectUrl.current = URL.createObjectURL(file);

    setImageFile(file);
    setPreview(objectUrl.current);
    setRemoveImage(false);
  };

  const handleRemove = () => {
    if (objectUrl.current) {
      URL.revokeObjectURL(objectUrl.current);
      objectUrl.current = null;
    }
    setImageFile(null);
    setPreview(null);
    setRemoveImage(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (saving) return;

    const quick = {};
    if (!form.name.trim()) quick.name = 'This field is required';
    if (!form.mobile.trim()) quick.mobile = 'This field is required';
    if (!form.company_name.trim()) quick.company_name = 'This field is required';

    if (Object.keys(quick).length > 0) {
      setErrors(quick);
      return;
    }

    setSaving(true);
    setErrors({});

    try {
      const body = new FormData();
      Object.entries(form).forEach(([key, value]) => body.append(key, value));
      if (imageFile) body.append('image', imageFile);
      if (removeImage) body.append('remove_image', '1');

      await apiRequest('/admin/update-profile.php', { method: 'POST', body });

      await refreshAdmin();
      showToast('success', 'Profile updated');
      navigate('/profile', { replace: true });
    } catch (err) {
      if (err.handled) return;
      setErrors(err.errors || {});
      showError(err.message, 'Could Not Update Profile');
    } finally {
      setSaving(false);
    }
  };

  const initials = (form.name || admin.name)
    .split(' ')
    .map((part) => part[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  return (
    <div>
      <SubHeader title="Edit Profile" to="/profile" />

      <form onSubmit={handleSubmit} noValidate>
        <div className="pf-card">
          <div className="photo-picker">
            <button type="button" className="photo-box round" onClick={() => fileRef.current?.click()}>
              {preview ? (
                <img src={preview} alt="Profile" />
              ) : (
                <>
                  <Icon name="camera" size={26} />
                  <span>{initials}</span>
                </>
              )}
            </button>

            <button type="button" className="link-change" onClick={() => fileRef.current?.click()}>
              {preview ? 'Change photo' : 'Add photo'}
            </button>

            {preview && (
              <button type="button" className="photo-remove" onClick={handleRemove}>
                <Icon name="close" size={16} /> Remove photo
              </button>
            )}

            <span className="photo-help">JPG, PNG or WEBP, up to 2 MB</span>

            <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={handlePick} />
            {errors.image && <span className="pf-error">{errors.image}</span>}
          </div>
        </div>

        <div className="pf-card">
          <h2 className="pf-title">Your Details</h2>

          <Field label="Full name *" error={errors.name}>
            <input className={errors.name ? 'has-error' : ''} type="text" maxLength={100} value={form.name} onChange={setText('name')} />
          </Field>

          <Field label="Mobile number *" error={errors.mobile} hint="Customers use this number to reach you on WhatsApp.">
            <input
              className={errors.mobile ? 'has-error' : ''}
              type="tel"
              inputMode="numeric"
              maxLength={14}
              value={form.mobile}
              onChange={setText('mobile')}
            />
          </Field>

          <Field label="Email" hint="Email is your login ID and cannot be changed here.">
            <div className="readonly-field">{admin.email}</div>
          </Field>
        </div>

        <div className="pf-card">
          <h2 className="pf-title">Shop Details</h2>

          <Field label="Company / shop name *" error={errors.company_name}>
            <input
              className={errors.company_name ? 'has-error' : ''}
              type="text"
              maxLength={150}
              value={form.company_name}
              onChange={setText('company_name')}
            />
          </Field>

          <Field label="Address" error={errors.address}>
            <textarea rows="3" maxLength={500} value={form.address} onChange={setText('address')} />
          </Field>

          <div className="pf-row">
            <Field label="City" error={errors.city}>
              <input type="text" maxLength={80} value={form.city} onChange={setText('city')} />
            </Field>
            <Field label="Pincode" error={errors.pincode}>
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={form.pincode}
                onChange={setText('pincode', (v) => cleanNumberInput(v).replace('.', ''))}
              />
            </Field>
          </div>
        </div>

        <button type="submit" className="primary-btn" disabled={saving}>
          {saving ? 'Saving...' : 'Save Changes'}
        </button>
      </form>
    </div>
  );
}

export default EditProfile;
