import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import Icon from '../Components/Icon';
import QtyStepper from '../Components/QtyStepper';
import SubHeader from '../Components/SubHeader';
import { apiRequest, assetUrl } from '../services/api';
import { confirmAction, showError, showSuccessChoice, showToast } from '../services/alerts';
import { formatPrice } from '../utils/format';
import { notifyCartChanged } from '../utils/status';
import './Customer.css';

function ProductDetail() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [product, setProduct] = useState(null);
  const [shop, setShop] = useState(null);
  const [qty, setQty] = useState(1);
  const [busy, setBusy] = useState('');

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      try {
        const data = await apiRequest('/customer/product.php', { params: { id } });
        if (cancelled) return;
        setProduct(data.product);
        setShop(data.shop);
      } catch (err) {
        if (!cancelled && !err.handled) {
          await showError(err.message, 'Could Not Load Product');
          navigate('/home', { replace: true });
        }
      }
    };

    load();
    return () => {
      cancelled = true;
    };
  }, [id, navigate]);

  if (!product || !shop) {
    return (
      <div>
        <SubHeader title="Product" to="/home" />
        <div className="page-loader">
          <div className="spinner" />
        </div>
      </div>
    );
  }

  const handleAddToCart = async () => {
    setBusy('cart');

    try {
      await apiRequest('/customer/cart-add.php', {
        method: 'POST',
        body: { product_id: product.id, quantity: qty },
      });
      notifyCartChanged();
      showToast('success', 'Added to cart');
    } catch (err) {
      if (!err.handled) showError(err.message, 'Could Not Add to Cart');
    } finally {
      setBusy('');
    }
  };

  const handleOrderNow = async () => {
    const confirmed = await confirmAction({
      title: 'Place this order?',
      text: `${qty} ${product.unit} of ${product.name} from ${shop.company_name}. The shop will confirm the final price.`,
      confirmText: 'Yes, place order',
    });

    if (!confirmed) return;

    setBusy('order');

    try {
      const data = await apiRequest('/customer/orders-create.php', {
        method: 'POST',
        body: { admin_id: shop.id, items: [{ product_id: product.id, quantity: qty }] },
      });

      const viewOrder = await showSuccessChoice({
        title: 'Order Placed',
        text: `Your order ${data.order.order_no} has been sent to ${shop.company_name}.`,
        confirmText: 'View Order',
        cancelText: 'Keep Shopping',
      });

      if (viewOrder) navigate(`/orders/${data.order.id}`);
    } catch (err) {
      if (!err.handled) showError(err.message, 'Could Not Place Order');
    } finally {
      setBusy('');
    }
  };

  // Shop ke WhatsApp par product ki detail ke saath message
  const handleWhatsApp = () => {
    const text =
      `Hello ${shop.company_name}, I am interested in ${product.name}` +
      `${product.brand ? ` (${product.brand})` : ''}. ` +
      `Price range: ${formatPrice(product.price_min, product.price_max)}. ` +
      'Please share the best price and availability.';

    window.open(`https://wa.me/91${shop.mobile}?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
  };

  return (
    <div>
      <SubHeader title="Product" to={`/shop/${shop.id}`} />

      <div className="detail-hero">
        {product.image_url ? (
          <img src={assetUrl(product.image_url)} alt={product.name} />
        ) : (
          <Icon name="box" size={48} />
        )}
      </div>

      <h2 className="detail-name">{product.name}</h2>
      {product.brand && <p className="detail-brand">{product.brand}</p>}

      <div className="price-card">
        <span>Price range (per {product.unit})</span>
        <strong>{formatPrice(product.price_min, product.price_max)}</strong>
        <small>The shop confirms the final price after you order.</small>
      </div>

      <div className="card plain">
        <div className="info-line">
          <Icon name="store" size={20} />
          <div>
            <span>Sold by</span>
            <p>{shop.company_name}{shop.city ? `, ${shop.city}` : ''}</p>
          </div>
        </div>

        {product.description && (
          <p className="detail-desc">{product.description}</p>
        )}
      </div>

      {product.in_stock ? (
        <>
          <div className="qty-row">
            <span>Quantity ({product.unit})</span>
            <QtyStepper value={qty} onChange={setQty} disabled={busy !== ''} />
          </div>

          <div className="action-row">
            <button type="button" className="outline-btn" onClick={handleAddToCart} disabled={busy !== ''}>
              <Icon name="cart" size={20} />
              {busy === 'cart' ? 'Adding...' : 'Add to Cart'}
            </button>

            <button type="button" className="primary-btn" onClick={handleOrderNow} disabled={busy !== ''}>
              {busy === 'order' ? 'Placing...' : 'Order Now'}
            </button>
          </div>
        </>
      ) : (
        <div className="oos-box">This product is currently out of stock.</div>
      )}

      <button type="button" className="whatsapp-btn" onClick={handleWhatsApp}>
        <Icon name="chat" size={20} />
        Chat on WhatsApp
      </button>
    </div>
  );
}

export default ProductDetail;
