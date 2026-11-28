import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import SubHeader from '../Components/SubHeader';
import { apiRequest } from '../services/api';
import { showError, showToast } from '../services/alerts';
import { cleanNumberInput, formatNumber } from '../utils/format';
import './Products.css';

const EMPTY = {
  quantity: '',
  buy_price: '',
  supplier_name: '',
  supplier_company: '',
  supplier_phone: '',
  note: '',
};

function Field({ label, error, children }) {
  return (
    <div className="pf-field">
      <label>{label}</label>
      {children}
      {error && <span className="pf-error">{error}</span>}
    </div>
  );
}

function AddStock() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [product, setProduct] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      try {
        const data = await apiRequest('/admin/products/get.php', { params: { id } });
        if (!cancelled) setProduct(data.product);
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

  const setText = (name) => (e) => {
    setForm((prev) => ({ ...prev, [name]: e.target.value }));
    setErrors((prev) => ({ ...prev, [name]: '' }));
  };

  const setNumber = (name) => (e) => {
    setForm((prev) => ({ ...prev, [name]: cleanNumberInput(e.target.value) }));
    setErrors((prev) => ({ ...prev, [name]: '' }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (saving) return;

    if (form.quantity === '' || Number(form.quantity) <= 0) {
      setErrors({ quantity: 'Enter a quantity greater than 0' });
      return;
    }

    setSaving(true);
    setErrors({});

    try {
      await apiRequest('/admin/products/add-stock.php', {
        method: 'POST',
        body: { product_id: Number(id), ...form },
      });

      showToast('success', 'Stock added');
      navigate(`/products/${id}`, { replace: true });
    } catch (err) {
      if (err.handled) return;
      setErrors(err.errors || {});
      showError(err.message, 'Could Not Add Stock');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <SubHeader title="Add Stock" to={`/products/${id}`} />

      {!product ? (
        <div className="page-loader">
          <div className="spinner" />
        </div>
      ) : (
        <form onSubmit={handleSubmit} noValidate>
          <div className="stock-summary">
            <strong>{product.name}</strong>
            <span>
              Current stock: {formatNumber(product.stock_quantity)} {product.unit}
            </span>
          </div>

          <div className="pf-card">
            <Field label={`Quantity to add (${product.unit}) *`} error={errors.quantity}>
              <input
                className={errors.quantity ? 'has-error' : ''}
                type="text"
                inputMode="decimal"
                placeholder="How many are you adding?"
                value={form.quantity}
                onChange={setNumber('quantity')}
              />
            </Field>

            <Field label="Buy price (₹, optional)" error={errors.buy_price}>
              <input type="text" inputMode="decimal" placeholder="Price you paid" value={form.buy_price} onChange={setNumber('buy_price')} />
            </Field>
          </div>

          <div className="pf-card">
            <h2 className="pf-title">Bought From (optional)</h2>

            <Field label="Person" error={errors.supplier_name}>
              <input type="text" placeholder="Name" maxLength={100} value={form.supplier_name} onChange={setText('supplier_name')} />
            </Field>

            <Field label="Company" error={errors.supplier_company}>
              <input type="text" placeholder="Company name" maxLength={150} value={form.supplier_company} onChange={setText('supplier_company')} />
            </Field>

            <Field label="Phone number" error={errors.supplier_phone}>
              <input type="tel" inputMode="tel" placeholder="Phone number" maxLength={15} value={form.supplier_phone} onChange={setText('supplier_phone')} />
            </Field>

            <Field label="Note" error={errors.note}>
              <input type="text" placeholder="Anything to remember" maxLength={255} value={form.note} onChange={setText('note')} />
            </Field>
          </div>

          <button type="submit" className="primary-btn" disabled={saving}>
            {saving ? 'Saving...' : 'Add Stock'}
          </button>
        </form>
      )}
    </div>
  );
}

export default AddStock;
