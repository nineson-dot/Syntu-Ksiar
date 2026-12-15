import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  Sprout,
  UserPlus,
  X,
} from 'lucide-react'
import { authService } from '../../services/authService.js'
import {
  evaluatePasswordStrength,
  validateEmailAddress,
  validatePhoneNumber,
} from '../../lib/passwordUtils.js'
import { PasswordStrengthMeter } from '../../components/auth/PasswordStrengthMeter.jsx'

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
    acceptedTerms: false,
  })
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [showTermsModal, setShowTermsModal] = useState(false)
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

    if (!fullName || fullName.length < 2) {
      setError('Please enter your full name (at least 2 characters).')
      return
    }

    const emailError = validateEmailAddress(email)
    if (emailError) {
      setError(emailError)
      return
    }

    const phoneError = validatePhoneNumber(phone)
    if (phoneError) {
      setError(phoneError)
      return
    }

    const strength = evaluatePasswordStrength(form.password)
    if (!strength.isStrongEnough) {
      setError(
        'Password must be at least 8 characters and include uppercase, lowercase, and a number.'
      )
      return
    }

    if (form.password !== form.confirmPassword) {
      setError('Passwords do not match.')
      return
    }

    if (!form.acceptedTerms) {
      setError('Please accept the Terms and Conditions to create an account.')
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
          'Account created! Please check your email inbox to verify your address before signing in.'
        )
        setForm({
          fullName: '',
          email: '',
          phone: '',
          password: '',
          confirmPassword: '',
          acceptedTerms: false,
        })
      } else {
        setSuccessMessage('Account created successfully! Redirecting...')
        navigate('/', { replace: true })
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
              Phone Number *
            </label>
            <input
              id="register-phone"
              type="tel"
              autoComplete="tel"
              required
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
                placeholder="Create a strong password"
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
            <PasswordStrengthMeter password={form.password} />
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

          {/* Terms and Conditions */}
          <div className="flex items-start gap-2.5 pt-1">
            <input
              id="register-terms"
              type="checkbox"
              checked={form.acceptedTerms}
              onChange={(e) => updateField('acceptedTerms', e.target.checked)}
              disabled={submitting}
              className="mt-1 h-4 w-4 rounded border-light-green accent-primary-green cursor-pointer"
            />
            <label
              htmlFor="register-terms"
              className="text-xs text-secondary-green leading-relaxed cursor-pointer"
            >
              I agree to Syntu Ksiar&apos;s{' '}
              <button
                type="button"
                onClick={() => setShowTermsModal(true)}
                className="font-semibold text-primary-green underline cursor-pointer"
              >
                Terms &amp; Conditions
              </button>{' '}
              and Privacy Policy.
            </label>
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

      {/* Terms & Conditions Modal */}
      {showTermsModal && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="terms-modal-title"
            className="bg-cream border border-light-green rounded-2xl shadow-xl p-6 max-w-md w-full space-y-4 max-h-[85vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h2
                id="terms-modal-title"
                className="text-xl font-bold text-primary-green"
              >
                Terms &amp; Conditions
              </h2>
              <button
                type="button"
                onClick={() => setShowTermsModal(false)}
                aria-label="Close terms"
                className="cursor-pointer"
              >
                <X size={20} />
              </button>
            </div>
            <div className="text-sm text-secondary-green space-y-3 leading-relaxed">
              <p>
                By creating a Syntu Ksiar customer account, you agree to provide
                accurate contact and delivery information so your plant and
                flower orders can be fulfilled reliably.
              </p>
              <p>
                Your credentials are securely handled through Supabase
                Authentication. You are responsible for keeping your password
                confidential.
              </p>
              <p>
                Syntu Ksiar uses your profile information strictly to manage
                your orders, delivery updates, and customer support.
              </p>
            </div>
            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => {
                  updateField('acceptedTerms', true)
                  setShowTermsModal(false)
                }}
                className="bg-primary-green text-cream px-5 py-2.5 rounded-lg text-sm font-semibold hover:bg-secondary-green cursor-pointer"
              >
                Accept &amp; Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default Register
