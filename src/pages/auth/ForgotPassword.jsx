import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, CheckCircle2, Mail, Sprout } from 'lucide-react'
import { authService } from '../../services/authService.js'
import { validateEmailAddress } from '../../lib/passwordUtils.js'

const inputStyle =
  'w-full border border-light-green rounded-lg px-4 py-3 bg-cream text-primary-green outline-none focus:border-primary-green'

function ForgotPassword() {
  const [email, setEmail] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const handleSubmit = async (event) => {
    event.preventDefault()
    setError('')
    setSuccess('')

    const trimmedEmail = email.trim()
    const emailError = validateEmailAddress(trimmedEmail)
    if (emailError) {
      setError(emailError)
      return
    }

    setSubmitting(true)
    try {
      const redirectTo = `${window.location.origin}/reset-password`
      await authService.requestPasswordReset(trimmedEmail, redirectTo)
      setSuccess(
        'If an account is registered with that email address, a password recovery link has been sent. Please check your inbox and spam folder.'
      )
      setEmail('')
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to process password recovery request.'
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="min-h-screen bg-beige flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-md bg-cream border border-light-green rounded-2xl shadow-sm p-6 sm:p-8 space-y-6">
        <Link
          to="/login"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-secondary-green hover:text-primary-green"
        >
          <ArrowLeft size={15} />
          Back to Sign In
        </Link>

        <div className="text-center space-y-2">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-primary-green text-cream flex items-center justify-center">
            <Sprout size={30} />
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-primary-green">
            Forgot Password
          </h1>
          <p className="text-sm text-secondary-green">
            Enter your email address and we&apos;ll send you a secure link to
            reset your password.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div>
            <label
              htmlFor="forgot-email"
              className="block text-sm font-semibold mb-1.5"
            >
              Email Address
            </label>
            <input
              id="forgot-email"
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

          {error && (
            <div
              role="alert"
              className="bg-beige border border-primary-green/30 text-primary-green rounded-lg p-3 text-sm font-medium"
            >
              {error}
            </div>
          )}

          {success && (
            <div
              role="status"
              className="bg-light-green text-primary-green rounded-lg p-3 text-sm font-medium flex items-start gap-2"
            >
              <CheckCircle2 size={18} className="shrink-0 mt-0.5" />
              <span>{success}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full flex items-center justify-center gap-2 bg-primary-green text-cream py-3 rounded-lg font-semibold hover:bg-secondary-green transition cursor-pointer disabled:opacity-50"
          >
            <Mail size={18} />
            {submitting ? 'Sending recovery link...' : 'Send Recovery Link'}
          </button>
        </form>
      </div>
    </div>
  )
}

export default ForgotPassword
