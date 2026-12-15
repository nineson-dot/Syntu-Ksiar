import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Sprout,
} from 'lucide-react'
import { authService } from '../../services/authService.js'
import { evaluatePasswordStrength } from '../../lib/passwordUtils.js'
import { PasswordStrengthMeter } from '../../components/auth/PasswordStrengthMeter.jsx'

const inputStyle =
  'w-full border border-light-green rounded-lg px-4 py-3 bg-cream text-primary-green outline-none focus:border-primary-green'

function ResetPassword() {
  const navigate = useNavigate()

  const [checkingLink, setCheckingLink] = useState(true)
  const [hasRecoverySession, setHasRecoverySession] = useState(false)
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showNew, setShowNew] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  useEffect(() => {
    let active = true

    async function checkSession() {
      try {
        const session = await authService.getSession()
        if (active && session?.user) {
          setHasRecoverySession(true)
        }
      } catch {
        // Handled by subscription / invalid link state
      } finally {
        if (active) setCheckingLink(false)
      }
    }

    checkSession()

    const subscription = authService.onAuthStateChange((event, session) => {
      if (!active) return
      if (event === 'PASSWORD_RECOVERY' || (event === 'SIGNED_IN' && session)) {
        setHasRecoverySession(true)
        setCheckingLink(false)
      }
    })

    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [])

  const handleSubmit = async (event) => {
    event.preventDefault()
    setError('')
    setSuccess('')

    const strength = evaluatePasswordStrength(newPassword)
    if (!strength.isStrongEnough) {
      setError(
        'Password must be at least 8 characters and include uppercase, lowercase, and a number.'
      )
      return
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.')
      return
    }

    setSubmitting(true)
    try {
      await authService.updatePassword(newPassword)
      await authService.logout()
      setSuccess(
        'Your password has been reset successfully. Redirecting to sign in...'
      )
      setTimeout(() => {
        navigate('/login', { replace: true })
      }, 1500)
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to reset password.'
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
            Reset Password
          </h1>
          <p className="text-sm text-secondary-green">
            Choose a strong new password for your Syntu Ksiar account.
          </p>
        </div>

        {checkingLink ? (
          <p className="text-center text-sm text-secondary-green py-6">
            Verifying your recovery link...
          </p>
        ) : !hasRecoverySession && !success ? (
          <div className="space-y-4 text-center">
            <div
              role="alert"
              className="bg-beige border border-primary-green/30 text-primary-green rounded-lg p-4 text-sm font-medium"
            >
              This password reset link is invalid or has expired. Please request
              a new recovery link.
            </div>
            <Link
              to="/forgot-password"
              className="inline-block bg-primary-green text-cream px-5 py-3 rounded-lg font-semibold hover:bg-secondary-green transition"
            >
              Request New Link
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <div>
              <label
                htmlFor="reset-new-password"
                className="block text-sm font-semibold mb-1.5"
              >
                New Password *
              </label>
              <div className="relative">
                <input
                  id="reset-new-password"
                  type={showNew ? 'text' : 'password'}
                  autoComplete="new-password"
                  required
                  minLength={8}
                  placeholder="Enter your new password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  disabled={submitting || Boolean(success)}
                  className={`${inputStyle} pr-12`}
                />
                <button
                  type="button"
                  onClick={() => setShowNew((prev) => !prev)}
                  aria-label={showNew ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-secondary-green hover:text-primary-green cursor-pointer"
                >
                  {showNew ? <EyeOff size={20} /> : <Eye size={20} />}
                </button>
              </div>
              <PasswordStrengthMeter password={newPassword} />
            </div>

            <div>
              <label
                htmlFor="reset-confirm-password"
                className="block text-sm font-semibold mb-1.5"
              >
                Confirm New Password *
              </label>
              <div className="relative">
                <input
                  id="reset-confirm-password"
                  type={showConfirm ? 'text' : 'password'}
                  autoComplete="new-password"
                  required
                  placeholder="Re-enter your new password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  disabled={submitting || Boolean(success)}
                  className={`${inputStyle} pr-12`}
                />
                <button
                  type="button"
                  onClick={() => setShowConfirm((prev) => !prev)}
                  aria-label={showConfirm ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-secondary-green hover:text-primary-green cursor-pointer"
                >
                  {showConfirm ? <EyeOff size={20} /> : <Eye size={20} />}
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
              disabled={submitting || Boolean(success)}
              className="w-full flex items-center justify-center gap-2 bg-primary-green text-cream py-3 rounded-lg font-semibold hover:bg-secondary-green transition cursor-pointer disabled:opacity-50"
            >
              <KeyRound size={18} />
              {submitting ? 'Updating password...' : 'Update Password'}
            </button>
          </form>
        )}
      </div>
    </div>
  )
}

export default ResetPassword
