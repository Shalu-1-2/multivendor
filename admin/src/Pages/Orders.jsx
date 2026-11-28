import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import Icon from '../Components/Icon';
import { apiRequest } from '../services/api';
import { formatDate, formatNumber } from '../utils/format';
import { statusInfo } from '../utils/status';
import './Products.css';
import './Orders.css';

const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'pending', label: 'New' },
  { key: 'awaiting', label: 'Awaiting' },
  { key: 'active', label: 'Active' },
  { key: 'closed', label: 'Closed' },
];

function Orders() {
  const [orders, setOrders] = useState([]);
  const [counts, setCounts] = useState({});
  const [pagination, setPagination] = useState({ page: 1, total: 0, total_pages: 1 });
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const requestId = useRef(0);

  const load = useCallback(
    async (pageNum) => {
      const id = ++requestId.current;
      setLoading(true);
      setError('');

      try {
        const data = await apiRequest('/admin/orders/list.php', {
          params: { filter, page: pageNum, limit: 20 },
        });

        if (id !== requestId.current) return;
        setOrders((prev) => (pageNum === 1 ? data.orders : [...prev, ...data.orders]));
        setCounts(data.counts);
        setPagination(data.pagination);
      } catch (err) {
        if (id === requestId.current && !err.handled) setError(err.message);
      } finally {
        if (id === requestId.current) setLoading(false);
      }
    },
    [filter]
  );

  useEffect(() => {
    load(1);
  }, [load]);

  return (
    <div>
      <div className="chip-row scroll">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            type="button"
            className={`chip ${filter === f.key ? 'active' : ''}`}
            onClick={() => setFilter(f.key)}
          >
            {f.label}
            {counts[f.key] > 0 && <b className="chip-badge">{counts[f.key]}</b>}
          </button>
        ))}
      </div>

      {error && <div className="inline-error">{error}</div>}

      {loading && orders.length === 0 && (
        <div className="product-list">
          {[1, 2, 3].map((n) => (
            <div className="product-card skeleton-card" key={n} />
          ))}
        </div>
      )}

      {!loading && orders.length === 0 && !error && (
        <div className="empty-state">
          <div className="stat-ico tone-purple">
            <Icon name="bag" size={26} />
          </div>
          <h3>No orders here</h3>
          <p>{filter === 'all' ? 'Orders from customers will show up here.' : 'No orders in this list.'}</p>
        </div>
      )}

      <div className="product-list">
        {orders.map((order) => {
          const status = statusInfo(order.status);

          return (
            <Link to={`/orders/${order.id}`} className="order-card" key={order.id}>
              <div className="order-top">
                <strong>{order.order_no}</strong>
                <span className={`pill ${status.tone}`}>{status.label}</span>
              </div>

              <p className="order-customer">
                {order.customer_name}
                {order.customer_city ? ` · ${order.customer_city}` : ''}
              </p>

              <div className="order-bottom">
                <span>
                  {order.item_count} {order.item_count === 1 ? 'item' : 'items'} · {formatDate(order.created_at)}
                </span>
                {order.final_price !== null && <b>₹{formatNumber(order.final_price)}</b>}
              </div>
            </Link>
          );
        })}
      </div>

      {pagination.page < pagination.total_pages && (
        <button type="button" className="load-more" disabled={loading} onClick={() => load(pagination.page + 1)}>
          {loading ? 'Loading...' : 'Load more'}
        </button>
      )}
    </div>
  );
}

export default Orders;
