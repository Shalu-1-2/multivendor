import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import Icon from '../Components/Icon';
import SubHeader from '../Components/SubHeader';
import { apiRequest } from '../services/api';
import { confirmAction, showError, showToast } from '../services/alerts';
import { formatDate, formatNumber } from '../utils/format';
import { statusInfo } from '../utils/status';
import './Products.css';
import './Orders.css';
import './Customers.css';

function CustomerDetail() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [data, setData] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await apiRequest('/admin/customers/get.php', { params: { id } });
      setData(res);
    } catch (err) {
      if (!err.handled) {
        await showError(err.message, 'Could Not Load Customer');
        navigate('/customers', { replace: true });
      }
    }
  }, [id, navigate]);

  useEffect(() => {
    load();
  }, [load]);

  if (!data) {
    return (
      <div>
        <SubHeader title="Customer" to="/customers" />
        <div className="page-loader">
          <div className="spinner" />
        </div>
      </div>
    );
  }

  const { customer, stats, orders } = data;
  const blocked = customer.link_status === 'blocked';
  const due = Number(stats.due);

  const initials = customer.name
    .split(' ')
    .map((part) => part[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  const address = [customer.address, [customer.city, customer.pincode].filter(Boolean).join(' - ')]
    .filter(Boolean)
    .join(', ');

  const handleToggle = async () => {
    const confirmed = await confirmAction({
      title: blocked ? 'Unblock this customer?' : 'Block this customer?',
      text: blocked
        ? `${customer.name} will be able to place orders with your shop again.`
        : `${customer.name} will not be able to place new orders with your shop. Existing orders are not affected, and other shops are not affected.`,
      confirmText: blocked ? 'Yes, unblock' : 'Yes, block',
      danger: !blocked,
    });

    if (!confirmed) return;

    setBusy(true);

    try {
      const res = await apiRequest('/admin/customers/set-status.php', {
        method: 'POST',
        body: { customer_id: customer.id, status: blocked ? 'active' : 'blocked' },
      });
      showToast('success', res.message);
      await load();
    } catch (err) {
      if (!err.handled) showError(err.message, 'Could Not Update Customer');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <SubHeader title="Customer" to="/customers" />

      <div className="profile-box">
        <div className="cust-avatar big">{initials}</div>
        <h2>{customer.name}</h2>
        <p>Customer since {formatDate(customer.since)}</p>
        {blocked && <span className="blocked-tag solo">Blocked for your shop</span>}
      </div>

      <div className="pf-card">
        <h2 className="pf-title">Contact</h2>
        <div className="detail-row">
          <span>Mobile</span>
          <strong>{customer.mobile}</strong>
        </div>
        <div className="detail-row">
          <span>Email</span>
          <strong className="plain-case">{customer.email}</strong>
        </div>
        <div className="detail-row">
          <span>Address</span>
          <strong className="plain-case">{address || '-'}</strong>
        </div>

        <div className="contact-row">
          <a href={`tel:${customer.mobile}`} className="contact-btn">
            <Icon name="phone" size={18} /> Call
          </a>
          <a
            href={`https://wa.me/91${customer.mobile}`}
            target="_blank"
            rel="noopener noreferrer"
            className="contact-btn green"
          >
            <Icon name="chat" size={18} /> WhatsApp
          </a>
        </div>
      </div>

      <div className="stat-trio">
        <div>
          <span>Orders</span>
          <strong>{stats.total_orders}</strong>
        </div>
        <div>
          <span>Billed</span>
          <strong>₹{formatNumber(stats.billed) || 0}</strong>
        </div>
        <div>
          <span>Paid</span>
          <strong>₹{formatNumber(stats.paid) || 0}</strong>
        </div>
      </div>

      <div className={`due-box-admin ${due > 0 ? 'owes' : ''}`}>
        <span>{due > 0 ? 'Amount due' : 'No dues'}</span>
        <strong>₹{formatNumber(due) || 0}</strong>
      </div>

      <div className="pf-card">
        <h2 className="pf-title">Orders</h2>

        {orders.length === 0 && <p className="pf-note">No orders yet.</p>}

        {orders.map((order) => {
          const status = statusInfo(order.status);

          return (
            <Link to={`/orders/${order.id}`} className="cust-order" key={order.id}>
              <div>
                <strong>{order.order_no}</strong>
                <span>
                  {order.item_count} {order.item_count === 1 ? 'item' : 'items'} · {formatDate(order.created_at)}
                </span>
              </div>
              <div className="cust-order-right">
                {order.final_price !== null && <b>₹{formatNumber(order.final_price)}</b>}
                <span className={`pill ${status.tone}`}>{status.label}</span>
              </div>
            </Link>
          );
        })}
      </div>

      <button type="button" className={blocked ? 'outline-btn' : 'danger-btn'} onClick={handleToggle} disabled={busy}>
        {busy ? 'Please wait...' : blocked ? 'Unblock Customer' : 'Block Customer'}
      </button>
    </div>
  );
}

export default CustomerDetail;
