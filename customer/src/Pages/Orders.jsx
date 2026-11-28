import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import Icon from '../Components/Icon';
import { apiRequest } from '../services/api';
import { formatDate, formatNumber } from '../utils/format';
import { statusInfo } from '../utils/status';
import './Customer.css';

function Orders() {
  const [orders, setOrders] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, total: 0, total_pages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const requestId = useRef(0);

  const load = useCallback(async (pageNum) => {
    const id = ++requestId.current;
    setLoading(true);
    setError('');

    try {
      const data = await apiRequest('/customer/orders.php', { params: { page: pageNum, limit: 20 } });

      if (id !== requestId.current) return;
      setOrders((prev) => (pageNum === 1 ? data.orders : [...prev, ...data.orders]));
      setPagination(data.pagination);
    } catch (err) {
      if (id === requestId.current && !err.handled) setError(err.message);
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    load(1);
  }, [load]);

  return (
    <div>
      {error && <div className="inline-error">{error}</div>}

      {loading && orders.length === 0 && (
        <div className="list">
          {[1, 2, 3].map((n) => (
            <div className="card skeleton-card" key={n} />
          ))}
        </div>
      )}

      {!loading && orders.length === 0 && !error && (
        <div className="empty-state">
          <div className="ico-chip purple">
            <Icon name="list" size={26} />
          </div>
          <h3>No orders yet</h3>
          <p>Your orders will show up here once you place one.</p>
          <Link to="/home" className="primary-btn small">
            Browse Shops
          </Link>
        </div>
      )}

      <div className="list">
        {orders.map((order) => {
          const status = statusInfo(order.status);

          return (
            <Link to={`/orders/${order.id}`} className="card order-card" key={order.id}>
              <div className="order-top">
                <strong>{order.order_no}</strong>
                <span className={`pill ${status.tone}`}>{status.label}</span>
              </div>

              <p className="order-shop">{order.company_name}</p>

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
