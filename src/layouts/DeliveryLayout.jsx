import { useState } from 'react'

import {
  NavLink,
  Outlet,
  useNavigate,
} from 'react-router-dom'

import {
  Sprout,
  LayoutDashboard,
  History,
  Truck,
  LogOut,
  UserRound,
  ClipboardList, 
} from 'lucide-react'

import { useAuth } from '../hooks/useAuth.js'

function DeliveryLayout({ preview = false }) {

  const { profile, user, logout } = useAuth()

  const navigate = useNavigate()

  const [signingOut, setSigningOut] = useState(false)
  const [error, setError] = useState('')

  const dashboardPath = preview
    ? '/delivery-preview'
    : '/delivery'

  // Handle Sign Out

  async function handleLogout() {

    if (preview) {

      navigate('/', { replace: true })

      return

    }

    setSigningOut(true)
    setError('')

    try {

      await logout()

      navigate('/login', { replace: true })

    } catch {

      setError(
        'Unable to sign out. Please try again.'
      )

    } finally {

      setSigningOut(false)

    }

  }

  return (

    <div className="min-h-screen bg-beige text-primary-green">

      {/* Header */}

      <header className="sticky top-0 z-30 border-b border-light-green bg-cream">

        <div className="mx-auto flex max-w-screen-xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6">

          {/* Website Logo */}

          <NavLink
            to={dashboardPath}
            className="flex items-center gap-3"
          >

            <Sprout size={30} />

            <div>

              <p className="text-xl font-bold">
                Syntu Ksiar
              </p>

              <p className="flex items-center gap-1 text-xs text-secondary-green">

                <Truck size={14} />

                Delivery Staff Portal

              </p>

            </div>

          </NavLink>

          {/* Staff Account */}

          <div className="flex items-center gap-3">

            <div className="hidden items-center gap-2 sm:flex">

              <UserRound size={20} />

              <span className="max-w-40 truncate text-sm font-medium">

                {preview
                  ? 'Preview Staff'
                  : profile?.full_name ||
                    user?.email ||
                    'Delivery Staff'}

              </span>

            </div>

            {/* Sign Out or Exit Preview */}

            <button
              type="button"
              onClick={handleLogout}
              disabled={signingOut}
              className="inline-flex items-center gap-2 rounded-lg border border-light-green px-4 py-2 text-sm font-medium hover:bg-beige disabled:opacity-50"
            >

              <LogOut size={17} />

              {preview
                ? 'Exit Preview'
                : signingOut
                  ? 'Signing out...'
                  : 'Sign Out'}

            </button>

          </div>

        </div>

        {/* Navigation */}

        <nav
          aria-label="Delivery navigation"
          className="mx-auto max-w-screen-xl px-4 sm:px-6"
        >

          <NavLink
            to={dashboardPath}
            end
            className={({ isActive }) =>
              `inline-flex items-center gap-2 border-b-2 px-3 py-3 text-sm font-semibold ${
                isActive
                  ? 'border-primary-green text-primary-green'
                  : 'border-transparent text-secondary-green'
              }`
            }
          >

            <LayoutDashboard size={18} />

            Dashboard

          </NavLink>
          <NavLink
  to={`${dashboardPath}/orders`}
  className={({ isActive }) =>
    `inline-flex items-center gap-2 border-b-2 px-3 py-3 text-sm font-semibold ${
      isActive
        ? 'border-primary-green text-primary-green'
        : 'border-transparent text-secondary-green'
    }`
  }
>

  <ClipboardList size={18} />

  Assigned Orders

</NavLink>
<NavLink
  to={`${dashboardPath}/history`}
  className={({ isActive }) =>
    `inline-flex items-center gap-2 border-b-2 px-3 py-3 text-sm font-semibold ${
      isActive
        ? 'border-primary-green text-primary-green'
        : 'border-transparent text-secondary-green'
    }`
  }
>

  <History size={18} />

  Delivery History

</NavLink>

<NavLink
  to={`${dashboardPath}/profile`}
  className={({ isActive }) =>
    `inline-flex items-center gap-2 border-b-2 px-3 py-3 text-sm font-semibold ${
      isActive
        ? 'border-primary-green text-primary-green'
        : 'border-transparent text-secondary-green'
    }`
  }
>

  <UserRound size={18} />

  My Profile

</NavLink>

        </nav>

      </header>

      {/* Preview Notice */}

      {preview && (

        <div className="bg-amber-100 border-b border-amber-200 text-amber-800 px-4 py-2 text-center text-sm">

          Development Preview — Test data only

        </div>

      )}

      {/* Main Content */}

      <main className="mx-auto max-w-screen-xl px-4 py-6 sm:px-6">

        {error && (

          <p
            role="alert"
            className="mb-4 rounded-lg bg-red-100 p-3 text-sm text-red-800"
          >

            {error}

          </p>

        )}

        <Outlet />

      </main>

    </div>

  )
}

export default DeliveryLayout