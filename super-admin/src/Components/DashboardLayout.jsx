
import React, { useEffect, useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import './CSS/DashboardLayout.css';
import { API_URL, assetUrl } from '../services/api';
import { loadProfile, getCachedProfile, clearProfileCache } from '../services/profile';
import './CSS/ProfileAvatar.css';
import { showError } from '../services/alerts';

const DashboardLayout = ({ children }) => {

    const navigate = useNavigate();
    const [loggingOut, setLoggingOut] = useState(false);

    const [profile, setProfile] = useState(getCachedProfile());

    // Header me apna naam aur photo dikhane ke liye
    useEffect(() => {
        let cancelled = false;

        loadProfile()
            .then((p) => {
                if (!cancelled) setProfile(p);
            })
            .catch(() => {
                // naam/photo na aaye to "SA" dikhta rahega
            });

        const refresh = () => setProfile(getCachedProfile());
        window.addEventListener('profile-updated', refresh);

        return () => {
            cancelled = true;
            window.removeEventListener('profile-updated', refresh);
        };
    }, []);

    const initials =
        profile && profile.name
            ? profile.name.split(' ').map((part) => part[0]).slice(0, 2).join('').toUpperCase()
            : 'SA';

    const handleLogout = async () => {
        clearProfileCache();

        try {
            setLoggingOut(true);

            const response = await fetch(
                `${API_URL}/super-admin/logout.php`,
                {
                    method: 'POST',
                    credentials: 'include'
                }
            );

            const data = await response.json();

            if (!response.ok || !data.success) {
                showError(data.message || 'Logout failed. Please try again.', 'Logout Failed');
                return;
            }

            sessionStorage.removeItem('isSuperAdminLoggedIn');
            sessionStorage.removeItem('superAdmin');

            navigate('/login', { replace: true });

        } catch (error) {
            showError('Unable to connect to the server. Please try again.', 'Connection Error');
        } finally {
            setLoggingOut(false);
        }
    };

    return (
        <div className="dashboard-layout">

            <aside className="sidebar">

                <div className="sidebar-logo">
                    <h2>MultiVendor</h2>
                    <p>Super Admin Portal</p>
                </div>

                <nav className="sidebar-nav">

                    <NavLink
                        to="/dashboard"
                        className={({ isActive }) =>
                            isActive ? "nav-link active" : "nav-link"
                        }
                    >
                        <i className="bi bi-grid"></i>
                        <span>Dashboard</span>
                    </NavLink>

                    <NavLink
                        to="/manage-admins"
                        className={({ isActive }) =>
                            isActive ? "nav-link active" : "nav-link"
                        }
                    >
                        <i className="bi bi-people"></i>
                        <span>Manage Admins</span>
                    </NavLink>

                    <NavLink
                        to="/create-admin"
                        className={({ isActive }) =>
                            isActive ? "nav-link active" : "nav-link"
                        }
                    >
                        <i className="bi bi-person-plus"></i>
                        <span>Create Admin</span>
                    </NavLink>

                    <NavLink
                        to="/profile"
                        className={({ isActive }) =>
                            isActive ? "nav-link active" : "nav-link"
                        }
                    >
                        <i className="bi bi-person-circle"></i>
                        <span>My Profile</span>
                    </NavLink>

                    <NavLink
                        to="/change-password"
                        className={({ isActive }) =>
                            isActive ? "nav-link active" : "nav-link"
                        }
                    >
                        <i className="bi bi-key"></i>
                        <span>Change Password</span>
                    </NavLink>

                </nav>

                <div className="sidebar-bottom">

                    <button
                        type="button"
                        className="logout-btn"
                        onClick={handleLogout}
                        disabled={loggingOut}
                    >
                        <i className="bi bi-box-arrow-right"></i>
                        <span>
                            {loggingOut ? 'Logging out...' : 'Logout'}
                        </span>
                    </button>

                </div>

            </aside>

            <div className="main-section">

                <header className="dashboard-header">

                    <div>
                        <h3>Super Admin Portal</h3>
                    </div>

                    <div className="header-profile">
                        <i className="bi bi-bell"></i>

                        <div className="profile-avatar">
                            {profile && profile.profile_image_url ? (
                                <img src={assetUrl(profile.profile_image_url)} alt="" />
                            ) : (
                                initials
                            )}
                        </div>

                        <span>{profile ? profile.name : 'Super Admin'}</span>
                    </div>

                </header>

                <main className="dashboard-content">
                    {children}
                </main>

            </div>

        </div>
    );
};

export default DashboardLayout;
