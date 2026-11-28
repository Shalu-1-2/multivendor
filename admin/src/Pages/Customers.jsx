import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import Icon from '../Components/Icon';
import { apiRequest } from '../services/api';
import { formatNumber } from '../utils/format';
import './Products.css';
import './Orders.css';
import './Customers.css';

const FILTERS = [
  { key: 'all', label: 'All', count: 'total' },
  { key: 'due', label: 'With Due', count: 'with_due' },
  { key: 'blocked', label: 'Blocked', count: 'blocked' },
];

const initials = (name) =>
  name
    .split(' ')
    .map((part) => part[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

function Customers() {
  const [customers, setCustomers] = useState([]);
  const [counts, setCounts] = useState({ total: 0, with_due: 0, blocked: 0, total_due: '0' });
  const [pagination, setPagination] = useState({ page: 1, total: 0, total_pages: 1 });
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const requestId = useRef(0);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search.trim()), 400);
    return () => clearTimeout(timer);
  }, [search]);

  const load = useCallback(
    async (pageNum) => {
      const id = ++requestId.current;
      setLoading(true);
      setError('');

      try {
        const data = await apiRequest('/admin/customers/list.php', {
          params: { search: debouncedSearch, filter, page: pageNum, limit: 20 },
        });

        if (id !== requestId.current) return;
        setCustomers((prev) => (pageNum === 1 ? data.customers : [...prev, ...data.customers]));
        setCounts(data.counts);
        setPagination(data.pagination);
      } catch (err) {
        if (id === requestId.current && !err.handled) setError(err.message);
      } finally {
        if (id === requestId.current) setLoading(false);
      }
    },
    [debouncedSearch, filter]
  );

  useEffect(() => {
    load(1);
  }, [load]);

  const noFilters = !debouncedSearch && filter === 'all';

  return (
    <div>
      {Number(counts.total_due) > 0 && (
        <div className="due-summary">
          <span>Total due from customers</span>
          <strong>₹{formatNumber(counts.total_due)}</strong>
        </div>
      )}

      <div className="search-box">
        <Icon name="search" size={20} />
        <input
          type="search"
          placeholder="Search name, mobile or city"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <div className="chip-row scroll">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            type="button"
            className={`chip ${filter === f.key ? 'active' : ''}`}
            onClick={() => setFilter(f.key)}
          >
            {f.label}
            {counts[f.count] > 0 && <b className="chip-badge">{counts[f.count]}</b>}
          </button>
        ))}
      </div>

      {error && <div className="inline-error">{error}</div>}

      {loading && customers.length === 0 && (
        <div className="product-list">
          {[1, 2, 3].map((n) => (
            <div className="product-card skeleton-card" key={n} />
          ))}
        </div>
      )}

      {!loading && customers.length === 0 && !error && (
        <div className="empty-state">
          <div className="stat-ico tone-purple">
            <Icon name="users" size={26} />
          </div>
          <h3>{noFilters ? 'No customers yet' : 'Nothing found'}</h3>
          <p>
            {noFilters
              ? 'Customers appear here after they place an order with your shop.'
              : 'Try a different search or filter.'}
          </p>
        </div>
      )}

      <div className="product-list">
        {customers.map((c) => {
          const due = Number(c.due_amount);

          return (
            <Link to={`/customers/${c.id}`} className="cust-card" key={c.id}>
              <div className="cust-avatar">{initials(c.name)}</div>

              <div className="cust-info">
                <h3>
                  {c.name}
                  {c.link_status === 'blocked' && <em className="blocked-tag">Blocked</em>}
                </h3>
                <span>{[c.city, c.mobile].filter(Boolean).join(' · ')}</span>
                <span>
                  {c.order_count} {c.order_count === 1 ? 'order' : 'orders'}
                </span>
              </div>

              <div className="cust-due">
                {due > 0 ? (
                  <>
                    <strong className="owes">₹{formatNumber(due)}</strong>
                    <span>due</span>
                  </>
                ) : (
                  <span className="clear">No dues</span>
                )}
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

export default Customers;
