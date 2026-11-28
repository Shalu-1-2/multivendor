
import React, { useEffect, useState } from 'react';
import {
    BrowserRouter as Router,
    Routes,
    Route,
    Navigate
} from 'react-router-dom';

import DashboardLayout from './Components/DashboardLayout';
import CreateAdmin from './Pages/CreateAdmin';
import ManageAdmins from './Pages/ManageAdmins';
import Dashboard from './Pages/Dashboard';
import Login from './Pages/Login';
import ChangePassword from './Pages/ChangePassword';
import Profile from './Pages/Profile';
import { API_URL } from './services/api';


const ProtectedRoute = ({ children }) => {

    const [authenticated, setAuthenticated] = useState(null);

    useEffect(() => {

        const checkSession = async () => {

            try {
                const response = await fetch(
                    `${API_URL}/super-admin/check-session.php`,
                    {
                        method: 'GET',
                        credentials: 'include'
                    }
                );

                const data = await response.json();

                if (response.ok && data.success) {
                    setAuthenticated(true);
                } else {
                    sessionStorage.removeItem('isSuperAdminLoggedIn');
                    sessionStorage.removeItem('superAdmin');
                    setAuthenticated(false);
                }

            } catch (error) {
                setAuthenticated(false);
            }
        };

        checkSession();

    }, []);

    if (authenticated === null) {
        return <div>Checking authentication...</div>;
    }

    if (!authenticated) {
        return <Navigate to="/login" replace />;
    }

    return children;
};


const App = () => {

    return (
        <Router>

            <Routes>

                <Route
                    path="/login"
                    element={<Login />}
                />

                <Route
                    path="/dashboard"
                    element={
                        <ProtectedRoute>
                            <Dashboard />
                        </ProtectedRoute>
                    }
                />

                <Route
                    path="/create-admin"
                    element={
                        <ProtectedRoute>
                            <CreateAdmin />
                        </ProtectedRoute>
                    }
                />

                <Route
                    path="/manage-admins"
                    element={
                        <ProtectedRoute>
                            <ManageAdmins />
                        </ProtectedRoute>
                    }
                />

                <Route
                    path="/profile"
                    element={
                        <ProtectedRoute>
                            <Profile />
                        </ProtectedRoute>
                    }
                />

                <Route
                    path="/change-password"
                    element={
                        <ProtectedRoute>
                            <ChangePassword />
                        </ProtectedRoute>
                    }
                />

                <Route
                    path="*"
                    element={<Navigate to="/login" replace />}
                />

            </Routes>

        </Router>
    );
};

export default App;
