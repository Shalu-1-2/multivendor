import React from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import Icon from './Icon';
import { assetUrl } from '../services/api';
import './AppLayout.css';
import './Avatar.css';

const TABS = [
  { to: '/dashboard', label: 'Home', icon: 'home' },
  { to: '/products', label: 'Products', icon: 'box' },
  { to: '/orders', label: 'Orders', icon: 'bag' },
  { to: '/customers', label: 'Customers', icon: 'users' },
  { to: '/profile', label: 'Profile', icon: 'user' },
];

const TITLES = {
  '/products': 'Products',
  '/orders': 'Orders',
  '/customers': 'Customers',
  '/profile': 'Profile',
};

// Upar saaf safed header + neeche tab bar (mobile app jaisa)
function AppLayout({ admin, children }) {
  const { pathname } = useLocation();

  const firstName = admin.name.split(' ')[0];
  const initials = admin.name
    .split(' ')
    .map((part) => part[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  // /products/..., /orders/... aur /customers/... ke andar ke pages apna header (SubHeader) khud dikhate hain
  const isSubPage = /^\/(products|orders|customers|profile)\/.+/.test(pathname);

  const title = pathname === '/dashboard' ? `Hello, ${firstName}` : TITLES[pathname] || 'MultiVendor';

  return (
    <div className="app-shell">
      {!isSubPage && (
      <header className="app-header">
        <div>
          <h1>{title}</h1>
          <p>{admin.company_name}</p>
        </div>

        <NavLink to="/profile" className="header-avatar" aria-label="Profile">
          {admin.profile_image_url ? <img src={assetUrl(admin.profile_image_url)} alt="" /> : initials}
        </NavLink>
      </header>
      )}

      <main className="app-main">{children}</main>

      <nav className="bottom-nav" aria-label="Main navigation">
        {TABS.map((tab) => (
          <NavLink
            key={tab.to}
            to={tab.to}
            className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
          >
            <Icon name={tab.icon} size={22} />
            <span>{tab.label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}

export default AppLayout;
