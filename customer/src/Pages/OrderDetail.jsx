import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import Icon from '../Components/Icon';
import SubHeader from '../Components/SubHeader';
import { apiRequest, assetUrl, downloadPdf } from '../services/api';
import { confirmAction, showError, showToast } from '../services/alerts';
import { formatDate, formatDateTime, formatNumber } from '../utils/format';
import { statusInfo } from '../utils/status';
import './Customer.css';
import './Payments.css';

const METHOD_LABEL = {
  upi: 'UPI',
  bank_transfer: 'Bank transfer',
  cash: 'Cash',
  cheque: 'Cheque',
  other: 'Other',
};

const PAYMENT_LABEL = { pending: 'Awaiting confirmation', confirmed: 'Confirmed', rejected: 'Not received' };
const PAYMENT_TONE = { pending: 'orange', confirmed: 'green', rejected: 'red' };

const STATUS_MESSAGES = {
  pending: 'Your order has been sent. Waiting for the shop to accept it.',
  rejected: 'The shop could not accept this order.',
  awaiting_customer: 'The shop has confirmed your order. Review the final price below and accept to continue.',
  accepted: 'You have accepted this order.',
  dispatched: 'Your order is on its way.',
  delivered: 'Your order has been delivered.',
  cancelled: 'This order was cancelled.',
};

function OrderDetail() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [data, setData] = useState(null);
  const [cancelling, setCancelling] = useState(false);
  const [declining, setDeclining] = useState(false);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      try {
        const res = await apiRequest('/customer/order.php', { params: { id } });
        if (!cancelled) setData(res);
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

  const { order, items, payments, totals, invoice } = data;
  const status = statusInfo(order.status);

  const handleCancel = async () => {
    const confirmed = await confirmAction({
      title: 'Cancel this order?',
      text: 'The shop has not accepted it yet, so you can cancel it now.',
      confirmText: 'Yes, cancel order',
      danger: true,
    });

    if (!confirmed) return;

    setCancelling(true);

    try {
      await apiRequest('/customer/order-cancel.php', { method: 'POST', body: { id: order.id } });
      setData((prev) => ({ ...prev, order: { ...prev.order, status: 'cancelled' } }));
      showToast('success', 'Order cancelled');
    } catch (err) {
      if (!err.handled) showError(err.message, 'Could Not Cancel Order');
    } finally {
      setCancelling(false);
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

  const handleDownloadBill = async () => {
    setDownloading(true);

    try {
      await downloadPdf('/customer/invoice-pdf.php', { order_id: order.id }, `Bill-${invoice.invoice_no}.pdf`);
    } catch (err) {
      if (!err.handled) showError(err.message, 'Could Not Download Bill');
    } finally {
      setDownloading(false);
    }
  };

  const paidConfirmed = Number(totals.paid_confirmed);
  const paidPending = Number(totals.paid_pending);
  const dueAmount = order.final_price !== null ? Math.max(Number(order.final_price) - paidConfirmed - paidPending, 0) : null;
  const showPayments = payments.length > 0 && order.final_price !== null;

  const details = [
    order.awb_number && { label: 'AWB number', value: order.awb_number },
    order.expected_delivery_date && { label: 'Expected delivery', value: formatDate(order.expected_delivery_date) },
    order.due_date && { label: 'Due date', value: formatDate(order.due_date) },
  ].filter(Boolean);

  const trackingOk = order.tracking_link && /^https?:\/\//i.test(order.tracking_link);

  return (
    <div>
      <SubHeader title="Order Details" to="/orders" />

      <div className="card plain">
        <div className="order-top">
          <strong>{order.order_no}</strong>
          <span className={`pill ${status.tone}`}>{status.label}</span>
        </div>
        <p className="order-msg">{STATUS_MESSAGES[order.status]}</p>
        {order.status === 'rejected' && order.reject_reason && (
          <p className="reject-reason">Reason: {order.reject_reason}</p>
        )}
        <p className="order-date">Placed on {formatDateTime(order.created_at)}</p>
      </div>

      {order.final_price !== null && (
        <div className="final-price">
          <span>Final price</span>
          <strong>₹{formatNumber(order.final_price)}</strong>
        </div>
      )}

      {showPayments && (
        <div className="card plain">
          <h3 className="block-title">Payments</h3>

          <div className="sum-row">
            <span>Paid</span>
            <b>₹{formatNumber(paidConfirmed) || 0}</b>
          </div>
          {paidPending > 0 && (
            <div className="sum-row">
              <span>Awaiting confirmation</span>
              <b>₹{formatNumber(paidPending)}</b>
            </div>
          )}
          <div className="sum-row due">
            <span>Due{order.due_date ? ` by ${formatDate(order.due_date)}` : ''}</span>
            <b>₹{formatNumber(dueAmount) || 0}</b>
          </div>

          {payments.map((payment) => (
            <div className="pay-item" key={payment.id}>
              <div>
                <strong>₹{formatNumber(payment.amount)}</strong>
                <span>
                  {payment.type === 'advance' ? 'Advance' : 'Payment'} · {METHOD_LABEL[payment.method] || payment.method} ·{' '}
                  {formatDate(payment.paid_on)}
                </span>
                {payment.note && <span>{payment.note}</span>}
                {payment.screenshot_url && (
                  <a href={assetUrl(payment.screenshot_url)} target="_blank" rel="noopener noreferrer">
                    View screenshot
                  </a>
                )}
              </div>
              <span className={`pill ${PAYMENT_TONE[payment.status]}`}>{PAYMENT_LABEL[payment.status]}</span>
            </div>
          ))}
        </div>
      )}

      <div className="card plain">
        <h3 className="block-title">Items</h3>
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
        {order.customer_note && <p className="order-note">Your note: {order.customer_note}</p>}
      </div>

      <div className="card plain">
        <h3 className="block-title">Shop</h3>
        <div className="info-line">
          <Icon name="store" size={20} />
          <div>
            <p>{order.company_name}</p>
            {order.shop_city && <span>{order.shop_city}</span>}
          </div>
        </div>
      </div>

      {(details.length > 0 || trackingOk) && (
        <div className="card plain">
          <h3 className="block-title">Delivery</h3>
          {details.map((row) => (
            <div className="item-row" key={row.label}>
              <span>{row.label}</span>
              <b>{row.value}</b>
            </div>
          ))}
          {trackingOk && (
            <a className="track-link" href={order.tracking_link} target="_blank" rel="noopener noreferrer">
              Track your order
            </a>
          )}
        </div>
      )}

      {invoice && (
        <button type="button" className="outline-btn bill-btn" onClick={handleDownloadBill} disabled={downloading}>
          {downloading ? 'Preparing bill...' : `Download Bill (PDF) · ${invoice.invoice_no}`}
        </button>
      )}

      {order.status === 'awaiting_customer' && (
        <div className="action-stack">
          <Link to={`/orders/${order.id}/accept`} className="primary-btn">
            Review & Accept
          </Link>
          <button type="button" className="danger-btn" onClick={handleDecline} disabled={declining}>
            {declining ? 'Declining...' : 'Decline Order'}
          </button>
        </div>
      )}

      {order.status === 'pending' && (
        <button type="button" className="danger-btn" onClick={handleCancel} disabled={cancelling}>
          {cancelling ? 'Cancelling...' : 'Cancel Order'}
        </button>
      )}
    </div>
  );
}

export default OrderDetail;
