import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
} from 'react-router-dom'

// Authentication

import { AuthProvider } from './context/AuthProvider.jsx'
import { useAuth } from './hooks/useAuth.js'

import {
  ProtectedRoute,
  PublicOnlyRoute,
} from './components/auth/ProtectedRoute.jsx'

// Administrator pages

import AdminLayout from './layouts/AdminLayout.jsx'
import Dashboard from './pages/admin-panel/Dashboard.jsx'
import Categories from './pages/admin-panel/Categories.jsx'
import Products from './pages/admin-panel/Products.jsx'
import Orders from './pages/admin-panel/Orders.jsx'
import Customers from './pages/admin-panel/Customers.jsx'
import DeliveryStaff from './pages/admin-panel/DeliveryStaff.jsx'
import DeliveryAreas from './pages/admin-panel/DeliveryAreas.jsx'
import Payments from './pages/admin-panel/Payments.jsx'
import Reports from './pages/admin-panel/Reports.jsx'
import Settings from './pages/admin-panel/Settings.jsx'
import AdminLogin from './pages/admin-panel/AdminLogin.jsx'
import AdminProfile from './pages/admin-panel/AdminProfile.jsx'

// Customer pages

import CustomerLayout from './layouts/CustomerLayout.jsx'
import Home from './pages/customer/Home.jsx'
import Shop from './pages/customer/Shop.jsx'
import ProductDetails from './pages/customer/ProductDetails.jsx'
import Wishlist from './pages/customer/Wishlist.jsx'
import Cart from './pages/customer/Cart.jsx'
import Addresses from './pages/customer/Addresses.jsx'
import Checkout from './pages/customer/Checkout.jsx'
import OrderConfirmation from './pages/customer/OrderConfirmation.jsx'
import MyOrders from './pages/customer/MyOrders.jsx'
import TrackOrder from './pages/customer/TrackOrder.jsx'
import Notifications from './pages/customer/Notifications.jsx'
import AccountSettings from './pages/customer/AccountSettings.jsx'
import TermsOfService from './pages/customer/TermsOfService.jsx'
import PrivacyPolicy from './pages/customer/PrivacyPolicy.jsx'
import RefundPolicy from './pages/customer/RefundPolicy.jsx'
import ShippingPolicy from './pages/customer/ShippingPolicy.jsx'
import AboutUs from './pages/customer/AboutUs.jsx'

// Customer providers

import WishlistProvider from './context/WishlistProvider.jsx'
import CartProvider from './context/CartProvider.jsx'


// Delivery Staff Pages

import DeliveryLayout from './layouts/DeliveryLayout.jsx'
import DeliveryDashboard from './pages/delivery-staff/DeliveryDashboard.jsx'
import AssignedOrders from './pages/delivery-staff/AssignedOrders.jsx'
import DeliveryHistory from './pages/delivery-staff/DeliveryHistory.jsx'
import DeliveryProfile from './pages/delivery-staff/DeliveryProfile.jsx'

// Authentication pages

import Login from './pages/auth/Login.jsx'
import Register from './pages/auth/Register.jsx'
import Profile from './pages/auth/Profile.jsx'
import ForgotPassword from './pages/auth/ForgotPassword.jsx'
import ResetPassword from './pages/auth/ResetPassword.jsx'

// Public and Customer Storefront Layout

function StorefrontLayout() {

  const {
    loading,
    isAuthenticated,
    role,
  } = useAuth()

  if (loading) {

    return (
      <div className="min-h-screen bg-beige flex items-center justify-center">

        <p
          role="status"
          className="text-primary-green font-medium"
        >
          Loading Syntu Ksiar...
        </p>

      </div>
    )

  }

  // Redirect administrators to Admin Panel

  if (isAuthenticated && role === 'admin') {
    return <Navigate to="/admin" replace />
  }

  // Redirect delivery staff to their portal

  if (isAuthenticated && role === 'delivery_staff') {
    return <Navigate to="/delivery" replace />
  }

  // Handle other authenticated account roles

  if (isAuthenticated && role !== 'customer') {
    return <Navigate to="/profile" replace />
  }

  // Allow guests and customers to browse the website

  return (

    <WishlistProvider>

      <CartProvider>

        <CustomerLayout />

      </CartProvider>

    </WishlistProvider>

  )

}

// Main Application

function App() {

  return (

    <AuthProvider>

      <BrowserRouter>

        <Routes>

          {/* ========================= */}
          {/* PUBLIC AUTHENTICATION */}
          {/* ========================= */}

          <Route element={<PublicOnlyRoute />}>

            <Route
              path="/login"
              element={<Login />}
            />

            <Route
              path="/register"
              element={<Register />}
            />

            <Route
              path="/admin/login"
              element={<AdminLogin />}
            />

            <Route
              path="/forgot-password"
              element={<ForgotPassword />}
            />

          </Route>

          {/* Password reset must stay accessible during temporary recovery session */}
          <Route
            path="/reset-password"
            element={<ResetPassword />}
          />

          {/* ========================= */}
          {/* AUTHENTICATED PROFILE */}
          {/* ========================= */}

          <Route
            element={
              <ProtectedRoute
                allowedRoles={[
                  'customer',
                  'admin',
                  'delivery_staff',
                ]}
                redirectTo="/login"
              />
            }
          >

            <Route
              path="/profile"
              element={<Profile />}
            />

          </Route>

          {/* ========================= */}
          {/* PUBLIC CUSTOMER STOREFRONT */}
          {/* ========================= */}

         {/* Customer Storefront */}

<Route element={<StorefrontLayout />}>

  {/* Public Homepage */}

  <Route
    path="/"
    element={<Home />}
  />

  {/* Protected Customer Pages */}

  <Route
    element={
      <ProtectedRoute
        allowedRoles={['customer']}
        redirectTo="/login"
      />
    }
  >

    {/* Shop */}

    <Route
      path="/shop"
      element={<Shop />}
    />

    {/* Product Details */}

    <Route
      path="/shop/:productId"
      element={<ProductDetails />}
    />

    {/* Wishlist */}

    <Route
      path="/wishlist"
      element={<Wishlist />}
    />

    {/* Shopping Cart */}

    <Route
      path="/cart"
      element={<Cart />}
    />

    {/* Delivery Addresses */}

    <Route
      path="/addresses"
      element={<Addresses />}
    />

    {/* Checkout */}

    <Route
      path="/checkout"
      element={<Checkout />}
    />

    {/* Legacy simulated UPI payment route retired — redirect to Checkout */}

    <Route
      path="/checkout/payment"
      element={<Navigate to="/checkout" replace />}
    />

    {/* Order Confirmation */}

    <Route
      path="/order-confirmation/:orderId"
      element={<OrderConfirmation />}
    />

    {/* My Orders */}

    <Route
      path="/my-orders"
      element={<MyOrders />}
    />

    {/* Track Order */}

    <Route
      path="/track-order/:orderId"
      element={<TrackOrder />}
    />

    {/* Notifications */}

    <Route
      path="/notifications"
      element={<Notifications />}
    />

    {/* Account Settings */}

    <Route
      path="/account/settings"
      element={<AccountSettings />}
    />
{/* Terms of serivce*/}
   <Route
  path="/terms-of-service"
  element={<TermsOfService />}
  />
{/*privacy policy*/}
<Route
  path="/privacy-policy"
  element={<PrivacyPolicy />}
/>


<Route
  path="/refund-policy"
  element={<RefundPolicy />}
/>

<Route
  path="/shipping-policy"
  element={<ShippingPolicy />}
/>
<Route
  path="/about-us"
  element={<AboutUs />}
/>
  </Route>

</Route>
        
 {/* ========================= */}
{/* DELIVERY STAFF PORTAL */}
{/* ========================= */}

<Route
  element={
    <ProtectedRoute
      allowedRoles={['delivery_staff']}
      redirectTo="/login"
    />
  }
>

  <Route
    path="/delivery"
    element={<DeliveryLayout />}
  >

    <Route
      index
      element={<DeliveryDashboard />}
    />

    <Route
      path="orders"
      element={<AssignedOrders />}
    />
    <Route
  path="history"
  element={<DeliveryHistory />}
/>

  <Route
    path="profile"
    element={<DeliveryProfile />}
  />

  </Route>

</Route>

{/* ========================= */}
{/* DELIVERY DEVELOPMENT PREVIEW */}
{/* ========================= */}

{import.meta.env.DEV && (

  <Route
    path="/delivery-preview"
    element={<DeliveryLayout preview />}
  >

    <Route
      index
      element={<DeliveryDashboard preview />}
    />

    <Route
      path="orders"
      element={<AssignedOrders preview />}
    />

    <Route
      path="history"
      element={<DeliveryHistory preview />}
    />

  </Route>


)}

          {/* ========================= */}
          {/* PROTECTED ADMIN PANEL */}
          {/* ========================= */}

          <Route
            element={
              <ProtectedRoute
                allowedRoles={['admin']}
                redirectTo="/admin/login"
              />
            }
          >

            <Route
              path="/admin"
              element={<AdminLayout />}
            >

              {/* Administrator Dashboard */}

              <Route
                index
                element={<Dashboard />}
              />

              {/* Categories */}

              <Route
                path="categories"
                element={<Categories />}
              />

              {/* Products */}

              <Route
                path="products"
                element={<Products />}
              />

              {/* Orders */}

              <Route
                path="orders"
                element={<Orders />}
              />

              {/* Customers */}

              <Route
                path="customers"
                element={<Customers />}
              />

              {/* Delivery Staff */}

              <Route
                path="delivery-staff"
                element={<DeliveryStaff />}
              />

              {/* Delivery Areas */}

              <Route
                path="delivery-areas"
                element={<DeliveryAreas />}
              />

              {/* Payments */}

              <Route
                path="payments"
                element={<Payments />}
              />

              {/* Reports */}

              <Route
                path="reports"
                element={<Reports />}
              />

              {/* Settings */}

              <Route
                path="settings"
                element={<Settings />}
              />

              {/* Admin Profile */}

              <Route
                path="profile"
                element={<AdminProfile />}
              />

            </Route>

          </Route>

          {/* ========================= */}
          {/* INVALID ROUTES */}
          {/* ========================= */}

          <Route
            path="*"
            element={<Navigate to="/" replace />}
          />

        </Routes>

      </BrowserRouter>

    </AuthProvider>

  )

}

export default App