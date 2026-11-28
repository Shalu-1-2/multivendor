import React, { useCallback, useEffect, useRef, useState } from 'react';
import DashboardLayout from '../Components/DashboardLayout';
import { apiRequest, formatDate } from '../services/api';
import { confirmAction, promptNewPassword, showError, showSuccess, showToast } from '../services/alerts';
import './CSS/CreateAdmin.css';
import './CSS/Pages.css';

const PAGE_SIZE = 10;

function ManageAdmins() {
  const [admins, setAdmins] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, total: 0, total_pages: 1 });
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionId, setActionId] = useState(null);

  const requestCounter = useRef(0);

  // Avoid calling the API on every key press
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search.trim());
      setPage(1);
    }, 400);
    return () => clearTimeout(timer);
  }, [search]);

  const loadAdmins = useCallback(async () => {
    const requestId = ++requestCounter.current;
    setLoading(true);
    setError('');

    try {
      const data = await apiRequest('/super-admin/list-admins.php', {
        params: { search: debouncedSearch, status, page, limit: PAGE_SIZE },
      });

      if (requestId !== requestCounter.current) return; // ignore outdated response
      setAdmins(data.admins);
      setPagination(data.pagination);
    } catch (err) {
      if (requestId === requestCounter.current) setError(err.message);
    } finally {
      if (requestId === requestCounter.current) setLoading(false);
    }
  }, [debouncedSearch, status, page]);

  useEffect(() => {
    loadAdmins();
  }, [loadAdmins]);

  const handleToggleStatus = async (admin) => {
    const isBlocking = admin.status === 'active';
    const newStatus = isBlocking ? 'blocked' : 'active';

    const confirmed = await confirmAction({
      title: isBlocking ? 'Block this admin?' : 'Unblock this admin?',
      text: isBlocking
        ? `${admin.company_name} (${admin.name}) will no longer be able to log in.`
        : `${admin.company_name} (${admin.name}) will be able to log in again.`,
      confirmText: isBlocking ? 'Yes, block' : 'Yes, unblock',
      danger: isBlocking,
    });

    if (!confirmed) return;

    setActionId(admin.id);

    try {
      const data = await apiRequest('/super-admin/update-admin-status.php', {
        method: 'POST',
        body: { id: admin.id, status: newStatus },
      });

      setAdmins((prev) =>
        prev.map((item) => (item.id === admin.id ? { ...item, status: newStatus } : item))
      );
      showToast('success', data.message);
    } catch (err) {
      showError(err.message, 'Could Not Update Status');
    } finally {
      setActionId(null);
    }
  };

  const handleResetPassword = async (admin) => {
    const newPassword = await promptNewPassword(`${admin.company_name} (${admin.name})`);
    if (!newPassword) return;

    setActionId(admin.id);

    try {
      await apiRequest('/super-admin/reset-admin-password.php', {
        method: 'POST',
        body: { id: admin.id, password: newPassword },
      });

      showSuccess(
        'Password Reset',
        `The password for ${admin.name} has been updated. Share the new password with the admin. They will need to log in again.`
      );
    } catch (err) {
      showError(err.message, 'Could Not Reset Password');
    } finally {
      setActionId(null);
    }
  };

  return (
    <DashboardLayout>
      <div className="create-admin-page">
        <div className="page-heading">
          <h2>Manage Admins</h2>
          <p>Search, block or unblock admin accounts.</p>
        </div>

        {error && <div className="alert alert-error">{error}</div>}

        <div className="table-card">
          <div className="toolbar">
            <input
              type="search"
              className="toolbar-input"
              placeholder="Search by name, email, mobile or company"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />

            <select
              className="toolbar-select"
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(1);
              }}
            >
              <option value="all">All Status</option>
              <option value="active">Active</option>
              <option value="blocked">Blocked</option>
            </select>
          </div>

          {loading ? (
            <p className="empty-text">Loading...</p>
          ) : admins.length === 0 ? (
            <p className="empty-text">No admins found.</p>
          ) : (
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Admin</th>
                    <th>Company</th>
                    <th>Contact</th>
                    <th>City</th>
                    <th>Status</th>
                    <th>Created</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {admins.map((admin) => (
                    <tr key={admin.id}>
                      <td>
                        <strong>{admin.name}</strong>
                        <div className="sub-text">{admin.email}</div>
                      </td>
                      <td>{admin.company_name}</td>
                      <td>{admin.mobile}</td>
                      <td>
                        {admin.city || '-'}
                        {admin.pincode ? ` - ${admin.pincode}` : ''}
                      </td>
                      <td>
                        <span className={`status-badge ${admin.status}`}>{admin.status}</span>
                      </td>
                      <td>{formatDate(admin.created_at)}</td>
                      <td>
                        <div className="action-cell">
                          <button
                          type="button"
                          className={admin.status === 'active' ? 'btn-block' : 'btn-unblock'}
                          disabled={actionId === admin.id}
                          onClick={() => handleToggleStatus(admin)}
                        >
                          {actionId === admin.id
                            ? 'Please wait...'
                            : admin.status === 'active'
                              ? 'Block'
                              : 'Unblock'}
                        </button>
                          <button
                            type="button"
                            className="btn-reset"
                            disabled={actionId === admin.id}
                            onClick={() => handleResetPassword(admin)}
                          >
                            Reset Password
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="pagination">
            <span>
              Total: {pagination.total} | Page {pagination.page} of {pagination.total_pages}
            </span>
            <div className="pagination-buttons">
              <button type="button" disabled={page <= 1 || loading} onClick={() => setPage((p) => p - 1)}>
                Previous
              </button>
              <button
                type="button"
                disabled={page >= pagination.total_pages || loading}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
              </button>
            </div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}

export default ManageAdmins;
