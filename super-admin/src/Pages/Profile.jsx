import React, { useEffect, useRef, useState } from 'react';
import DashboardLayout from '../Components/DashboardLayout';
import { apiRequest, assetUrl } from '../services/api';
import { loadProfile, setCachedProfile } from '../services/profile';
import { showError, showSuccess } from '../services/alerts';
import './CSS/CreateAdmin.css';
import './CSS/Pages.css';
import './CSS/Profile.css';

function Profile() {
  const [profile, setProfile] = useState(null);
  const [form, setForm] = useState({ name: '', mobile: '' });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);

  const fileRef = useRef(null);
  const objectUrl = useRef(null);
  const [imageFile, setImageFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [removeImage, setRemoveImage] = useState(false);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      try {
        const p = await loadProfile(true);
        if (cancelled) return;
        setProfile(p);
        setForm({ name: p.name || '', mobile: p.mobile || '' });
        setPreview(p.profile_image_url ? assetUrl(p.profile_image_url) : null);
      } catch (err) {
        if (!cancelled) showError(err.message, 'Could Not Load Profile');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    load();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(
    () => () => {
      if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
    },
    []
  );

  const setField = (name) => (e) => {
    setForm((prev) => ({ ...prev, [name]: e.target.value }));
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

    if (!form.name.trim()) {
      setErrors({ name: 'Enter your name' });
      return;
    }

    setSaving(true);
    setErrors({});

    try {
      const body = new FormData();
      body.append('name', form.name);
      body.append('mobile', form.mobile);
      if (imageFile) body.append('image', imageFile);
      if (removeImage) body.append('remove_image', '1');

      const res = await apiRequest('/super-admin/update-profile.php', { method: 'POST', body });

      setProfile(res.profile);
      setCachedProfile(res.profile);

      if (objectUrl.current) {
        URL.revokeObjectURL(objectUrl.current);
        objectUrl.current = null;
      }
      setImageFile(null);
      setRemoveImage(false);
      setPreview(res.profile.profile_image_url ? assetUrl(res.profile.profile_image_url) : null);

      showSuccess('Profile Updated', 'Your profile has been saved.');
    } catch (err) {
      setErrors(err.errors || {});
      showError(err.message, 'Could Not Update Profile');
    } finally {
      setSaving(false);
    }
  };

  const initials = (form.name || 'SA')
    .split(' ')
    .map((part) => part[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  return (
    <DashboardLayout>
      <div className="create-admin-page">
        <div className="page-heading">
          <div>
            <h2>My Profile</h2>
            <p>Update your name, mobile number and profile photo.</p>
          </div>
        </div>

        <div className="admin-form-card">
          <div className="form-card-heading">
            <h3>Profile Information</h3>
            <p>This is how you appear in the panel header.</p>
          </div>

          {loading ? (
            <p className="muted-text">Loading...</p>
          ) : (
            <form onSubmit={handleSubmit} noValidate>
              <div className="sa-photo-row">
                <button type="button" className="sa-photo" onClick={() => fileRef.current?.click()} aria-label="Choose photo">
                  {preview ? <img src={preview} alt="Profile" /> : initials}
                </button>

                <div className="sa-photo-actions">
                  <button type="button" className="sa-link" onClick={() => fileRef.current?.click()}>
                    {preview ? 'Change photo' : 'Add photo'}
                  </button>
                  {preview && (
                    <button type="button" className="sa-link danger" onClick={handleRemove}>
                      Remove photo
                    </button>
                  )}
                  <p>JPG, PNG or WEBP, up to 2 MB</p>
                  {errors.image && <span className="field-error">{errors.image}</span>}
                </div>

                <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={handlePick} />
              </div>

              <div className="admin-form-grid">
                <div className="form-group">
                  <label htmlFor="name">Full Name *</label>
                  <input
                    id="name"
                    className={errors.name ? 'input-error' : ''}
                    type="text"
                    maxLength={100}
                    value={form.name}
                    onChange={setField('name')}
                  />
                  {errors.name && <span className="field-error">{errors.name}</span>}
                </div>

                <div className="form-group">
                  <label htmlFor="mobile">Mobile Number</label>
                  <input
                    id="mobile"
                    className={errors.mobile ? 'input-error' : ''}
                    type="tel"
                    inputMode="numeric"
                    maxLength={14}
                    placeholder="10 digit mobile number"
                    value={form.mobile}
                    onChange={setField('mobile')}
                  />
                  {errors.mobile && <span className="field-error">{errors.mobile}</span>}
                </div>

                <div className="form-group">
                  <label htmlFor="email">Email (login ID)</label>
                  <input id="email" type="email" value={profile ? profile.email : ''} disabled />
                  <span className="form-hint">Email cannot be changed here.</span>
                </div>
              </div>

              <div className="form-actions">
                <button type="submit" className="create-btn" disabled={saving}>
                  {saving ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}

export default Profile;
