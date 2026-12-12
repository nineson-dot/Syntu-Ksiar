import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { ShieldAlert, Sprout } from 'lucide-react'
import { useAuth } from '../../hooks/useAuth.js'

function FullPageLoader() {
  return (
    <div className="min-h-screen bg-beige flex flex-col items-center justify-center p-6 text-primary-green">
      <div className="bg-cream border border-light-green rounded-2xl p-8 flex flex-col items-center gap-3 shadow-sm">
        <Sprout size={36} className="animate-pulse text-primary-green" />
        <p className="font-medium text-secondary-green">
          Verifying your session...
        </p>
      </div>
    </div>
  )
}

function UnauthorizedAccess({ fallbackPath = '/profile', fallbackLabel = 'Go to My Account' }) {
  return (
    <div className="min-h-screen bg-beige flex items-center justify-center p-6">
      <div className="bg-cream border border-light-green rounded-2xl p-8 max-w-md w-full text-center shadow-sm space-y-4">
        <div className="w-14 h-14 mx-auto rounded-full bg-light-green flex items-center justify-center text-primary-green">
          <ShieldAlert size={28} />
        </div>
        <h1 className="text-2xl font-bold text-primary-green">Access Denied</h1>
        <p className="text-sm text-secondary-green">
          You do not have permission to access this area with your current account role.
        </p>
        <a
          href={fallbackPath}
          className="inline-block bg-primary-green text-cream px-5 py-2.5 rounded-lg hover:bg-secondary-green transition"
        >
          {fallbackLabel}
        </a>
      </div>
    </div>
  )
}

export function ProtectedRoute({
  allowedRoles = [],
  redirectTo = '/login',
  children,
}) {
  const { loading, isAuthenticated, role } = useAuth()
  const location = useLocation()

  if (loading) {
    return <FullPageLoader />
  }

  if (!isAuthenticated) {
    return (
      <Navigate
        to={redirectTo}
        replace
        state={{ from: location.pathname }}
      />
    )
  }

  if (allowedRoles.length > 0 && !allowedRoles.includes(role)) {
    const fallbackPath = role === 'admin' ? '/admin' : '/profile'
    const fallbackLabel =
      role === 'admin' ? 'Go to Admin Dashboard' : 'Go to My Profile'
    return (
      <UnauthorizedAccess
        fallbackPath={fallbackPath}
        fallbackLabel={fallbackLabel}
      />
    )
  }

  return children || <Outlet />
}

export function PublicOnlyRoute({ children }) {
  const { loading, isAuthenticated, role } = useAuth()

  if (loading) {
    return <FullPageLoader />
  }

  if (isAuthenticated) {
    if (role === 'admin') {
      return <Navigate to="/admin" replace />
    }
    if (role === 'delivery_staff') {
      return <Navigate to="/delivery" replace />
    }
    return <Navigate to="/profile" replace />
  }

  return children || <Outlet />
}
