import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import SubHeader from '../Components/SubHeader';
import { apiRequest } from '../services/api';
import { confirmAction, showError, showToast } from '../services/alerts';
import { cleanNumberInput, formatNumber, todayInput } from '../utils/format';
import './Products.css';
import './Orders.css';

function Field({ label, error, hint, children }) {
  return (
    <div className="pf-field">
      <label>{label}</label>
      {children}
      {error ? <span className="pf-error">{error}</span> : hint && <span className="pf-hint">{hint}</span>}
    </div>
  );
}

function AcceptOrder() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [order, setOrder] = useState(null);
  const [items, setItems] = useState([]);
  const [assigned, setAssigned] = useState({});
  const [form, setForm] = useState({
    awb_number: '',
    tracking_link: '',
    expected_delivery_date: '',
    final_price: '',
    due_date: '',
  });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      try {
        const res = await apiRequest('/admin/orders/get.php', { params: { id } });
        if (cancelled) return;

        if (res.order.status !== 'pending') {
          showToast('info', 'This order has already been processed');
          navigate(`/orders/${id}`, { replace: true });
          return;
        }

        setOrder(res.order);
        setItems(res.items);

        // Pehle se ordered aur stock me se jo kam ho wahi bhar do
        const initial = {};
        res.items.forEach((item) => {
          const available = item.available === null ? 0 : Number(item.available);
          initial[item.id] = String(Math.max(Math.min(Number(item.quantity), available), 0));
        });
        setAssigned(initial);
      } catch (err) {
        if (!cancelled && !err.handled) {
          await showError(err.message, 'Could Not Load Order');
          navigate('/orders', { replace: true });
        }
      }
    };

    load();
    return () => {
      cancelled = true;
    };
  }, [id, navigate]);

  const setText = (name) => (e) => {
    setForm((prev) => ({ ...prev, [name]: e.target.value }));
    setErrors((prev) => ({ ...prev, [name]: '' }));
  };

  const setPrice = (e) => {
    setForm((prev) => ({ ...prev, final_price: cleanNumberInput(e.target.value) }));
    setErrors((prev) => ({ ...prev, final_price: '' }));
  };

  const setAssignedQty = (itemId) => (e) => {
    setAssigned((prev) => ({ ...prev, [itemId]: cleanNumberInput(e.target.value) }));
    setErrors((prev) => ({ ...prev, [`item_${itemId}`]: '' }));
  };

  const validate = () => {
    const found = {};
    let total = 0;

    items.forEach((item) => {
      const qty = Number(assigned[item.id] || 0);
      const available = item.available === null ? 0 : Number(item.available);

      if (qty > Number(item.quantity)) found[`item_${item.id}`] = 'More than the customer ordered';
      else if (qty > available) found[`item_${item.id}`] = `Only ${formatNumber(available)} in stock`;

      total += qty;
    });

    if (total <= 0) found.items = 'Assign stock for at least one item';
    if (!form.final_price || Number(form.final_price) <= 0) found.final_price = 'Enter the final price';
    if (form.tracking_link && !/^https?:\/\//i.test(form.tracking_link.trim())) {
      found.tracking_link = 'Link must start with http:// or https://';
    }

    return found;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (saving) return;

    const found = validate();
    if (Object.keys(found).length > 0) {
      setErrors(found);
      if (found.items) showError(found.items, 'Assign Stock');
      return;
    }

    const confirmed = await confirmAction({
      title: 'Accept this order?',
      text: `The assigned stock will be deducted from your inventory, and the order will be sent to the customer for acceptance at ₹${formatNumber(form.final_price)}.`,
      confirmText: 'Yes, accept & send',
    });

    if (!confirmed) return;

    setSaving(true);
    setErrors({});

    try {
      await apiRequest('/admin/orders/accept.php', {
        method: 'POST',
        body: {
          id: Number(id),
          final_price: form.final_price,
          awb_number: form.awb_number,
          tracking_link: form.tracking_link.trim(),
          expected_delivery_date: form.expected_delivery_date,
          due_date: form.due_date,
          items: items.map((item) => ({
            item_id: item.id,
            assigned_quantity: assigned[item.id] || '0',
          })),
        },
      });

      showToast('success', 'Order sent to the customer');
      navigate(`/orders/${id}`, { replace: true });
    } catch (err) {
      if (err.handled) return;
      setErrors(err.errors || {});
      showError(err.message, 'Could Not Accept Order');
    } finally {
      setSaving(false);
    }
  };

  if (!order) {
    return (
      <div>
        <SubHeader title="Accept Order" to={`/orders/${id}`} />
        <div className="page-loader">
          <div className="spinner" />
        </div>
      </div>
    );
  }

  return (
    <div>
      <SubHeader title="Accept Order" to={`/orders/${id}`} />

      <div className="stock-summary">
        <strong>{order.order_no}</strong>
        <span>{order.customer_name}</span>
      </div>

      <form onSubmit={handleSubmit} noValidate>
        <div className="pf-card">
          <h2 className="pf-title">1. Assign Stock</h2>
          <p className="pf-note">Choose how much of each item you will send. This is deducted from your stock.</p>

          {items.map((item) => {
            const available = item.available === null ? null : Number(item.available);
            const short = available !== null && available < Number(item.quantity);

            return (
              <div className="assign-item" key={item.id}>
                <div className="assign-info">
                  <strong>{item.product_name}</strong>
                  <span>
                    Ordered: {formatNumber(item.quantity)} {item.unit}
                  </span>
                  <span className={short ? 'low' : ''}>
                    In stock: {available === null ? 'not available' : `${formatNumber(available)} ${item.unit}`}
                  </span>
                </div>

                <div className="assign-input">
                  <input
                    className={errors[`item_${item.id}`] ? 'has-error' : ''}
                    type="text"
                    inputMode="decimal"
                    value={assigned[item.id] ?? ''}
                    onChange={setAssignedQty(item.id)}
                    aria-label={`Quantity to send for ${item.product_name}`}
                  />
                  {errors[`item_${item.id}`] && <span className="pf-error">{errors[`item_${item.id}`]}</span>}
                </div>
              </div>
            );
          })}
        </div>

        <div className="pf-card">
          <h2 className="pf-title">2. Delivery Details</h2>

          <Field label="AWB number (optional)" error={errors.awb_number}>
            <input type="text" placeholder="Courier AWB number" maxLength={60} value={form.awb_number} onChange={setText('awb_number')} />
          </Field>

          <Field label="Tracking link (optional)" error={errors.tracking_link}>
            <input
              className={errors.tracking_link ? 'has-error' : ''}
              type="url"
              inputMode="url"
              placeholder="https://..."
              value={form.tracking_link}
              onChange={setText('tracking_link')}
            />
          </Field>

          <Field label="Expected delivery date (optional)" error={errors.expected_delivery_date}>
            <input type="date" min={todayInput()} value={form.expected_delivery_date} onChange={setText('expected_delivery_date')} />
          </Field>
        </div>

        <div className="pf-card">
          <h2 className="pf-title">3. Price & Payment</h2>

          <Field label="Final price (₹) *" error={errors.final_price} hint="Total amount for this order.">
            <input
              className={errors.final_price ? 'has-error' : ''}
              type="text"
              inputMode="decimal"
              placeholder="Enter final price"
              value={form.final_price}
              onChange={setPrice}
            />
          </Field>

          <Field label="Due date (optional)" error={errors.due_date} hint="Date by which the remaining payment is due.">
            <input type="date" min={todayInput()} value={form.due_date} onChange={setText('due_date')} />
          </Field>
        </div>

        <button type="submit" className="primary-btn" disabled={saving}>
          {saving ? 'Sending...' : 'Accept & Send to Customer'}
        </button>
      </form>
    </div>
  );
}

export default AcceptOrder;
