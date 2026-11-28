import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import Splash from './Pages/Splash';
import Login from './Pages/Login';
import Dashboard from './Pages/Dashboard';
import Profile from './Pages/Profile';
import Products from './Pages/Products';
import ProductForm from './Pages/ProductForm';
import ProductDetail from './Pages/ProductDetail';
import AddStock from './Pages/AddStock';
import Orders from './Pages/Orders';
import OrderDetail from './Pages/OrderDetail';
import AcceptOrder from './Pages/AcceptOrder';
import AddPayment from './Pages/AddPayment';
import Customers from './Pages/Customers';
import CustomerDetail from './Pages/CustomerDetail';
// import ChangePassword from './Pages/ChangePassword';
import ChangePassword from './Pages/ChangePassword';
import EditProfile from './Pages/EditProfile';
import ProtectedRoute from './Components/ProtectedRoute';

const App = () => {
  return (
    <Router>
      <Routes>
        <Route path="/" element={<Splash />} />
        <Route path="/login" element={<Login />} />

        {/* Ye saare pages login ke bina nahi khulenge */}
        <Route element={<ProtectedRoute />}>
          <Route path="/dashboard" element={<Dashboard />} />

          <Route path="/products" element={<Products />} />
          <Route path="/products/new" element={<ProductForm mode="create" />} />
          <Route path="/products/:id" element={<ProductDetail />} />
          <Route path="/products/:id/edit" element={<ProductForm mode="edit" />} />
          <Route path="/products/:id/stock" element={<AddStock />} />

          <Route path="/orders" element={<Orders />} />
          <Route path="/orders/:id" element={<OrderDetail />} />
          <Route path="/orders/:id/accept" element={<AcceptOrder />} />
          <Route path="/orders/:id/payment" element={<AddPayment />} />
          <Route path="/customers" element={<Customers />} />
          <Route path="/customers/:id" element={<CustomerDetail />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/profile/password" element={<ChangePassword />} />
          <Route path="/profile/edit" element={<EditProfile />} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Router>
  );
};

export default App;
