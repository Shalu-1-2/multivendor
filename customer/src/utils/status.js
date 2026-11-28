// Order ke status: customer ko dikhne wala naam aur rang

export const ORDER_STATUS = {
  pending: { label: 'Waiting for shop', tone: 'orange' },
  rejected: { label: 'Rejected', tone: 'red' },
  awaiting_customer: { label: 'Confirm your order', tone: 'blue' },
  accepted: { label: 'Accepted', tone: 'green' },
  dispatched: { label: 'Dispatched', tone: 'purple' },
  delivered: { label: 'Delivered', tone: 'green' },
  cancelled: { label: 'Cancelled', tone: 'grey' },
};

export const statusInfo = (status) => ORDER_STATUS[status] || { label: status, tone: 'grey' };

// Cart ka count badalne par tab bar ka badge refresh karne ke liye
export const notifyCartChanged = () => window.dispatchEvent(new Event('cart-updated'));
