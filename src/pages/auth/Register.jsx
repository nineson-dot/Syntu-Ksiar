import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { CheckCircle2, Eye, EyeOff, Sprout, UserPlus } from 'lucide-react'
import { authService } from '../../services/authService.js'

const inputStyle =
  'w-full border border-light-green rounded-lg px-4 py-3 bg-cream text-primary-green outline-none focus:border-primary-green'

function Register() {
  const navigate = useNavigate()

  const [form, setForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
  })
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [successMessage, setSuccessMessage] = useState('')

  const updateField = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }))
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setError('')
    setSuccessMessage('')

    const fullName = form.fullName.trim()
    const email = form.email.trim()
    const phone = form.phone.trim()

    if (!fullName) {
      setError('Please enter your full name.')
      return
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError('Please enter a valid email address.')
      return
    }
    if (form.password.length < 8) {
      setError('Password must be at least 8 characters long.')
      return
    }
    if (form.password !== form.confirmPassword) {
      setError('Passwords do not match.')
      return
    }

    setSubmitting(true)
    try {
      const { requiresEmailConfirmation } = await authService.registerCustomer({
        fullName,
        email,
        phone,
        password: form.password,
      })

      if (requiresEmailConfirmation) {
        setSuccessMessage(
          'Account created! Please check your email to verify your address before signing in.'
        )
        setForm({
          fullName: '',
          email: '',
          phone: '',
          password: '',
          confirmPassword: '',
        })
      } else {
        setSuccessMessage('Account created successfully! Redirecting...')
        navigate('/profile', { replace: true })
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to complete registration.'
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="min-h-screen bg-beige flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-md bg-cream border border-light-green rounded-2xl shadow-sm p-6 sm:p-8 space-y-6">
        <div className="text-center space-y-2">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-primary-green text-cream flex items-center justify-center">
            <Sprout size={30} />
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-primary-green">
            Create Account
          </h1>
          <p className="text-sm text-secondary-green">
            Join Syntu Ksiar to shop fresh flowers and plants.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div>
            <label
              htmlFor="register-name"
              className="block text-sm font-semibold mb-1.5"
            >
              Full Name *
            </label>
            <input
              id="register-name"
              type="text"
              autoComplete="name"
              required
              maxLength={120}
              placeholder="e.g. Banshan Nongrum"
              value={form.fullName}
              onChange={(e) => updateField('fullName', e.target.value)}
              disabled={submitting}
              className={inputStyle}
            />
          </div>

          <div>
            <label
              htmlFor="register-email"
              className="block text-sm font-semibold mb-1.5"
            >
              Email Address *
            </label>
            <input
              id="register-email"
              type="email"
              autoComplete="email"
              required
              placeholder="you@example.com"
              value={form.email}
              onChange={(e) => updateField('email', e.target.value)}
              disabled={submitting}
              className={inputStyle}
            />
          </div>

          <div>
            <label
              htmlFor="register-phone"
              className="block text-sm font-semibold mb-1.5"
            >
              Phone Number (Optional)
            </label>
            <input
              id="register-phone"
              type="tel"
              autoComplete="tel"
              maxLength={20}
              placeholder="e.g. +91 98765 43210"
              value={form.phone}
              onChange={(e) => updateField('phone', e.target.value)}
              disabled={submitting}
              className={inputStyle}
            />
          </div>

          <div>
            <label
              htmlFor="register-password"
              className="block text-sm font-semibold mb-1.5"
            >
              Password *
            </label>
            <div className="relative">
              <input
                id="register-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                required
                minLength={8}
                placeholder="At least 8 characters"
                value={form.password}
                onChange={(e) => updateField('password', e.target.value)}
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

          <div>
            <label
              htmlFor="register-confirm-password"
              className="block text-sm font-semibold mb-1.5"
            >
              Confirm Password *
            </label>
            <div className="relative">
              <input
                id="register-confirm-password"
                type={showConfirmPassword ? 'text' : 'password'}
                autoComplete="new-password"
                required
                placeholder="Re-enter your password"
                value={form.confirmPassword}
                onChange={(e) => updateField('confirmPassword', e.target.value)}
                disabled={submitting}
                className={`${inputStyle} pr-12`}
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword((prev) => !prev)}
                aria-label={
                  showConfirmPassword
                    ? 'Hide confirm password'
                    : 'Show confirm password'
                }
                className="absolute right-3 top-1/2 -translate-y-1/2 text-secondary-green hover:text-primary-green cursor-pointer"
              >
                {showConfirmPassword ? <EyeOff size={20} /> : <Eye size={20} />}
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

          {successMessage && (
            <div
              role="status"
              className="bg-light-green text-primary-green rounded-lg p-3 text-sm font-medium flex items-start gap-2"
            >
              <CheckCircle2 size={18} className="shrink-0 mt-0.5" />
              <span>{successMessage}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full flex items-center justify-center gap-2 bg-primary-green text-cream py-3 rounded-lg font-semibold hover:bg-secondary-green transition cursor-pointer disabled:opacity-50"
          >
            <UserPlus size={18} />
            {submitting ? 'Creating account...' : 'Create Account'}
          </button>
        </form>

        <div className="pt-4 border-t border-light-green text-center text-sm text-secondary-green">
          Already have an account?{' '}
          <Link
            to="/login"
            className="font-semibold text-primary-green underline"
          >
            Sign in
          </Link>
        </div>
      </div>
    </div>
  )
}

export default Register
