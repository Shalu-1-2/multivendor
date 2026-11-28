import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import SubHeader from '../Components/SubHeader';
import { apiRequest } from '../services/api';
import { showError, showToast } from '../services/alerts';
import { cleanNumberInput, formatNumber, todayInput } from '../utils/format';
import './Products.css';
import './Orders.css';

const METHODS = [
  { value: 'cash', label: 'Cash' },
  { value: 'upi', label: 'UPI' },
  { value: 'bank_transfer', label: 'Bank transfer' },
  { value: 'cheque', label: 'Cheque' },
  { value: 'other', label: 'Other' },
];

function Field({ label, error, hint, children }) {
  return (
    <div className="pf-field">
      <label>{label}</label>
      {children}
      {error ? <span className="pf-error">{error}</span> : hint && <span className="pf-hint">{hint}</span>}
    </div>
  );
}

function AddPayment() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [order, setOrder] = useState(null);
  const [form, setForm] = useState({ amount: '', method: 'cash', paid_on: todayInput(), note: '' });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      try {
        const res = await apiRequest('/admin/orders/get.php', { params: { id } });
        if (!cancelled) setOrder(res.order);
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

  const setAmount = (e) => {
    setForm((prev) => ({ ...prev, amount: cleanNumberInput(e.target.value) }));
    setErrors((prev) => ({ ...prev, amount: '' }));
  };

  const due = order ? Math.max(Number(order.final_price) - Number(order.paid_amount), 0) : 0;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (saving) return;

    if (!form.amount || Number(form.amount) <= 0) {
      setErrors({ amount: 'Enter the amount you received' });
      return;
    }

    if (Number(form.amount) > due + 0.001) {
      setErrors({ amount: `Cannot be more than the due amount (₹${formatNumber(due)})` });
      return;
    }

    setSaving(true);
    setErrors({});

    try {
      await apiRequest('/admin/payments/add.php', {
        method: 'POST',
        body: { order_id: Number(id), ...form },
      });

      showToast('success', 'Payment added');
      navigate(`/orders/${id}`, { replace: true });
    } catch (err) {
      if (err.handled) return;
      setErrors(err.errors || {});
      showError(err.message, 'Could Not Add Payment');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <SubHeader title="Add Payment" to={`/orders/${id}`} />

      {!order ? (
        <div className="page-loader">
          <div className="spinner" />
        </div>
      ) : (
        <form onSubmit={handleSubmit} noValidate>
          <div className="stock-summary">
            <strong>{order.order_no}</strong>
            <span>
              Final ₹{formatNumber(order.final_price)} · Paid ₹{formatNumber(order.paid_amount) || 0} · Due ₹{formatNumber(due) || 0}
            </span>
          </div>

          <div className="pf-card">
            <Field label="Amount received (₹) *" error={errors.amount}>
              <input
                className={errors.amount ? 'has-error' : ''}
                type="text"
                inputMode="decimal"
                placeholder="Enter amount"
                value={form.amount}
                onChange={setAmount}
              />
            </Field>

            <Field label="Payment method" error={errors.method}>
              <select value={form.method} onChange={setText('method')}>
                {METHODS.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="Date received" error={errors.paid_on}>
              <input type="date" max={todayInput()} value={form.paid_on} onChange={setText('paid_on')} />
            </Field>

            <Field label="Note (optional)" error={errors.note}>
              <input type="text" placeholder="Anything to remember" maxLength={255} value={form.note} onChange={setText('note')} />
            </Field>
          </div>

          <button type="submit" className="primary-btn" disabled={saving}>
            {saving ? 'Saving...' : 'Add Payment'}
          </button>
        </form>
      )}
    </div>
  );
}

export default AddPayment;
