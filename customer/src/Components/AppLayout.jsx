import React, { useCallback, useEffect, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import Icon from './Icon';
import { apiRequest, assetUrl } from '../services/api';
import './AppLayout.css';
import './Avatar.css';

const TABS = [
  { to: '/home', label: 'Home', icon: 'home' },
  { to: '/cart', label: 'Cart', icon: 'cart' },
  { to: '/orders', label: 'Orders', icon: 'list' },
  { to: '/profile', label: 'Profile', icon: 'user' },
];

const TITLES = {
  '/cart': { title: 'My Cart', sub: 'Review items before you order' },
  '/orders': { title: 'My Orders', sub: 'Track all your orders' },
  '/profile': { title: 'Profile', sub: 'Your account details' },
};

// Upar saaf safed header + neeche tab bar (mobile app jaisa)
function AppLayout({ customer, children }) {
  const { pathname } = useLocation();
  const [cartCount, setCartCount] = useState(0);

  const loadCartCount = useCallback(async () => {
    try {
      const data = await apiRequest('/customer/cart.php');
      setCartCount(data.total_items);
    } catch {
      // badge na aaye to koi baat nahi
    }
  }, []);

  useEffect(() => {
    loadCartCount();
    window.addEventListener('cart-updated', loadCartCount);
    return () => window.removeEventListener('cart-updated', loadCartCount);
  }, [loadCartCount]);

  // Shop, product aur order ke andar ke pages apna header (SubHeader) khud dikhate hain
  const isSubPage = /^\/(shop|product|orders|profile)\/.+/.test(pathname);

  const firstName = customer.name.split(' ')[0];
  const initials = customer.name
    .split(' ')
    .map((part) => part[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  const head =
    pathname === '/home'
      ? { title: `Hello, ${firstName}`, sub: 'Choose a shop to start ordering' }
      : TITLES[pathname] || { title: 'MultiVendor', sub: '' };

  return (
    <div className="app-shell">
      {!isSubPage && (
        <header className="app-header">
          <div>
            <h1>{head.title}</h1>
            <p>{head.sub}</p>
          </div>

          <NavLink to="/profile" className="header-avatar" aria-label="Profile">
            {customer.profile_image_url ? <img src={assetUrl(customer.profile_image_url)} alt="" /> : initials}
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
            <span className="nav-icon">
              <Icon name={tab.icon} size={22} />
              {tab.to === '/cart' && cartCount > 0 && (
                <b className="nav-badge">{cartCount > 99 ? '99+' : cartCount}</b>
              )}
            </span>
            <span>{tab.label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}

export default AppLayout;
