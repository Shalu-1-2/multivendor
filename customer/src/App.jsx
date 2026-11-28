import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import Splash from './Pages/Splash';
import Login from './Pages/Login';
import Register from './Pages/Register';
import Home from './Pages/Home';
import Shop from './Pages/Shop';
import ProductDetail from './Pages/ProductDetail';
import Cart from './Pages/Cart';
import Orders from './Pages/Orders';
import OrderDetail from './Pages/OrderDetail';
import AcceptOrder from './Pages/AcceptOrder';
import ChangePassword from './Pages/ChangePassword';
import EditProfile from './Pages/EditProfile';
import Profile from './Pages/Profile';
import ProtectedRoute from './Components/ProtectedRoute';

const App = () => {
  return (
    <Router>
      <Routes>
        <Route path="/" element={<Splash />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />

        {/* Ye saare pages login ke bina nahi khulenge */}
        <Route element={<ProtectedRoute />}>
          <Route path="/home" element={<Home />} />
          <Route path="/shop/:id" element={<Shop />} />
          <Route path="/product/:id" element={<ProductDetail />} />
          <Route path="/cart" element={<Cart />} />
          <Route path="/orders" element={<Orders />} />
          <Route path="/orders/:id" element={<OrderDetail />} />
          <Route path="/orders/:id/accept" element={<AcceptOrder />} />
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
