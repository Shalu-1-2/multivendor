import React, { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import Icon from '../Components/Icon';
import SubHeader from '../Components/SubHeader';
import { apiRequest } from '../services/api';
import { confirmAction, showError, showSuccessChoice, showToast } from '../services/alerts';
import { cleanNumberInput, formatDate, formatNumber } from '../utils/format';
import './Customer.css';
import './Payments.css';

const METHODS = [
  { value: 'upi', label: 'UPI' },
  { value: 'bank_transfer', label: 'Bank transfer' },
  { value: 'cash', label: 'Cash' },
  { value: 'other', label: 'Other' },
];

function AcceptOrder() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [data, setData] = useState(null);
  const [advance, setAdvance] = useState('');
  const [method, setMethod] = useState('upi');
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [declining, setDeclining] = useState(false);

  const fileRef = useRef(null);
  const objectUrl = useRef(null);
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      try {
        const res = await apiRequest('/customer/order.php', { params: { id } });
        if (cancelled) return;

        if (res.order.status !== 'awaiting_customer') {
          showToast('info', 'This order does not need your acceptance');
          navigate(`/orders/${id}`, { replace: true });
          return;
        }

        setData(res);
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

  useEffect(
    () => () => {
      if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
    },
    []
  );

  if (!data) {
    return (
      <div>
        <SubHeader title="Accept Order" to={`/orders/${id}`} />
        <div className="page-loader">
          <div className="spinner" />
        </div>
      </div>
    );
  }

  const { order, items } = data;
  const finalPrice = Number(order.final_price);
  const advanceNum = Number(advance || 0);
  const due = Math.max(finalPrice - advanceNum, 0);

  const handlePick = (e) => {
    const picked = e.target.files?.[0];
    e.target.value = '';
    if (!picked) return;

    if (!/^image\/(jpeg|png|webp)$/.test(picked.type)) {
      showError('Please choose a JPG, PNG or WEBP image.', 'Invalid Image');
      return;
    }

    if (picked.size > 2 * 1024 * 1024) {
      showError('Screenshot must be smaller than 2 MB.', 'Image Too Large');
      return;
    }

    if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
    objectUrl.current = URL.createObjectURL(picked);

    setFile(picked);
    setPreview(objectUrl.current);
  };

  const removeFile = () => {
    if (objectUrl.current) {
      URL.revokeObjectURL(objectUrl.current);
      objectUrl.current = null;
    }
    setFile(null);
    setPreview(null);
  };

  const handleAccept = async () => {
    if (saving) return;

    if (advanceNum > finalPrice) {
      setErrors({ advance_amount: 'Advance cannot be more than the final price' });
      return;
    }

    const confirmed = await confirmAction({
      title: 'Accept this order?',
      text: `You agree to the final price of ₹${formatNumber(finalPrice)}.${
        advanceNum > 0 ? ` Your advance of ₹${formatNumber(advanceNum)} will be sent to the shop for confirmation.` : ''
      }`,
      confirmText: 'Yes, accept order',
    });

    if (!confirmed) return;

    setSaving(true);
    setErrors({});

    try {
      const body = new FormData();
      body.append('id', String(order.id));
      body.append('method', method);
      if (advanceNum > 0) {
        body.append('advance_amount', advance);
        if (file) body.append('screenshot', file);
      }

      await apiRequest('/customer/order-accept.php', { method: 'POST', body });

      const view = await showSuccessChoice({
        title: 'Order Accepted',
        text: `Your order ${order.order_no} is confirmed.`,
        confirmText: 'View Order',
        cancelText: 'Close',
      });

      navigate(view ? `/orders/${order.id}` : '/orders', { replace: true });
    } catch (err) {
      if (err.handled) return;
      setErrors(err.errors || {});
      showError(err.message, 'Could Not Accept Order');
    } finally {
      setSaving(false);
    }
  };

  const handleDecline = async () => {
    const confirmed = await confirmAction({
      title: 'Decline this order?',
      text: 'The order will be cancelled. You can place a new order any time.',
      confirmText: 'Yes, decline order',
      danger: true,
    });

    if (!confirmed) return;

    setDeclining(true);

    try {
      await apiRequest('/customer/order-decline.php', { method: 'POST', body: { id: order.id } });
      showToast('success', 'Order declined');
      navigate('/orders', { replace: true });
    } catch (err) {
      if (!err.handled) showError(err.message, 'Could Not Decline Order');
    } finally {
      setDeclining(false);
    }
  };

  return (
    <div>
      <SubHeader title="Accept Order" to={`/orders/${id}`} />

      <div className="final-price">
        <span>Final price</span>
        <strong>₹{formatNumber(finalPrice)}</strong>
      </div>

      <div className="card plain">
        <h3 className="block-title">{order.order_no}</h3>
        {items.map((item) => (
          <div className="item-row" key={`${item.product_name}-${item.unit}`}>
            <span>{item.product_name}</span>
            <b>
              {item.assigned_quantity !== null && Number(item.assigned_quantity) !== Number(item.quantity)
                ? `${formatNumber(item.assigned_quantity)} of ${formatNumber(item.quantity)} ${item.unit}`
                : `${formatNumber(item.quantity)} ${item.unit}`}
            </b>
          </div>
        ))}
        {order.expected_delivery_date && (
          <div className="item-row">
            <span>Expected delivery</span>
            <b>{formatDate(order.expected_delivery_date)}</b>
          </div>
        )}
      </div>

      <div className="card plain">
        <h3 className="block-title">Advance Payment (optional)</h3>
        <p className="pay-note">
          Pay the shop directly (UPI, bank transfer or cash) and enter the amount here. You can attach a screenshot as proof. The shop will confirm it.
        </p>

        <div className="form-field">
          <label>Advance amount paid (₹)</label>
          <input
            className={errors.advance_amount ? 'has-error' : ''}
            type="text"
            inputMode="decimal"
            placeholder="0"
            value={advance}
            onChange={(e) => {
              setAdvance(cleanNumberInput(e.target.value));
              setErrors({});
            }}
          />
          {errors.advance_amount && <span className="field-error">{errors.advance_amount}</span>}
        </div>

        {advanceNum > 0 && (
          <>
            <div className="form-field">
              <label>Paid through</label>
              <select value={method} onChange={(e) => setMethod(e.target.value)}>
                {METHODS.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-field">
              <label>Payment screenshot (optional)</label>
              <button type="button" className="upload-box" onClick={() => fileRef.current?.click()}>
                {preview ? (
                  <img src={preview} alt="Payment screenshot" />
                ) : (
                  <>
                    <Icon name="camera" size={24} />
                    <span>Add screenshot</span>
                  </>
                )}
              </button>
              {preview && (
                <button type="button" className="link-btn" onClick={removeFile}>
                  Remove screenshot
                </button>
              )}
              <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={handlePick} />
              {errors.screenshot && <span className="field-error">{errors.screenshot}</span>}
            </div>
          </>
        )}

        <div className="due-box">
          <div>
            <span>Due after advance</span>
            {order.due_date && <small>Due date: {formatDate(order.due_date)}</small>}
          </div>
          <strong>₹{formatNumber(due) || 0}</strong>
        </div>
      </div>

      <div className="action-stack">
        <button type="button" className="primary-btn" onClick={handleAccept} disabled={saving || declining}>
          {saving ? 'Accepting...' : 'Accept Order'}
        </button>
        <button type="button" className="danger-btn" onClick={handleDecline} disabled={saving || declining}>
          {declining ? 'Declining...' : 'Decline Order'}
        </button>
      </div>
    </div>
  );
}

export default AcceptOrder;
