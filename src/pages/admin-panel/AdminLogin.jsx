import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Eye, EyeOff, ShieldCheck, Sprout } from 'lucide-react'
import { authService } from '../../services/authService.js'

const inputStyle =
  'w-full border border-light-green rounded-lg px-4 py-3 bg-cream text-primary-green outline-none focus:border-primary-green'

function AdminLogin() {
  const navigate = useNavigate()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  const handleSubmit = async (event) => {
    event.preventDefault()
    setError('')

    const trimmedEmail = email.trim()
    if (!trimmedEmail || !password) {
      setError('Please enter both your administrator email and password.')
      return
    }

    setSubmitting(true)
    try {
      await authService.loginAdmin({
        email: trimmedEmail,
        password,
      })
      navigate('/admin', { replace: true })
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to sign in to Admin Panel.'
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="min-h-screen bg-beige flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-md bg-cream border border-light-green rounded-2xl shadow-sm overflow-hidden">
        <div className="bg-primary-green text-cream px-6 py-7 text-center space-y-2">
          <div className="w-12 h-12 mx-auto rounded-xl bg-secondary-green/40 flex items-center justify-center">
            <Sprout size={26} />
          </div>
          <h1 className="text-2xl font-bold">Syntu Ksiar</h1>
          <p className="text-xs tracking-widest uppercase text-light-green">
            Administrator Portal
          </p>
        </div>

        <div className="p-6 sm:p-8 space-y-5">
          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <div>
              <label
                htmlFor="admin-email"
                className="block text-sm font-semibold mb-1.5"
              >
                Administrator Email
              </label>
              <input
                id="admin-email"
                type="email"
                autoComplete="email"
                required
                placeholder="admin@syntuksiar.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={submitting}
                className={inputStyle}
              />
            </div>

            <div>
              <label
                htmlFor="admin-password"
                className="block text-sm font-semibold mb-1.5"
              >
                Password
              </label>
              <div className="relative">
                <input
                  id="admin-password"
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
              <ShieldCheck size={18} />
              {submitting ? 'Verifying credentials...' : 'Sign In to Admin Panel'}
            </button>
          </form>

          <div className="pt-4 border-t border-light-green text-center text-xs text-secondary-green">
            Looking for customer login?{' '}
            <Link
              to="/login"
              className="font-semibold text-primary-green hover:underline"
            >
              Go to Customer Sign In
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}

export default AdminLogin
