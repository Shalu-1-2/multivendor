import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import DashboardLayout from '../Components/DashboardLayout';
import { apiRequest } from '../services/api';
import { showError, showSuccessChoice } from '../services/alerts';
import './CSS/CreateAdmin.css';
import './CSS/Pages.css';

const EMPTY_FORM = {
  name: '',
  email: '',
  mobile: '',
  password: '',
  company_name: '',
  address: '',
  city: '',
  pincode: '',
};

function CreateAdmin() {
  const navigate = useNavigate();

  const [formData, setFormData] = useState(EMPTY_FORM);
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    setFieldErrors((prev) => ({ ...prev, [name]: '' }));
  };

  const handleReset = () => {
    setFormData(EMPTY_FORM);
    setFieldErrors({});
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;

    setSubmitting(true);
    setFieldErrors({});

    try {
      const data = await apiRequest('/super-admin/create-admin.php', {
        method: 'POST',
        body: formData,
      });

      setFormData(EMPTY_FORM);

      const viewAdmins = await showSuccessChoice({
        title: 'Admin Created',
        text: `The admin account for ${data.admin.company_name} has been created successfully.`,
        confirmText: 'View All Admins',
        cancelText: 'Create Another',
      });

      if (viewAdmins) {
        navigate('/manage-admins');
      }
    } catch (err) {
      setFieldErrors(err.errors || {});
      showError(err.message, 'Could Not Create Admin');
    } finally {
      setSubmitting(false);
    }
  };

  const field = (name, label, props = {}) => (
    <div className={`form-group ${props.full ? 'form-group-full' : ''}`}>
      <label htmlFor={name}>{label}</label>
      {props.textarea ? (
        <textarea
          id={name}
          name={name}
          rows="3"
          placeholder={props.placeholder}
          value={formData[name]}
          onChange={handleChange}
        />
      ) : (
        <input
          id={name}
          name={name}
          type={props.type || 'text'}
          placeholder={props.placeholder}
          value={formData[name]}
          onChange={handleChange}
          minLength={props.minLength}
          maxLength={props.maxLength}
          inputMode={props.inputMode}
          required={props.required}
          className={fieldErrors[name] ? 'input-error' : ''}
        />
      )}
      {fieldErrors[name] && <span className="field-error">{fieldErrors[name]}</span>}
    </div>
  );

  return (
    <DashboardLayout>
      <div className="create-admin-page">
        <div className="page-heading">
          <div>
            <h2>Create New Admin</h2>
            <p>Create and manage admin accounts for your platform.</p>
          </div>
        </div>

        <div className="admin-form-card">
          <div className="form-card-heading">
            <h3>Admin Information</h3>
            <p>Enter the details to create a new admin account.</p>
          </div>

          <form onSubmit={handleSubmit}>
            <div className="admin-form-grid">
              {field('name', 'Full Name *', { placeholder: 'Enter full name', required: true, maxLength: 100 })}
              {field('email', 'Email Address *', { type: 'email', placeholder: 'Enter email address', required: true })}
              {field('mobile', 'Mobile Number *', { type: 'tel', placeholder: 'Enter 10 digit mobile number', required: true, inputMode: 'numeric', maxLength: 14 })}
              {field('password', 'Password *', { type: 'password', placeholder: 'Minimum 8 characters', required: true, minLength: 8, maxLength: 72 })}
              {field('company_name', 'Company / Business Name *', { placeholder: 'Enter business name', required: true, maxLength: 150 })}
              {field('city', 'City', { placeholder: 'e.g. Lucknow', maxLength: 80 })}
              {field('pincode', 'Pincode', { placeholder: 'Enter 6 digit pincode', inputMode: 'numeric', maxLength: 6 })}
              {field('address', 'Business Address', { textarea: true, full: true, placeholder: 'Enter business address' })}
            </div>

            <div className="form-actions">
              <button type="button" className="reset-btn" onClick={handleReset}>
                Reset
              </button>
              <button type="submit" className="create-btn" disabled={submitting}>
                {submitting ? 'Creating...' : 'Create Admin'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </DashboardLayout>
  );
}

export default CreateAdmin;
