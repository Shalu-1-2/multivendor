import React, { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import Icon from '../Components/Icon';
import SubHeader from '../Components/SubHeader';
import { apiRequest, assetUrl } from '../services/api';
import { showError, showToast } from '../services/alerts';
import { cleanNumberInput } from '../utils/format';
import './Products.css';

const UNITS = ['box', 'packet', 'piece', 'case', 'carton', 'dozen'];

const EMPTY = {
  name: '',
  brand: '',
  description: '',
  unit: 'box',
  quantity: '',
  low_stock_alert: '',
  price_min: '',
  price_max: '',
  min_sell_price: '',
  buy_price: '',
  supplier_name: '',
  supplier_company: '',
  supplier_phone: '',
};

// Edit me quantity aur kharidari ki details nahi badalti (stock "Add Stock" se badhta hai)
const EDIT_KEYS = ['name', 'brand', 'description', 'unit', 'low_stock_alert', 'price_min', 'price_max', 'min_sell_price'];

const toInput = (value) => (value === null || value === undefined ? '' : String(Number(value)));

function Field({ label, error, hint, children }) {
  return (
    <div className="pf-field">
      <label>{label}</label>
      {children}
      {error ? <span className="pf-error">{error}</span> : hint && <span className="pf-hint">{hint}</span>}
    </div>
  );
}

function ProductForm({ mode }) {
  const navigate = useNavigate();
  const { id } = useParams();
  const isEdit = mode === 'edit';

  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);

  const fileRef = useRef(null);
  const objectUrl = useRef(null);
  const [imageFile, setImageFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [removeImage, setRemoveImage] = useState(false);

  // Edit: purana data lao
  useEffect(() => {
    if (!isEdit) return undefined;
    let cancelled = false;

    const load = async () => {
      try {
        const data = await apiRequest('/admin/products/get.php', { params: { id } });
        if (cancelled) return;

        const p = data.product;
        setForm({
          ...EMPTY,
          name: p.name,
          brand: p.brand || '',
          description: p.description || '',
          unit: p.unit,
          low_stock_alert: toInput(p.low_stock_alert),
          price_min: toInput(p.price_min),
          price_max: toInput(p.price_max),
          min_sell_price: toInput(p.min_sell_price),
        });
        setPreview(assetUrl(p.image_url));
      } catch (err) {
        if (!cancelled && !err.handled) {
          await showError(err.message, 'Could Not Load Product');
          navigate('/products', { replace: true });
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    load();
    return () => {
      cancelled = true;
    };
  }, [isEdit, id, navigate]);

  // Page chhodte waqt photo ka temporary link saaf
  useEffect(
    () => () => {
      if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
    },
    []
  );

  const setText = (name) => (e) => {
    setForm((prev) => ({ ...prev, [name]: e.target.value }));
    setErrors((prev) => ({ ...prev, [name]: '' }));
  };

  const setNumber = (name) => (e) => {
    setForm((prev) => ({ ...prev, [name]: cleanNumberInput(e.target.value) }));
    setErrors((prev) => ({ ...prev, [name]: '' }));
  };

  const handlePick = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) {
      showError('Please choose a JPG, PNG or WEBP image.', 'Invalid Image');
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      showError('Image must be smaller than 2 MB.', 'Image Too Large');
      return;
    }

    if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
    objectUrl.current = URL.createObjectURL(file);

    setImageFile(file);
    setPreview(objectUrl.current);
    setRemoveImage(false);
  };

  const handleRemoveImage = () => {
    if (objectUrl.current) {
      URL.revokeObjectURL(objectUrl.current);
      objectUrl.current = null;
    }
    setImageFile(null);
    setPreview(null);
    setRemoveImage(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (saving) return;

    const quick = {};
    if (!form.name.trim()) quick.name = 'This field is required';
    if (!isEdit && form.quantity === '') quick.quantity = 'This field is required';

    if (Object.keys(quick).length > 0) {
      setErrors(quick);
      return;
    }

    setSaving(true);
    setErrors({});

    try {
      const body = new FormData();
      (isEdit ? EDIT_KEYS : Object.keys(EMPTY)).forEach((key) => body.append(key, form[key]));
      if (isEdit) body.append('id', id);
      if (imageFile) body.append('image', imageFile);
      if (removeImage) body.append('remove_image', '1');

      await apiRequest(isEdit ? '/admin/products/update.php' : '/admin/products/create.php', {
        method: 'POST',
        body,
      });

      showToast('success', isEdit ? 'Product updated' : 'Product added');
      navigate(isEdit ? `/products/${id}` : '/products', { replace: true });
    } catch (err) {
      if (err.handled) return;
      setErrors(err.errors || {});
      showError(err.message, isEdit ? 'Could Not Update Product' : 'Could Not Add Product');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="page-loader">
        <div className="spinner" />
      </div>
    );
  }

  return (
    <div>
      <SubHeader
        title={isEdit ? 'Edit Product' : 'Add Product'}
        to={isEdit ? `/products/${id}` : '/products'}
      />

      <form onSubmit={handleSubmit} noValidate>
        {/* Photo */}
        <div className="pf-card">
          <div className="photo-picker">
            <button type="button" className="photo-box" onClick={() => fileRef.current?.click()}>
              {preview ? (
                <img src={preview} alt="Product" />
              ) : (
                <>
                  <Icon name="camera" size={28} />
                  <span>Add Photo</span>
                </>
              )}
            </button>

            {preview && (
              <button type="button" className="photo-remove" onClick={handleRemoveImage}>
                <Icon name="close" size={16} /> Remove photo
              </button>
            )}

            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              hidden
              onChange={handlePick}
            />
            {errors.image && <span className="pf-error">{errors.image}</span>}
          </div>
        </div>

        {/* Basic */}
        <div className="pf-card">
          <h2 className="pf-title">Product Details</h2>

          <Field label="Title *" error={errors.name}>
            <input
              className={errors.name ? 'has-error' : ''}
              type="text"
              placeholder="e.g. 5 Star Sparklers"
              maxLength={150}
              value={form.name}
              onChange={setText('name')}
            />
          </Field>

          <Field label="Brand (optional)" error={errors.brand}>
            <input type="text" placeholder="Enter brand" maxLength={100} value={form.brand} onChange={setText('brand')} />
          </Field>

          <Field label="Description (optional)" error={errors.description}>
            <textarea rows="3" placeholder="Write a short description" value={form.description} onChange={setText('description')} />
          </Field>

          <Field label="Unit" error={errors.unit}>
            <select value={form.unit} onChange={setText('unit')}>
              {UNITS.map((u) => (
                <option key={u} value={u}>
                  {u.charAt(0).toUpperCase() + u.slice(1)}
                </option>
              ))}
            </select>
          </Field>
        </div>

        {/* Stock */}
        <div className="pf-card">
          <h2 className="pf-title">Stock</h2>

          {!isEdit && (
            <Field label="Quantity *" error={errors.quantity}>
              <input
                className={errors.quantity ? 'has-error' : ''}
                type="text"
                inputMode="decimal"
                placeholder="How much stock do you have?"
                value={form.quantity}
                onChange={setNumber('quantity')}
              />
            </Field>
          )}

          <Field
            label="Low stock alert (optional)"
            error={errors.low_stock_alert}
            hint="You will see a warning when stock falls to this number or below."
          >
            <input
              type="text"
              inputMode="decimal"
              placeholder="e.g. 10"
              value={form.low_stock_alert}
              onChange={setNumber('low_stock_alert')}
            />
          </Field>

          {isEdit && <p className="pf-note">To change the quantity, use &quot;Add Stock&quot; on the product page.</p>}
        </div>

        {/* Price */}
        <div className="pf-card">
          <h2 className="pf-title">Pricing</h2>

          <div className="pf-row">
            <Field label="Price from (₹)" error={errors.price_min}>
              <input type="text" inputMode="decimal" placeholder="Min" value={form.price_min} onChange={setNumber('price_min')} />
            </Field>
            <Field label="Price to (₹)" error={errors.price_max}>
              <input type="text" inputMode="decimal" placeholder="Max" value={form.price_max} onChange={setNumber('price_max')} />
            </Field>
          </div>

          <Field
            label="Minimum selling price (optional)"
            error={errors.min_sell_price}
            hint="Only you can see this. Customers never see it."
          >
            <input type="text" inputMode="decimal" placeholder="₹" value={form.min_sell_price} onChange={setNumber('min_sell_price')} />
          </Field>
        </div>

        {/* Purchase details: sirf naye product par */}
        {!isEdit && (
          <div className="pf-card">
            <h2 className="pf-title">Purchase Details (optional)</h2>
            <p className="pf-note">Where did you buy this stock from? Only you can see this.</p>

            <Field label="Buy price (₹)" error={errors.buy_price}>
              <input type="text" inputMode="decimal" placeholder="Price you paid" value={form.buy_price} onChange={setNumber('buy_price')} />
            </Field>

            <Field label="Bought from (person)" error={errors.supplier_name}>
              <input type="text" placeholder="Name" maxLength={100} value={form.supplier_name} onChange={setText('supplier_name')} />
            </Field>

            <Field label="Company" error={errors.supplier_company}>
              <input type="text" placeholder="Company name" maxLength={150} value={form.supplier_company} onChange={setText('supplier_company')} />
            </Field>

            <Field label="Phone number" error={errors.supplier_phone}>
              <input type="tel" inputMode="tel" placeholder="Phone number" maxLength={15} value={form.supplier_phone} onChange={setText('supplier_phone')} />
            </Field>
          </div>
        )}

        <button type="submit" className="primary-btn" disabled={saving}>
          {saving ? 'Saving...' : isEdit ? 'Save Changes' : 'Add Product'}
        </button>
      </form>
    </div>
  );
}

export default ProductForm;
