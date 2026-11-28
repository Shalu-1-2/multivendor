import React, { useEffect, useRef, useState } from 'react';
import { useNavigate, useOutletContext } from 'react-router-dom';
import Icon from '../Components/Icon';
import SubHeader from '../Components/SubHeader';
import { apiRequest, assetUrl } from '../services/api';
import { showError, showToast } from '../services/alerts';
import { cleanNumberInput } from '../utils/format';
import './Customer.css';
import './Payments.css';
import './EditProfile.css';

function EditProfile() {
  const { customer, refreshCustomer } = useOutletContext();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    name: customer.name || '',
    mobile: customer.mobile || '',
    address: customer.address || '',
    city: customer.city || '',
    pincode: customer.pincode || '',
  });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const fileRef = useRef(null);
  const objectUrl = useRef(null);
  const [imageFile, setImageFile] = useState(null);
  const [preview, setPreview] = useState(customer.profile_image_url ? assetUrl(customer.profile_image_url) : null);
  const [removeImage, setRemoveImage] = useState(false);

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

    const missing = {};
    Object.keys(form).forEach((key) => {
      if (!String(form[key]).trim()) missing[key] = 'This field is required';
    });

    if (Object.keys(missing).length > 0) {
      setErrors(missing);
      return;
    }

    setSaving(true);
    setErrors({});

    try {
      const body = new FormData();
      Object.entries(form).forEach(([key, value]) => body.append(key, value));
      if (imageFile) body.append('image', imageFile);
      if (removeImage) body.append('remove_image', '1');

      await apiRequest('/customer/update-profile.php', { method: 'POST', body });

      await refreshCustomer();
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

  const initials = (form.name || customer.name)
    .split(' ')
    .map((part) => part[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  const input = (name, label, props = {}) => (
    <div className="form-field">
      <label>{label}</label>
      <input
        className={errors[name] ? 'has-error' : ''}
        type={props.type || 'text'}
        inputMode={props.inputMode}
        maxLength={props.maxLength}
        value={form[name]}
        onChange={setText(name, props.clean)}
      />
      {errors[name] ? <span className="field-error">{errors[name]}</span> : props.hint && <span className="field-hint">{props.hint}</span>}
    </div>
  );

  return (
    <div>
      <SubHeader title="Edit Profile" to="/profile" />

      <form onSubmit={handleSubmit} noValidate>
        <div className="card plain">
          <div className="photo-picker">
            <button type="button" className="photo-box" onClick={() => fileRef.current?.click()}>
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
            {errors.image && <span className="field-error">{errors.image}</span>}
          </div>
        </div>

        <div className="card plain">
          <h3 className="block-title">Your Details</h3>

          {input('name', 'Full name', { maxLength: 100 })}
          {input('mobile', 'Mobile number', { type: 'tel', inputMode: 'numeric', maxLength: 14 })}

          <div className="form-field">
            <label>Email</label>
            <div className="readonly-field">{customer.email}</div>
            <span className="field-hint">Email is your login ID and cannot be changed here.</span>
          </div>
        </div>

        <div className="card plain">
          <h3 className="block-title">Delivery Address</h3>

          {input('address', 'Address', { maxLength: 500 })}

          <div className="two-col">
            {input('city', 'City', { maxLength: 80 })}
            {input('pincode', 'Pincode', {
              inputMode: 'numeric',
              maxLength: 6,
              clean: (v) => cleanNumberInput(v).replace('.', ''),
            })}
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
