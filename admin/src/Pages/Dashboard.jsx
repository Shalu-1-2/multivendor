import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Icon from '../Components/Icon';
import { apiRequest } from '../services/api';
import { showError } from '../services/alerts';
import './Pages.css';

const STAT_CARDS = [
  { key: 'pending_orders', label: 'Pending Orders', icon: 'bag', tone: 'orange', to: '/orders' },
  { key: 'products', label: 'Products', icon: 'box', tone: 'purple', to: '/products' },
  { key: 'customers', label: 'Customers', icon: 'users', tone: 'blue', to: '/customers' },
  { key: 'low_stock', label: 'Low / Out of Stock', icon: 'alert', tone: 'red', to: '/products' },
];

const QUICK_ACTIONS = [
  { label: 'Add Product', icon: 'plus', to: '/products/new' },
  { label: 'Orders', icon: 'bag', to: '/orders' },
  { label: 'Customers', icon: 'users', to: '/customers' },
];

// Jin cheezon par Admin ko dhyan dena hai
function buildAttention(stats) {
  const items = [];

  if (stats.pending_orders > 0) {
    const n = stats.pending_orders;
    items.push({
      icon: 'bag',
      tone: 'orange',
      to: '/orders',
      text: `${n} ${n === 1 ? 'order is' : 'orders are'} waiting for your response`,
    });
  }

  if (stats.low_stock > 0) {
    const n = stats.low_stock;
    items.push({
      icon: 'alert',
      tone: 'red',
      to: '/products',
      text: `${n} ${n === 1 ? 'product is' : 'products are'} low or out of stock`,
    });
  }

  if (stats.products === 0) {
    items.push({
      icon: 'box',
      tone: 'purple',
      to: '/products/new',
      text: 'Add your first product to start getting orders',
    });
  }

  return items;
}

function Dashboard() {
  const [stats, setStats] = useState(null);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      try {
        const data = await apiRequest('/admin/dashboard.php');
        if (!cancelled) setStats(data.stats);
      } catch (err) {
        if (!cancelled && !err.handled) showError(err.message, 'Could Not Load Dashboard');
      }
    };

    load();
    return () => {
      cancelled = true;
    };
  }, []);

  const attention = stats ? buildAttention(stats) : [];

  return (
    <div>
      <h2 className="section-title">Overview</h2>

      <div className="stat-grid">
        {STAT_CARDS.map((card) => (
          <Link to={card.to} className="stat-card" key={card.key}>
            <div className="stat-card-top">
              <div className={`stat-ico tone-${card.tone}`}>
                <Icon name={card.icon} size={22} />
              </div>
              <span className="stat-arrow">
                <Icon name="chevron" size={18} />
              </span>
            </div>

            {stats ? <h3>{stats[card.key]}</h3> : <span className="skeleton" />}
            <p>{card.label}</p>
          </Link>
        ))}
      </div>

      <h2 className="section-title section-gap">Quick Actions</h2>

      <div className="quick-row">
        {QUICK_ACTIONS.map((action) => (
          <Link to={action.to} className="quick-tile" key={action.label}>
            <div className="stat-ico tone-purple">
              <Icon name={action.icon} size={22} />
            </div>
            <span>{action.label}</span>
          </Link>
        ))}
      </div>

      {stats && (
        <>
          <h2 className="section-title section-gap">Needs Attention</h2>

          {attention.length === 0 ? (
            <div className="all-clear">
              <Icon name="check" size={22} />
              <span>You&apos;re all caught up. Nothing needs your attention.</span>
            </div>
          ) : (
            <div className="attention-list">
              {attention.map((item) => (
                <Link to={item.to} className="attention-item" key={item.text}>
                  <div className={`stat-ico small tone-${item.tone}`}>
                    <Icon name={item.icon} size={20} />
                  </div>
                  <span className="attention-text">{item.text}</span>
                  <span className="stat-arrow">
                    <Icon name="chevron" size={18} />
                  </span>
                </Link>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}

export default Dashboard;
