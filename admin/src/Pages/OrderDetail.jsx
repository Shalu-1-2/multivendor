import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import Icon from '../Components/Icon';
import SubHeader from '../Components/SubHeader';
import { apiRequest, assetUrl, downloadPdf } from '../services/api';
import { confirmAction, promptReason, showError, showToast } from '../services/alerts';
import { formatDate, formatDateTime, formatNumber } from '../utils/format';
import { statusInfo } from '../utils/status';
import './Products.css';
import './Orders.css';

const METHOD_LABEL = {
  upi: 'UPI',
  bank_transfer: 'Bank transfer',
  cash: 'Cash',
  cheque: 'Cheque',
  other: 'Other',
};

const PAYMENT_LABEL = { pending: 'Awaiting confirmation', confirmed: 'Confirmed', rejected: 'Not received' };
const PAYMENT_TONE = { pending: 'orange', confirmed: 'green', rejected: 'red' };

function OrderDetail() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [data, setData] = useState(null);
  const [busy, setBusy] = useState('');

  const load = useCallback(async () => {
    try {
      const res = await apiRequest('/admin/orders/get.php', { params: { id } });
      setData(res);
    } catch (err) {
      if (!err.handled) {
        await showError(err.message, 'Could Not Load Order');
        navigate('/orders', { replace: true });
      }
    }
  }, [id, navigate]);

  useEffect(() => {
    load();
  }, [load]);

  if (!data) {
    return (
      <div>
        <SubHeader title="Order" to="/orders" />
        <div className="page-loader">
          <div className="spinner" />
        </div>
      </div>
    );
  }

  const { order, items, payments } = data;
  const status = statusInfo(order.status);

  const run = async (key, path, body, successMessage) => {
    setBusy(key);

    try {
      await apiRequest(path, { method: 'POST', body });
      showToast('success', successMessage);
      await load();
    } catch (err) {
      if (!err.handled) showError(err.message, 'Action Failed');
    } finally {
      setBusy('');
    }
  };

  const handleReject = async () => {
    const reason = await promptReason({
      title: 'Reject this order?',
      text: 'The customer will see that the order was rejected. You can add a reason.',
      confirmText: 'Reject Order',
    });

    if (reason === null) return;
    run('reject', '/admin/orders/reject.php', { id: order.id, reason }, 'Order rejected');
  };

  const handleCancel = async () => {
    const confirmed = await confirmAction({
      title: 'Cancel this order?',
      text: 'The stock you assigned will be returned to your inventory.',
      confirmText: 'Yes, cancel order',
      danger: true,
    });

    if (confirmed) run('cancel', '/admin/orders/cancel.php', { id: order.id }, 'Order cancelled');
  };

  const handleStatus = async (next) => {
    const confirmed = await confirmAction({
      title: next === 'dispatched' ? 'Mark as dispatched?' : 'Mark as delivered?',
      text: 'The customer will see the updated status.',
      confirmText: next === 'dispatched' ? 'Yes, dispatched' : 'Yes, delivered',
    });

    if (confirmed) run(next, '/admin/orders/set-status.php', { id: order.id, status: next }, 'Status updated');
  };

  const handlePaymentConfirm = async (payment) => {
    const confirmed = await confirmAction({
      title: 'Confirm this payment?',
      text: `Confirm that you received ₹${formatNumber(payment.amount)}.`,
      confirmText: 'Yes, received',
    });

    if (confirmed) {
      run(`pay-${payment.id}`, '/admin/payments/confirm.php', { payment_id: payment.id }, 'Payment confirmed');
    }
  };

  const handlePaymentReject = async (payment) => {
    const reason = await promptReason({
      title: 'Payment not received?',
      text: `You did not receive ₹${formatNumber(payment.amount)}. You can add a reason.`,
      confirmText: 'Mark not received',
    });

    if (reason !== null) {
      run(`pay-${payment.id}`, '/admin/payments/reject.php', { payment_id: payment.id, reason }, 'Payment marked as not received');
    }
  };

  const handleDownloadBill = async () => {
    setBusy('bill');

    try {
      await downloadPdf('/admin/invoice-pdf.php', { order_id: order.id }, `Bill-${order.order_no}.pdf`);
    } catch (err) {
      if (!err.handled) showError(err.message, 'Could Not Download Bill');
    } finally {
      setBusy('');
    }
  };

  const customerAccepted = ['accepted', 'dispatched', 'delivered'].includes(order.status);

  const trackingOk = order.tracking_link && /^https?:\/\//i.test(order.tracking_link);
  const address = [order.customer_address, [order.customer_city, order.customer_pincode].filter(Boolean).join(' - ')]
    .filter(Boolean)
    .join(', ');
  const due = order.final_price !== null ? Math.max(Number(order.final_price) - Number(order.paid_amount), 0) : null;
  const canAddPayment = customerAccepted && due !== null && due > 0;

  const shipping = [
    order.awb_number && { label: 'AWB number', value: order.awb_number },
    order.expected_delivery_date && { label: 'Expected delivery', value: formatDate(order.expected_delivery_date) },
    order.due_date && { label: 'Due date', value: formatDate(order.due_date) },
  ].filter(Boolean);

  return (
    <div>
      <SubHeader title="Order Details" to="/orders" />

      <div className="pf-card">
        <div className="order-top">
          <strong>{order.order_no}</strong>
          <span className={`pill ${status.tone}`}>{status.label}</span>
        </div>
        <p className="order-date">Placed on {formatDateTime(order.created_at)}</p>
        {order.status === 'rejected' && order.reject_reason && (
          <p className="reject-reason">Reason: {order.reject_reason}</p>
        )}
      </div>

      {order.final_price !== null && (
        <div className="final-price">
          <div>
            <span>Final price</span>
            <strong>₹{formatNumber(order.final_price)}</strong>
          </div>
          <div className="final-sub">
            <span>Paid ₹{formatNumber(order.paid_amount) || 0}</span>
            <span>Due ₹{formatNumber(due) || 0}</span>
          </div>
        </div>
      )}

      <div className="pf-card">
        <h2 className="pf-title">Customer</h2>
        <p className="cust-name">{order.customer_name}</p>
        <p className="cust-line">{address || '-'}</p>

        <div className="contact-row">
          <a href={`tel:${order.customer_mobile}`} className="contact-btn">
            <Icon name="phone" size={18} /> Call
          </a>
          <a
            href={`https://wa.me/91${order.customer_mobile}`}
            target="_blank"
            rel="noopener noreferrer"
            className="contact-btn green"
          >
            <Icon name="chat" size={18} /> WhatsApp
          </a>
        </div>
      </div>

      <div className="pf-card">
        <h2 className="pf-title">Items</h2>
        {items.map((item) => (
          <div className="item-line" key={item.id}>
            <div>
              <strong>{item.product_name}</strong>
              {order.status === 'pending' && item.available !== null && (
                <span className={Number(item.available) < Number(item.quantity) ? 'low' : ''}>
                  In stock: {formatNumber(item.available)} {item.unit}
                </span>
              )}
              {item.assigned_quantity !== null && (
                <span>
                  Assigned: {formatNumber(item.assigned_quantity)} {item.unit}
                </span>
              )}
            </div>
            <b>
              {formatNumber(item.quantity)} {item.unit}
            </b>
          </div>
        ))}
        {order.customer_note && <p className="order-note">Customer note: {order.customer_note}</p>}
      </div>

      {(shipping.length > 0 || trackingOk) && (
        <div className="pf-card">
          <h2 className="pf-title">Delivery & Payment</h2>
          {shipping.map((row) => (
            <div className="detail-row" key={row.label}>
              <span>{row.label}</span>
              <strong>{row.value}</strong>
            </div>
          ))}
          {trackingOk && (
            <a className="track-link" href={order.tracking_link} target="_blank" rel="noopener noreferrer">
              Open tracking link
            </a>
          )}
        </div>
      )}

      {(payments.length > 0 || customerAccepted) && (
        <div className="pf-card">
          <h2 className="pf-title">Payments</h2>

          {payments.length === 0 && <p className="pf-note">No payments yet.</p>}

          {payments.map((payment) => (
            <div className="payment-item" key={payment.id}>
              <div className="payment-main">
                <div>
                  <strong>₹{formatNumber(payment.amount)}</strong>
                  <span>
                    {payment.type === 'advance' ? 'Advance' : 'Payment'} · {METHOD_LABEL[payment.method] || payment.method} ·{' '}
                    {formatDate(payment.paid_on)}
                  </span>
                  {payment.submitted_by === 'customer' && <span>Sent by customer</span>}
                  {payment.note && <span>{payment.note}</span>}
                </div>
                <span className={`pill ${PAYMENT_TONE[payment.status]}`}>{PAYMENT_LABEL[payment.status]}</span>
              </div>

              {payment.screenshot_url && (
                <a className="shot-link" href={assetUrl(payment.screenshot_url)} target="_blank" rel="noopener noreferrer">
                  <img src={assetUrl(payment.screenshot_url)} alt="Payment screenshot" />
                  <span>View screenshot</span>
                </a>
              )}

              {payment.status === 'pending' && (
                <div className="payment-actions">
                  <button type="button" className="mini-btn green" onClick={() => handlePaymentConfirm(payment)} disabled={busy !== ''}>
                    Confirm
                  </button>
                  <button type="button" className="mini-btn red" onClick={() => handlePaymentReject(payment)} disabled={busy !== ''}>
                    Not received
                  </button>
                </div>
              )}
            </div>
          ))}

          {canAddPayment && (
            <Link to={`/orders/${order.id}/payment`} className="outline-btn">
              Add Payment
            </Link>
          )}
        </div>
      )}

      {customerAccepted && (
        <button type="button" className="outline-btn bill-btn" onClick={handleDownloadBill} disabled={busy !== ''}>
          {busy === 'bill' ? 'Preparing bill...' : 'Download Bill (PDF)'}
        </button>
      )}

      {order.status === 'pending' && (
        <div className="action-stack">
          <Link to={`/orders/${order.id}/accept`} className="primary-btn">
            Accept Order
          </Link>
          <button type="button" className="danger-btn" onClick={handleReject} disabled={busy !== ''}>
            {busy === 'reject' ? 'Rejecting...' : 'Reject Order'}
          </button>
        </div>
      )}

      {order.status === 'awaiting_customer' && (
        <div className="action-stack">
          <div className="info-box">Waiting for the customer to accept this order.</div>
          <button type="button" className="danger-btn" onClick={handleCancel} disabled={busy !== ''}>
            {busy === 'cancel' ? 'Cancelling...' : 'Cancel Order'}
          </button>
        </div>
      )}

      {order.status === 'accepted' && (
        <button type="button" className="primary-btn" onClick={() => handleStatus('dispatched')} disabled={busy !== ''}>
          Mark as Dispatched
        </button>
      )}

      {order.status === 'dispatched' && (
        <button type="button" className="primary-btn" onClick={() => handleStatus('delivered')} disabled={busy !== ''}>
          Mark as Delivered
        </button>
      )}
    </div>
  );
}

export default OrderDetail;
