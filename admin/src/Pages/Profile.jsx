import React, { useState } from 'react';
import { Link, useNavigate, useOutletContext } from 'react-router-dom';
import Icon from '../Components/Icon';
import { apiRequest, assetUrl } from '../services/api';
import { clearToken } from '../services/auth';
import { confirmAction } from '../services/alerts';
import './Pages.css';
import './ChangePassword.css';
import './EditProfile.css';

function Profile() {
  const { admin } = useOutletContext();
  const navigate = useNavigate();
  const [loggingOut, setLoggingOut] = useState(false);

  const initials = admin.name
    .split(' ')
    .map((part) => part[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  const location = [admin.city, admin.pincode].filter(Boolean).join(' - ');

  const handleLogout = async () => {
    const confirmed = await confirmAction({
      title: 'Log out?',
      text: 'You will need to sign in again to use the app.',
      confirmText: 'Yes, log out',
      danger: true,
    });

    if (!confirmed) return;

    setLoggingOut(true);

    try {
      await apiRequest('/admin/logout.php', { method: 'POST' });
    } catch {
      // Server na mile tab bhi is phone se logout ho jana chahiye
    }

    clearToken();
    navigate('/login', { replace: true });
  };

  const rows = [
    { icon: 'mail', label: 'Email', value: admin.email },
    { icon: 'phone', label: 'Mobile', value: admin.mobile },
    { icon: 'pin', label: 'City', value: location || '-' },
    { icon: 'pin', label: 'Address', value: admin.address || '-' },
  ];

  return (
    <div>
      <div className="profile-card">
        <div className="avatar">
          {admin.profile_image_url ? <img src={assetUrl(admin.profile_image_url)} alt={admin.name} /> : initials}
        </div>
        <h2>{admin.name}</h2>
        <p>{admin.company_name}</p>
      </div>

      <div className="info-card">
        {rows.map((row) => (
          <div className="info-row" key={row.label}>
            <Icon name={row.icon} size={20} />
            <div>
              <span>{row.label}</span>
              <p>{row.value}</p>
            </div>
          </div>
        ))}
      </div>

      <Link to="/profile/edit" className="pw-link">
        <Icon name="edit" size={20} />
        Edit Profile
      </Link>

      <Link to="/profile/password" className="pw-link tight">
        <Icon name="lock" size={20} />
        Change Password
      </Link>

      <button type="button" className="logout-btn" onClick={handleLogout} disabled={loggingOut}>
        <Icon name="logout" size={20} />
        {loggingOut ? 'Logging out...' : 'Log Out'}
      </button>
    </div>
  );
}

export default Profile;
