import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import Icon from '../Components/Icon';
import { apiRequest } from '../services/api';
import './Customer.css';

function Home() {
  const [shops, setShops] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, total: 0, total_pages: 1 });
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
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
        const data = await apiRequest('/customer/shops.php', {
          params: { search: debouncedSearch, page: pageNum, limit: 20 },
        });

        if (id !== requestId.current) return;
        setShops((prev) => (pageNum === 1 ? data.shops : [...prev, ...data.shops]));
        setPagination(data.pagination);
      } catch (err) {
        if (id === requestId.current && !err.handled) setError(err.message);
      } finally {
        if (id === requestId.current) setLoading(false);
      }
    },
    [debouncedSearch]
  );

  useEffect(() => {
    load(1);
  }, [load]);

  return (
    <div>
      <div className="search-box">
        <Icon name="search" size={20} />
        <input
          type="search"
          placeholder="Search shops or city"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <h2 className="section-title">Shops</h2>

      {error && <div className="inline-error">{error}</div>}

      {loading && shops.length === 0 && (
        <div className="list">
          {[1, 2, 3].map((n) => (
            <div className="card skeleton-card" key={n} />
          ))}
        </div>
      )}

      {!loading && shops.length === 0 && !error && (
        <div className="empty-state">
          <div className="ico-chip purple">
            <Icon name="store" size={26} />
          </div>
          <h3>No shops found</h3>
          <p>{debouncedSearch ? 'Try a different search.' : 'No shops are available right now. Please check back soon.'}</p>
        </div>
      )}

      <div className="list">
        {shops.map((shop) => (
          <Link to={`/shop/${shop.id}`} className="card shop-card" key={shop.id}>
            <div className="ico-chip purple">
              <Icon name="store" size={24} />
            </div>

            <div className="shop-info">
              <h3>{shop.company_name}</h3>
              <span>{[shop.city, shop.pincode].filter(Boolean).join(' - ') || 'Location not set'}</span>
              <em>{shop.product_count} {shop.product_count === 1 ? 'product' : 'products'}</em>
            </div>

            <span className="chev">
              <Icon name="chevron" size={20} />
            </span>
          </Link>
        ))}
      </div>

      {pagination.page < pagination.total_pages && (
        <button type="button" className="load-more" disabled={loading} onClick={() => load(pagination.page + 1)}>
          {loading ? 'Loading...' : 'Load more'}
        </button>
      )}
    </div>
  );
}

export default Home;
