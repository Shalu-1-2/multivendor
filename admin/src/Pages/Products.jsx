import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import Icon from '../Components/Icon';
import { apiRequest, assetUrl } from '../services/api';
import { formatNumber, formatPrice } from '../utils/format';
import './Products.css';

const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'low', label: 'Low Stock' },
];

function Products() {
  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, total: 0, total_pages: 1 });
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const requestId = useRef(0);

  // Har akshar par API call na ho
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
        const data = await apiRequest('/admin/products/list.php', {
          params: { search: debouncedSearch, stock: filter, page: pageNum, limit: 20 },
        });

        if (id !== requestId.current) return; // purana response ignore
        setItems((prev) => (pageNum === 1 ? data.products : [...prev, ...data.products]));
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

  const hasMore = pagination.page < pagination.total_pages;
  const noFilters = !debouncedSearch && filter === 'all';

  return (
    <div>
      <div className="search-box">
        <Icon name="search" size={20} />
        <input
          type="search"
          placeholder="Search products or brands"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <div className="chip-row">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            type="button"
            className={`chip ${filter === f.key ? 'active' : ''}`}
            onClick={() => setFilter(f.key)}
          >
            {f.label}
          </button>
        ))}
        <span className="chip-count">{pagination.total} items</span>
      </div>

      {error && <div className="inline-error">{error}</div>}

      {loading && items.length === 0 && (
        <div className="product-list">
          {[1, 2, 3].map((n) => (
            <div className="product-card skeleton-card" key={n} />
          ))}
        </div>
      )}

      {!loading && items.length === 0 && !error && (
        <div className="empty-state">
          <div className="stat-ico tone-purple">
            <Icon name="box" size={26} />
          </div>
          <h3>{noFilters ? 'No products yet' : 'Nothing found'}</h3>
          <p>
            {noFilters
              ? 'Add your first product to start receiving orders.'
              : 'Try a different search or filter.'}
          </p>
          {noFilters && (
            <Link to="/products/new" className="primary-btn small">
              Add Product
            </Link>
          )}
        </div>
      )}

      <div className="product-list">
        {items.map((p) => (
          <Link to={`/products/${p.id}`} className="product-card" key={p.id}>
            <div className="product-thumb">
              {p.image_url ? (
                <img src={assetUrl(p.image_url)} alt={p.name} loading="lazy" />
              ) : (
                <Icon name="box" size={26} />
              )}
            </div>

            <div className="product-info">
              <h3>{p.name}</h3>
              {p.brand && <span className="product-brand">{p.brand}</span>}
              <span className="product-price">{formatPrice(p.price_min, p.price_max)}</span>
            </div>

            <div className="product-stock">
              <strong className={p.is_low ? 'low' : ''}>{formatNumber(p.stock_quantity)}</strong>
              <span>{p.unit}</span>
              {p.is_low && <em>Low stock</em>}
            </div>
          </Link>
        ))}
      </div>

      {hasMore && (
        <button
          type="button"
          className="load-more"
          disabled={loading}
          onClick={() => load(pagination.page + 1)}
        >
          {loading ? 'Loading...' : 'Load more'}
        </button>
      )}

      {/* Naya product jodne ka button */}
      <div className="fab-wrap">
        <Link to="/products/new" className="fab" aria-label="Add product">
          <Icon name="plus" size={26} />
        </Link>
      </div>
    </div>
  );
}

export default Products;
