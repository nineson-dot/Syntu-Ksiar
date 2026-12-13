import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
} from 'react-router-dom'

import { AuthProvider } from './context/AuthProvider.jsx'
import { useAuth } from './hooks/useAuth.js'
import {
  ProtectedRoute,
  PublicOnlyRoute,
} from './components/auth/ProtectedRoute.jsx'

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

import Login from './pages/auth/Login.jsx'
import Register from './pages/auth/Register.jsx'
import Profile from './pages/auth/Profile.jsx'



function RootRedirect() {
  const { loading, isAuthenticated, role } = useAuth()

  if (loading) {
    return null
  }
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />
  }
  if (role === 'admin') {
    return <Navigate to="/admin" replace />
  }
  if (role === 'delivery_staff') {
    return <Navigate to="/delivery" replace />
  }
  return <Navigate to="/profile" replace />
}

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<RootRedirect />} />

          {/* Public authentication routes */}
          <Route element={<PublicOnlyRoute />}>
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/admin/login" element={<AdminLogin />} />
          </Route>

          {/* Protected authenticated account route */}
          <Route
            element={
              <ProtectedRoute
                allowedRoles={['customer', 'admin', 'delivery_staff']}
                redirectTo="/login"
              />
            }
          >
            <Route path="/profile" element={<Profile />} />
          </Route>

          {/* Protected Delivery Staff route (ready for future delivery phase) */}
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
              element={
                <div className="min-h-screen bg-beige p-8">
                  <h1 className="text-3xl font-bold text-primary-green">
                    Delivery Staff Portal
                  </h1>
                  <p className="mt-3 text-secondary-green">
                    Delivery modules will be developed in a later phase.
                  </p>
                </div>
              }
            />
          </Route>

          {/* Protected Administrator Panel */}
          <Route
            element={
              <ProtectedRoute
                allowedRoles={['admin']}
                redirectTo="/admin/login"
              />
            }
          >
            <Route path="/admin" element={<AdminLayout />}>
              <Route index element={<Dashboard />} />

              <Route path="categories" element={<Categories />} />

              <Route path="products" element={<Products />} />

              <Route path="orders" element={<Orders />} />

              <Route path="customers" element={<Customers />} />

              <Route path="delivery-staff" element={<DeliveryStaff />} />

              <Route path="delivery-areas" element={<DeliveryAreas />} />

             <Route path="payments" element={<Payments />} />

           <Route path="reports" element={<Reports />} />

          <Route path="settings" element={<Settings />} />

          <Route path="profile" element={<AdminProfile />} /> 
          
            </Route>
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}

export default App
