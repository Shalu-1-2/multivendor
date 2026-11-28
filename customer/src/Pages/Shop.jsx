import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import Icon from '../Components/Icon';
import SubHeader from '../Components/SubHeader';
import { apiRequest, assetUrl } from '../services/api';
import { showError } from '../services/alerts';
import { formatPrice } from '../utils/format';
import './Customer.css';

function Shop() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [shop, setShop] = useState(null);
  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, total: 0, total_pages: 1 });
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const requestId = useRef(0);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search.trim()), 400);
    return () => clearTimeout(timer);
  }, [search]);

  const load = useCallback(
    async (pageNum) => {
      const rid = ++requestId.current;
      setLoading(true);

      try {
        const data = await apiRequest('/customer/products.php', {
          params: { admin_id: id, search: debouncedSearch, page: pageNum, limit: 20 },
        });

        if (rid !== requestId.current) return;
        setShop(data.shop);
        setItems((prev) => (pageNum === 1 ? data.products : [...prev, ...data.products]));
        setPagination(data.pagination);
      } catch (err) {
        if (rid === requestId.current && !err.handled) {
          await showError(err.message, 'Could Not Load Shop');
          navigate('/home', { replace: true });
        }
      } finally {
        if (rid === requestId.current) setLoading(false);
      }
    },
    [id, debouncedSearch, navigate]
  );

  useEffect(() => {
    load(1);
  }, [load]);

  return (
    <div>
      <SubHeader title={shop ? shop.company_name : 'Shop'} to="/home" />

      <div className="search-box">
        <Icon name="search" size={20} />
        <input
          type="search"
          placeholder="Search products or brands"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {shop && (
        <p className="shop-sub">
          {[shop.city, shop.pincode].filter(Boolean).join(' - ')} · {pagination.total} products
        </p>
      )}

      {loading && items.length === 0 && (
        <div className="grid">
          {[1, 2, 3, 4].map((n) => (
            <div className="card skeleton-card tall" key={n} />
          ))}
        </div>
      )}

      {!loading && items.length === 0 && (
        <div className="empty-state">
          <div className="ico-chip purple">
            <Icon name="box" size={26} />
          </div>
          <h3>No products found</h3>
          <p>Try a different search.</p>
        </div>
      )}

      <div className="grid">
        {items.map((p) => (
          <Link to={`/product/${p.id}`} className="card product-tile" key={p.id}>
            <div className="tile-img">
              {p.image_url ? (
                <img src={assetUrl(p.image_url)} alt={p.name} loading="lazy" />
              ) : (
                <Icon name="box" size={32} />
              )}
              {!p.in_stock && <span className="oos-tag">Out of stock</span>}
            </div>

            <h3>{p.name}</h3>
            {p.brand && <span className="tile-brand">{p.brand}</span>}
            <strong className="tile-price">{formatPrice(p.price_min, p.price_max)}</strong>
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

export default Shop;
