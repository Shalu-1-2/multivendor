import React, { useEffect, useState } from 'react';
import DashboardLayout from '../Components/DashboardLayout';
import { apiRequest, formatDate } from '../services/api';
import './CSS/CreateAdmin.css';
import './CSS/Pages.css';

const CARDS = [
  { key: 'total_admins', label: 'Total Admins', icon: 'bi-people', tone: 'purple' },
  { key: 'active_admins', label: 'Active Admins', icon: 'bi-check-circle', tone: 'green' },
  { key: 'blocked_admins', label: 'Blocked Admins', icon: 'bi-slash-circle', tone: 'red' },
  { key: 'customers', label: 'Customers', icon: 'bi-person-heart', tone: 'blue' },
  { key: 'products', label: 'Products', icon: 'bi-box-seam', tone: 'orange' },
  { key: 'orders', label: 'Orders', icon: 'bi-bag-check', tone: 'teal' },
];

function Dashboard() {
  const [stats, setStats] = useState(null);
  const [recent, setRecent] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      try {
        const data = await apiRequest('/super-admin/dashboard-stats.php');
        if (cancelled) return;
        setStats(data.stats);
        setRecent(data.recent_admins);
      } catch (err) {
        if (!cancelled) setError(err.message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    load();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <DashboardLayout>
      <div className="create-admin-page">
        <div className="page-heading">
          <h2>Dashboard</h2>
          <p>Overview of all admins and activity on the platform.</p>
        </div>

        {error && <div className="alert alert-error">{error}</div>}
        {loading && <p className="muted-text">Loading...</p>}

        {stats && (
          <>
            <div className="stats-grid">
              {CARDS.map((card) => (
                <div className="stat-card" key={card.key}>
                  <div className={`stat-icon tone-${card.tone}`}>
                    <i className={`bi ${card.icon}`}></i>
                  </div>
                  <div>
                    <p className="stat-label">{card.label}</p>
                    <h3 className="stat-value">{stats[card.key]}</h3>
                  </div>
                </div>
              ))}
            </div>

            <div className="table-card">
              <div className="table-card-head">
                <h3>Recently Added Admins</h3>
              </div>

              {recent.length === 0 ? (
                <p className="empty-text">No admins created yet.</p>
              ) : (
                <div className="table-scroll">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Name</th>
                        <th>Company</th>
                        <th>Status</th>
                        <th>Created</th>
                      </tr>
                    </thead>
                    <tbody>
                      {recent.map((admin) => (
                        <tr key={admin.id}>
                          <td>{admin.name}</td>
                          <td>{admin.company_name}</td>
                          <td>
                            <span className={`status-badge ${admin.status}`}>
                              {admin.status}
                            </span>
                          </td>
                          <td>{formatDate(admin.created_at)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </DashboardLayout>
  );
}

export default Dashboard;
