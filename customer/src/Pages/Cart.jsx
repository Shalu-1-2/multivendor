import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Icon from '../Components/Icon';
import QtyStepper from '../Components/QtyStepper';
import { apiRequest, assetUrl } from '../services/api';
import { confirmAction, showError, showSuccessChoice, showToast } from '../services/alerts';
import { formatPrice } from '../utils/format';
import { notifyCartChanged } from '../utils/status';
import './Customer.css';

function Cart() {
  const navigate = useNavigate();

  const [shops, setShops] = useState(null);
  const [notes, setNotes] = useState({});
  const [busyKey, setBusyKey] = useState('');

  const load = useCallback(async () => {
    try {
      const data = await apiRequest('/customer/cart.php');
      setShops(data.shops);
    } catch (err) {
      if (!err.handled) showError(err.message, 'Could Not Load Cart');
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const updateQty = async (item, quantity) => {
    setBusyKey(`item-${item.product_id}`);

    try {
      await apiRequest('/customer/cart-update.php', {
        method: 'POST',
        body: { product_id: item.product_id, quantity },
      });
      await load();
      notifyCartChanged();
    } catch (err) {
      if (!err.handled) showError(err.message, 'Could Not Update Cart');
    } finally {
      setBusyKey('');
    }
  };

  const removeItem = async (item) => {
    const confirmed = await confirmAction({
      title: 'Remove this item?',
      text: `${item.name} will be removed from your cart.`,
      confirmText: 'Yes, remove',
      danger: true,
    });

    if (confirmed) updateQty(item, 0);
  };

  const placeOrder = async (shop) => {
    const confirmed = await confirmAction({
      title: 'Place this order?',
      text: `${shop.items.length} ${shop.items.length === 1 ? 'item' : 'items'} will be sent to ${shop.company_name}. The shop will confirm the final price.`,
      confirmText: 'Yes, place order',
    });

    if (!confirmed) return;

    setBusyKey(`shop-${shop.admin_id}`);

    try {
      const data = await apiRequest('/customer/orders-create.php', {
        method: 'POST',
        body: { admin_id: shop.admin_id, note: notes[shop.admin_id] || '' },
      });

      notifyCartChanged();
      await load();

      const viewOrder = await showSuccessChoice({
        title: 'Order Placed',
        text: `Your order ${data.order.order_no} has been sent to ${shop.company_name}.`,
        confirmText: 'View Order',
        cancelText: 'Close',
      });

      if (viewOrder) navigate(`/orders/${data.order.id}`);
    } catch (err) {
      if (!err.handled) showError(err.message, 'Could Not Place Order');
    } finally {
      setBusyKey('');
    }
  };

  if (shops === null) {
    return (
      <div className="page-loader">
        <div className="spinner" />
      </div>
    );
  }

  if (shops.length === 0) {
    return (
      <div className="empty-state">
        <div className="ico-chip purple">
          <Icon name="cart" size={26} />
        </div>
        <h3>Your cart is empty</h3>
        <p>Browse shops and add products to your cart.</p>
        <Link to="/home" className="primary-btn small">
          Browse Shops
        </Link>
      </div>
    );
  }

  return (
    <div>
      {shops.map((shop) => {
        const hasOutOfStock = shop.items.some((item) => !item.in_stock);
        const placing = busyKey === `shop-${shop.admin_id}`;

        return (
          <div className="cart-group" key={shop.admin_id}>
            <div className="cart-shop">
              <Icon name="store" size={20} />
              <strong>{shop.company_name}</strong>
            </div>

            {shop.items.map((item) => (
              <div className="cart-item" key={item.product_id}>
                <div className="cart-thumb">
                  {item.image_url ? (
                    <img src={assetUrl(item.image_url)} alt={item.name} />
                  ) : (
                    <Icon name="box" size={22} />
                  )}
                </div>

                <div className="cart-info">
                  <h3>{item.name}</h3>
                  <span>{formatPrice(item.price_min, item.price_max)} / {item.unit}</span>
                  {!item.in_stock && <em className="oos-inline">Out of stock</em>}

                  <div className="cart-controls">
                    <QtyStepper
                      value={item.quantity}
                      onChange={(q) => updateQty(item, q)}
                      disabled={busyKey === `item-${item.product_id}` || placing}
                    />
                    <button
                      type="button"
                      className="icon-btn"
                      onClick={() => removeItem(item)}
                      disabled={placing}
                      aria-label="Remove item"
                    >
                      <Icon name="trash" size={20} />
                    </button>
                  </div>
                </div>
              </div>
            ))}

            <textarea
              className="note-input"
              rows="2"
              placeholder="Note for the shop (optional)"
              maxLength={255}
              value={notes[shop.admin_id] || ''}
              onChange={(e) => setNotes((prev) => ({ ...prev, [shop.admin_id]: e.target.value }))}
            />

            {hasOutOfStock && (
              <div className="inline-error">Remove out of stock items to place this order.</div>
            )}

            <button
              type="button"
              className="primary-btn"
              disabled={hasOutOfStock || placing}
              onClick={() => placeOrder(shop)}
            >
              {placing ? 'Placing order...' : 'Place Order'}
            </button>
            <p className="price-note">The shop will confirm the final price after your order.</p>
          </div>
        );
      })}
    </div>
  );
}

export default Cart;
