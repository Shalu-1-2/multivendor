
import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import './CSS/Login.css';
import { API_URL } from '../services/api';

const Login = () => {

    const navigate = useNavigate();

    const [showPassword, setShowPassword] = useState(false);
    const [loading, setLoading] = useState(false);

    const [formData, setFormData] = useState({
        email: '',
        password: ''
    });

    const [error, setError] = useState('');

    const handleChange = (e) => {
        setFormData({
            ...formData,
            [e.target.name]: e.target.value
        });

        setError('');
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        if (!formData.email || !formData.password) {
            setError('Please enter email and password');
            return;
        }

        try {
            setLoading(true);
            setError('');

            const response = await fetch(
                `${API_URL}/super-admin/login.php`,
                {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json'
                    },
                    credentials: 'include',
                    body: JSON.stringify(formData)
                }
            );

            const data = await response.json();

            if (!response.ok || !data.success) {
                setError(data.message || 'Invalid email or password');
                return;
            }

            sessionStorage.setItem('isSuperAdminLoggedIn', 'true');
            sessionStorage.setItem(
                'superAdmin',
                JSON.stringify(data.user)
            );

            navigate('/dashboard');

        } catch (err) {
            setError('Unable to connect to server. Please try again.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="login-page">

            <div className="login-left">

                <div className="login-brand">
                    <div className="brand-icon">M</div>
                    <h2>MultiVendor</h2>
                </div>

                <div className="login-left-content">

                    <span className="welcome-tag">
                        SUPER ADMIN PORTAL
                    </span>

                    <h1>
                        Manage Your
                        <span> Entire Platform</span>
                        <br />
                        From One Place.
                    </h1>

                    <p>
                        Take complete control of your multi-vendor
                        platform. Manage administrators, monitor
                        activities and grow your business.
                    </p>

                    <div className="login-features">

                        <div>
                            <i className="bi bi-shield-check"></i>
                            Secure Administration
                        </div>

                        <div>
                            <i className="bi bi-people"></i>
                            Multiple Admin Management
                        </div>

                        <div>
                            <i className="bi bi-graph-up-arrow"></i>
                            Platform Overview
                        </div>

                    </div>

                </div>

                <div className="login-footer">
                    © 2026 MultiVendor. All rights reserved.
                </div>

            </div>

            <div className="login-right">

                <div className="login-form-container">

                    <div className="login-heading">
                        <div className="mobile-brand-icon">M</div>

                        <span>WELCOME BACK</span>

                        <h2>Sign In</h2>

                        <p>
                            Please enter your credentials to access
                            your Super Admin account.
                        </p>
                    </div>

                    <form onSubmit={handleSubmit}>

                        <div className="form-group">
                            <label>Email Address</label>

                            <div className="input-box">
                                <i className="bi bi-envelope"></i>

                                <input
                                    type="email"
                                    name="email"
                                    placeholder="Enter your email"
                                    value={formData.email}
                                    onChange={handleChange}
                                    required
                                />
                            </div>
                        </div>

                        <div className="form-group">
                            <label>Password</label>

                            <div className="input-box">
                                <i className="bi bi-lock"></i>

                                <input
                                    type={showPassword ? 'text' : 'password'}
                                    name="password"
                                    placeholder="Enter your password"
                                    value={formData.password}
                                    onChange={handleChange}
                                    required
                                />

                                <i
                                    className={`bi ${showPassword ? 'bi-eye-slash' : 'bi-eye'} password-toggle`}
                                    onClick={() => setShowPassword(!showPassword)}
                                ></i>
                            </div>
                        </div>

                        {error && (
                            <div className="login-error">
                                <i className="bi bi-exclamation-circle"></i>
                                {error}
                            </div>
                        )}

                        <button
                            type="submit"
                            className="login-submit"
                            disabled={loading}
                        >
                            {loading ? 'Signing In...' : 'Sign In'}
                            <i className="bi bi-arrow-right"></i>
                        </button>

                    </form>

                    <div className="login-security">
                        <i className="bi bi-shield-lock"></i>
                        Your account is protected with secure access.
                    </div>

                </div>

            </div>

        </div>
    );
};

export default Login;
