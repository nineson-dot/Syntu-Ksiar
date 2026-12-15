import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { ArrowLeft, Eye, EyeOff, LogIn, Sprout } from 'lucide-react'
import { authService } from '../../services/authService.js'
import { validateEmailAddress } from '../../lib/passwordUtils.js'

const inputStyle =
  'w-full border border-light-green rounded-lg px-4 py-3 bg-cream text-primary-green outline-none focus:border-primary-green'

function Login() {
  const navigate = useNavigate()
  const location = useLocation()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  const handleSubmit = async (event) => {
    event.preventDefault()
    setError('')

    const trimmedEmail = email.trim()
    const emailErr = validateEmailAddress(trimmedEmail)
    if (emailErr) {
      setError(emailErr)
      return
    }
    if (!password) {
      setError('Please enter your password.')
      return
    }

    setSubmitting(true)
    try {
      const { profile } = await authService.loginCustomer({
        email: trimmedEmail,
        password,
      })

      const redirectFrom = location.state?.from
      if (profile.role === 'delivery_staff') {
        navigate('/delivery', { replace: true })
      } else {
        const safeCustomerTarget =
          redirectFrom && !redirectFrom.startsWith('/admin')
            ? redirectFrom
            : '/'
        navigate(safeCustomerTarget, { replace: true })
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="min-h-screen bg-beige flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-md bg-cream border border-light-green rounded-2xl shadow-sm p-6 sm:p-8 space-y-6">
        <div className="flex items-center justify-between">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-secondary-green hover:text-primary-green"
          >
            <ArrowLeft size={15} />
            Back to Storefront
          </Link>
        </div>

        <div className="text-center space-y-2">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-primary-green text-cream flex items-center justify-center">
            <Sprout size={30} />
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-primary-green">
            Syntu Ksiar
          </h1>
          <p className="text-sm text-secondary-green">
            Sign in to your customer account to browse, save, and order plants.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div>
            <label
              htmlFor="login-email"
              className="block text-sm font-semibold mb-1.5"
            >
              Email Address
            </label>
            <input
              id="login-email"
              type="email"
              autoComplete="email"
              required
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={submitting}
              className={inputStyle}
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="login-password"
                className="block text-sm font-semibold"
              >
                Password
              </label>
              <Link
                to="/forgot-password"
                className="text-xs font-semibold text-primary-green hover:underline"
              >
                Forgot password?
              </Link>
            </div>
            <div className="relative">
              <input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                required
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={submitting}
                className={`${inputStyle} pr-12`}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-secondary-green hover:text-primary-green cursor-pointer"
              >
                {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
              </button>
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="bg-beige border border-primary-green/30 text-primary-green rounded-lg p-3 text-sm font-medium"
            >
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full flex items-center justify-center gap-2 bg-primary-green text-cream py-3 rounded-lg font-semibold hover:bg-secondary-green transition cursor-pointer disabled:opacity-50"
          >
            <LogIn size={18} />
            {submitting ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <div className="pt-4 border-t border-light-green text-center space-y-2 text-sm">
          <p className="text-secondary-green">
            New to Syntu Ksiar?{' '}
            <Link
              to="/register"
              className="font-semibold text-primary-green underline"
            >
              Create an account
            </Link>
          </p>
          <p className="text-xs text-secondary-green">
            Store administrator?{' '}
            <Link
              to="/admin/login"
              className="font-semibold text-primary-green hover:underline"
            >
              Admin Portal Login
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}

export default Login
