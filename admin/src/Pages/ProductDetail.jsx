import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import Icon from '../Components/Icon';
import SubHeader from '../Components/SubHeader';
import { apiRequest, assetUrl } from '../services/api';
import { confirmAction, showError, showToast } from '../services/alerts';
import { formatDate, formatNumber, formatPrice } from '../utils/format';
import './Products.css';

const HISTORY_LABELS = {
  in: 'Stock added',
  out: 'Stock out',
  adjustment: 'Adjustment',
  return: 'Returned',
};

function ProductDetail() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [product, setProduct] = useState(null);
  const [history, setHistory] = useState([]);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      try {
        const data = await apiRequest('/admin/products/get.php', { params: { id } });
        if (cancelled) return;
        setProduct(data.product);
        setHistory(data.history);
      } catch (err) {
        if (!cancelled && !err.handled) {
          await showError(err.message, 'Could Not Load Product');
          navigate('/products', { replace: true });
        }
      }
    };

    load();
    return () => {
      cancelled = true;
    };
  }, [id, navigate]);

  const handleDelete = async () => {
    const confirmed = await confirmAction({
      title: 'Delete this product?',
      text: `${product.name} will be removed from your product list. Past orders and stock history are not affected.`,
      confirmText: 'Yes, delete',
      danger: true,
    });

    if (!confirmed) return;

    setDeleting(true);

    try {
      await apiRequest('/admin/products/delete.php', { method: 'POST', body: { id: Number(id) } });
      showToast('success', 'Product deleted');
      navigate('/products', { replace: true });
    } catch (err) {
      if (!err.handled) showError(err.message, 'Could Not Delete Product');
    } finally {
      setDeleting(false);
    }
  };

  if (!product) {
    return (
      <div>
        <SubHeader title="Product" to="/products" />
        <div className="page-loader">
          <div className="spinner" />
        </div>
      </div>
    );
  }

  const rows = [
    { label: 'Price range', value: formatPrice(product.price_min, product.price_max) },
    {
      label: 'Minimum selling price',
      value: product.min_sell_price ? `₹${formatNumber(product.min_sell_price)}` : '-',
    },
    { label: 'Unit', value: product.unit },
    { label: 'Low stock alert at', value: `${formatNumber(product.low_stock_alert) || 0} ${product.unit}` },
  ];

  return (
    <div>
      <SubHeader
        title="Product"
        to="/products"
        right={
          <Link to={`/products/${id}/edit`} className="sub-back" aria-label="Edit product">
            <Icon name="edit" size={20} />
          </Link>
        }
      />

      <div className="detail-hero">
        {product.image_url ? (
          <img src={assetUrl(product.image_url)} alt={product.name} />
        ) : (
          <Icon name="box" size={44} />
        )}
      </div>

      <h2 className="detail-name">{product.name}</h2>
      {product.brand && <p className="detail-brand">{product.brand}</p>}

      <div className="stock-card">
        <div>
          <span>Stock available</span>
          <strong className={product.is_low ? 'low' : ''}>
            {formatNumber(product.stock_quantity)} <small>{product.unit}</small>
          </strong>
          {product.is_low && <em>Low stock</em>}
        </div>

        <Link to={`/products/${id}/stock`} className="primary-btn small">
          <Icon name="plus" size={18} /> Add Stock
        </Link>
      </div>

      <div className="pf-card">
        {rows.map((row) => (
          <div className="detail-row" key={row.label}>
            <span>{row.label}</span>
            <strong>{row.value}</strong>
          </div>
        ))}
      </div>

      {product.description && (
        <div className="pf-card">
          <h2 className="pf-title">Description</h2>
          <p className="detail-desc">{product.description}</p>
        </div>
      )}

      <div className="pf-card">
        <h2 className="pf-title">Stock History</h2>

        {history.length === 0 ? (
          <p className="pf-note">No stock entries yet.</p>
        ) : (
          history.map((entry) => {
            const supplier = [entry.supplier_name, entry.supplier_company].filter(Boolean).join(', ');
            const lines = [
              entry.buy_price ? `Bought at ₹${formatNumber(entry.buy_price)}` : null,
              supplier ? `From ${supplier}` : null,
              entry.supplier_phone || null,
              entry.note || null,
            ].filter(Boolean);

            return (
              <div className="history-item" key={entry.id}>
                <div>
                  <strong>{HISTORY_LABELS[entry.type] || entry.type}</strong>
                  <span>{formatDate(entry.created_at)}</span>
                  {lines.map((line) => (
                    <span key={line}>{line}</span>
                  ))}
                </div>
                <b className={entry.type === 'out' ? 'minus' : 'plus'}>
                  {entry.type === 'out' ? '−' : '+'}
                  {formatNumber(entry.quantity)}
                </b>
              </div>
            );
          })
        )}
      </div>

      <button type="button" className="danger-btn" onClick={handleDelete} disabled={deleting}>
        <Icon name="trash" size={20} />
        {deleting ? 'Deleting...' : 'Delete Product'}
      </button>
    </div>
  );
}

export default ProductDetail;
