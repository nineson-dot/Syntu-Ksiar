import { useState } from 'react'
import { Outlet, useNavigate } from 'react-router-dom'

import Navbar from '../components/customer/Navbar.jsx'
import Footer from '../components/customer/Footer.jsx'

import { useCart } from '../context/CartContext.js'
import { useAuth } from '../hooks/useAuth.js'

function CustomerLayout() {

  const { cartCount } = useCart()

  const {
    logout,
    isAuthenticated,
  } = useAuth()

  const navigate = useNavigate()

  const [signingOut, setSigningOut] = useState(false)

  const [logoutError, setLogoutError] = useState('')

  // Customer Sign Out

  const handleSignOut = async () => {

    if (signingOut || !isAuthenticated) return

    setSigningOut(true)

    setLogoutError('')

    try {

      await logout()

      // Return to the public homepage

      navigate('/', { replace: true })

    } catch (error) {

      setLogoutError(
        error instanceof Error
          ? error.message
          : 'Unable to sign out. Please try again.'
      )

    } finally {

      setSigningOut(false)

    }

  }

  return (

    <div className="min-h-screen flex flex-col bg-beige text-primary-green">

      {/* Customer Navigation */}

      <Navbar
        enabledPages={[
          '/wishlist',
          '/cart',
          '/addresses',
          '/my-orders',
          '/notifications',
          '/account/settings',
        ]}
        cartCount={cartCount}
        onSignOut={
          isAuthenticated && !signingOut
            ? handleSignOut
            : undefined
        }
      />

      {/* Main Content */}

      <main className="flex-1 w-full mx-auto max-w-screen-2xl px-4 py-8 lg:px-8">

        {logoutError && (

          <div
            role="alert"
            className="mb-4 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700"
          >

            {logoutError}

          </div>

        )}

        <Outlet />

      </main>

      {/* Website Footer */}

      <Footer />

    </div>

  )

}

export default CustomerLayout