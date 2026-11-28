import React, { useState } from 'react';
import { Link, useNavigate, useOutletContext } from 'react-router-dom';
import Icon from '../Components/Icon';
import { apiRequest, assetUrl } from '../services/api';
import { clearToken } from '../services/auth';
import { confirmAction } from '../services/alerts';
import './Customer.css';
import './Payments.css';
import './EditProfile.css';

function Profile() {
  const { customer } = useOutletContext();
  const navigate = useNavigate();
  const [loggingOut, setLoggingOut] = useState(false);

  const initials = customer.name
    .split(' ')
    .map((part) => part[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  const handleLogout = async () => {
    const confirmed = await confirmAction({
      title: 'Log out?',
      text: 'You will need to sign in again to place orders.',
      confirmText: 'Yes, log out',
      danger: true,
    });

    if (!confirmed) return;

    setLoggingOut(true);

    try {
      await apiRequest('/customer/logout.php', { method: 'POST' });
    } catch {
      // Server na mile tab bhi is phone se logout ho jana chahiye
    }

    clearToken();
    navigate('/login', { replace: true });
  };

  const rows = [
    { icon: 'mail', label: 'Email', value: customer.email },
    { icon: 'phone', label: 'Mobile', value: customer.mobile },
    { icon: 'pin', label: 'Address', value: customer.address },
    { icon: 'pin', label: 'City', value: [customer.city, customer.pincode].filter(Boolean).join(' - ') },
  ];

  return (
    <div>
      <div className="profile-card">
        <div className="avatar">
          {customer.profile_image_url ? <img src={assetUrl(customer.profile_image_url)} alt={customer.name} /> : initials}
        </div>
        <h2>{customer.name}</h2>
        <p>{customer.email}</p>
      </div>

      <div className="card plain">
        {rows.map((row) => (
          <div className="info-row" key={row.label}>
            <Icon name={row.icon} size={20} />
            <div>
              <span>{row.label}</span>
              <p>{row.value || '-'}</p>
            </div>
          </div>
        ))}
      </div>

      <Link to="/profile/edit" className="pw-link">
        <Icon name="edit" size={20} />
        Edit Profile
      </Link>

      <Link to="/profile/password" className="pw-link">
        <Icon name="lock" size={20} />
        Change Password
      </Link>

      <button type="button" className="danger-btn" onClick={handleLogout} disabled={loggingOut}>
        <Icon name="logout" size={20} />
        {loggingOut ? 'Logging out...' : 'Log Out'}
      </button>
    </div>
  );
}

export default Profile;
