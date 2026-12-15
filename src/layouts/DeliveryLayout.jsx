import { useState } from 'react'

import {
  NavLink,
  Outlet,
  useNavigate,
} from 'react-router-dom'

import {
  Sprout,
  LayoutDashboard,
  Truck,
  LogOut,
  UserRound,
} from 'lucide-react'

import { useAuth } from '../hooks/useAuth.js'

function DeliveryLayout() {

  const { profile, user, logout } = useAuth()

  const navigate = useNavigate()

  const [signingOut, setSigningOut] =
    useState(false)

  const [error, setError] =
    useState('')

  // Handle Sign Out

  async function handleLogout() {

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
            to="/delivery"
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

                {profile?.full_name ||
                  user?.email ||
                  'Delivery Staff'}

              </span>

            </div>

            {/* Sign Out */}

            <button
              type="button"
              onClick={handleLogout}
              disabled={signingOut}
              className="inline-flex items-center gap-2 rounded-lg border border-light-green px-4 py-2 text-sm font-medium hover:bg-beige disabled:opacity-50"
            >

              <LogOut size={17} />

              {signingOut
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
            to="/delivery"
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

        </nav>

      </header>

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