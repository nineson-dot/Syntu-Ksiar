import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'

import {
  ArrowLeft,
  CheckCircle2,
  CircleUserRound,
  Eye,
  EyeOff,
  KeyRound,
  LayoutDashboard,
  LockKeyhole,
  LogOut,
  Save,
  Settings,
  Sprout,
} from 'lucide-react'

import { useAuth } from '../../hooks/useAuth.js'
import { authService } from '../../services/authService.js'
import {
  evaluatePasswordStrength,
  validatePhoneNumber,
} from '../../lib/passwordUtils.js'
import { PasswordStrengthMeter } from '../../components/auth/PasswordStrengthMeter.jsx'

const inputStyle =
  'w-full border border-light-green rounded-lg px-4 py-3 bg-cream text-primary-green outline-none focus:border-primary-green'

function Profile() {

  const navigate = useNavigate()

  const {
    user,
    profile,
    isAdmin,
    setProfile,
    logout,
  } = useAuth()

  // Personal details state
  const [fullName, setFullName] = useState(profile?.full_name || '')
  const [phone, setPhone] = useState(profile?.phone || '')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  // Change password state
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmNewPassword, setConfirmNewPassword] = useState('')
  const [showCurrent, setShowCurrent] = useState(false)
  const [showNew, setShowNew] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [changingPassword, setChangingPassword] = useState(false)
  const [passwordError, setPasswordError] = useState('')
  const [passwordSuccess, setPasswordSuccess] = useState('')

  const handleSave = async (event) => {

    event.preventDefault()

    setError('')
    setSuccess('')

    const cleanName = fullName.trim()
    const cleanPhone = phone.trim()

    if (!cleanName || cleanName.length < 2) {
      setError('Full name must be at least 2 characters.')
      return
    }

    if (cleanPhone) {
      const phoneErr = validatePhoneNumber(cleanPhone)
      if (phoneErr) {
        setError(phoneErr)
        return
      }
    }

    setSaving(true)

    try {
      const updated = await authService.updateProfile(user.id, {
        fullName: cleanName,
        phone: cleanPhone,
      })
      setProfile(updated)

      setSuccess('Your profile has been updated.')

    } catch (err) {

      setError(
        err instanceof Error
          ? err.message
          : 'Unable to update profile.'
      )

    } finally {

      setSaving(false)

    }

  }

  const handleChangePassword = async (event) => {
    event.preventDefault()
    setPasswordError('')
    setPasswordSuccess('')

    if (!currentPassword) {
      setPasswordError('Please enter your current password.')
      return
    }

    const strength = evaluatePasswordStrength(newPassword)
    if (!strength.isStrongEnough) {
      setPasswordError(
        'New password must be at least 8 characters and include uppercase, lowercase, and a number.'
      )
      return
    }

    if (newPassword !== confirmNewPassword) {
      setPasswordError('New passwords do not match.')
      return
    }

    setChangingPassword(true)
    try {
      await authService.changePassword({
        email: profile?.email || user?.email,
        currentPassword,
        newPassword,
      })
      setCurrentPassword('')
      setNewPassword('')
      setConfirmNewPassword('')
      setPasswordSuccess('Your password has been updated securely.')
    } catch (err) {
      setPasswordError(
        err instanceof Error ? err.message : 'Unable to change password.'
      )
    } finally {
      setChangingPassword(false)
    }
  }

  const handleLogout = async () => {

    await logout()

    navigate('/login', {
      replace: true,
    })

  }

  return (

    <div className="min-h-screen bg-beige">
      <header className="bg-cream border-b border-light-green px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-4">
        <Link
          to={isAdmin ? '/admin' : '/'}
          className="flex items-center gap-2.5 text-primary-green"
        >
          <Sprout size={26} />
          <span className="text-xl font-bold">Syntu Ksiar</span>
        </Link>

        <div className="flex flex-wrap items-center gap-2.5">
          {isAdmin ? (
            <Link
              to="/admin"
              className="flex items-center gap-2 px-4 py-2 rounded-lg bg-light-green text-primary-green font-medium text-sm hover:opacity-90"
            >

              <LayoutDashboard size={16} />

              Admin Panel

            </Link>
          ) : (
            <>
              <Link
                to="/shop"
                className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-light-green text-primary-green font-medium text-sm hover:opacity-90"
              >
                <ArrowLeft size={16} />
                Shop
              </Link>
              <Link
                to="/account/settings"
                className="flex items-center gap-1.5 px-4 py-2 rounded-lg border border-light-green bg-cream text-primary-green text-sm font-medium hover:bg-beige"
              >
                <Settings size={16} />
                Settings
              </Link>
            </>
          )}

          {/* Sign Out Button */}

          <button
            type="button"
            onClick={handleLogout}
            className="flex items-center gap-2 px-4 py-2 rounded-lg border border-light-green bg-cream text-primary-green text-sm font-medium hover:bg-beige cursor-pointer"
          >

            <LogOut size={16} />

            Sign Out

          </button>

        </div>

      </header>

      {/* Main Content */}

      <main className="max-w-2xl mx-auto p-4 sm:p-6 space-y-6">

        {/* Back to Shop Button */}

        {profile?.role === 'customer' && (

          <Link
            to="/shop"
            className="inline-flex items-center gap-2 border border-light-green bg-cream text-primary-green px-4 py-2.5 rounded-lg font-medium text-sm hover:bg-light-green transition"
          >

            <ArrowLeft size={18} />

            Back to Shop

          </Link>

        )}

        {/* Page Heading */}

        <div>

          <h1 className="text-3xl font-bold text-primary-green">

            My Profile

          </h1>

          <p className="text-secondary-green mt-1">
            Manage your personal details and account security.
          </p>

        </div>

        {/* Profile Card */}

        {/* Personal Details Section */}
        <section className="bg-cream border border-light-green rounded-2xl p-6 space-y-6 shadow-sm">
          <div className="flex flex-wrap items-center gap-4 pb-5 border-b border-light-green">

            {/* Profile Icon */}

            <div className="w-14 h-14 rounded-full bg-light-green flex items-center justify-center text-primary-green">

              <CircleUserRound size={32} />

            </div>

            <div>

              {/* Customer Name */}

              <h2 className="text-lg font-bold text-primary-green">

                {profile?.full_name}

              </h2>

              {/* Customer Email */}

              <p className="text-sm text-secondary-green">

                {profile?.email}

              </p>

              {/* Account Role and Status */}

              <div className="flex items-center gap-2 mt-1.5">

                <span className="text-xs px-2.5 py-0.5 rounded-full bg-light-green text-primary-green font-semibold capitalize">

                  {profile?.role?.replace('_', ' ')}

                </span>

                <span className="text-xs px-2.5 py-0.5 rounded-full bg-beige border border-light-green text-secondary-green">

                  {profile?.is_active
                    ? 'Active'
                    : 'Inactive'}

                </span>

              </div>

            </div>

          </div>

          {/* Profile Form */}

          <form
            onSubmit={handleSave}
            className="space-y-4"
          >

            {/* Full Name */}

            <div>

              <label
                htmlFor="profile-fullname"
                className="block text-sm font-semibold mb-1.5"
              >

                Full Name *

              </label>

              <input
                id="profile-fullname"
                type="text"
                required
                maxLength={120}
                value={fullName}
                onChange={(e) =>
                  setFullName(e.target.value)
                }
                disabled={saving}
                className={inputStyle}
              />

            </div>

            {/* Email Address */}

            <div>

              <label
                htmlFor="profile-email"
                className="block text-sm font-semibold mb-1.5"
              >

                Email Address

              </label>

              <input
                id="profile-email"
                type="email"
                value={profile?.email || ''}
                disabled
                className={`${inputStyle} opacity-70 cursor-not-allowed`}
              />

            </div>

            {/* Phone Number */}

            <div>

              <label
                htmlFor="profile-phone"
                className="block text-sm font-semibold mb-1.5"
              >

                Phone Number

              </label>

              <input
                id="profile-phone"
                type="tel"
                maxLength={20}
                placeholder="e.g. +91 98765 43210"
                value={phone}
                onChange={(e) =>
                  setPhone(e.target.value)
                }
                disabled={saving}
                className={inputStyle}
              />

            </div>

            {/* Error Message */}

            {error && (

              <div
                role="alert"
                className="bg-beige border border-primary-green/30 text-primary-green rounded-lg p-3 text-sm font-medium"
              >

                {error}

              </div>

            )}

            {/* Success Message */}

            {success && (

              <div
                role="status"
                className="bg-light-green text-primary-green rounded-lg p-3 text-sm font-medium flex items-center gap-2"
              >

                <CheckCircle2 size={18} />

                <span>{success}</span>

              </div>

            )}

            {/* Save Changes Button */}

            <div className="flex justify-end pt-2">

              <button
                type="submit"
                disabled={saving}
                className="flex items-center gap-2 bg-primary-green text-cream px-5 py-3 rounded-lg font-semibold hover:bg-secondary-green transition cursor-pointer disabled:opacity-50"
              >

                <Save size={18} />

                {saving
                  ? 'Saving...'
                  : 'Save Changes'}

              </button>

            </div>

          </form>
        </section>

        {/* Change Password Section */}
        <section
          id="security"
          className="bg-cream border border-light-green rounded-2xl p-6 space-y-5 shadow-sm"
        >
          <div className="flex items-center gap-3 pb-4 border-b border-light-green">
            <div className="w-11 h-11 rounded-xl bg-light-green flex items-center justify-center text-primary-green">
              <LockKeyhole size={22} />
            </div>
            <div>
              <h2 className="text-lg font-bold text-primary-green">
                Change Password
              </h2>
              <p className="text-xs text-secondary-green">
                Verify your current password before setting a new one.
              </p>
            </div>
          </div>

          <form onSubmit={handleChangePassword} className="space-y-4" noValidate>
            <div>
              <label
                htmlFor="profile-current-password"
                className="block text-sm font-semibold mb-1.5"
              >
                Current Password *
              </label>
              <div className="relative">
                <input
                  id="profile-current-password"
                  type={showCurrent ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  placeholder="Enter your current password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  disabled={changingPassword}
                  className={`${inputStyle} pr-12`}
                />
                <button
                  type="button"
                  onClick={() => setShowCurrent((prev) => !prev)}
                  aria-label={showCurrent ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-secondary-green hover:text-primary-green cursor-pointer"
                >
                  {showCurrent ? <EyeOff size={20} /> : <Eye size={20} />}
                </button>
              </div>
            </div>

            <div>
              <label
                htmlFor="profile-new-password"
                className="block text-sm font-semibold mb-1.5"
              >
                New Password *
              </label>
              <div className="relative">
                <input
                  id="profile-new-password"
                  type={showNew ? 'text' : 'password'}
                  autoComplete="new-password"
                  required
                  minLength={8}
                  placeholder="Create a strong new password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  disabled={changingPassword}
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
                htmlFor="profile-confirm-new-password"
                className="block text-sm font-semibold mb-1.5"
              >
                Confirm New Password *
              </label>
              <div className="relative">
                <input
                  id="profile-confirm-new-password"
                  type={showConfirm ? 'text' : 'password'}
                  autoComplete="new-password"
                  required
                  placeholder="Re-enter your new password"
                  value={confirmNewPassword}
                  onChange={(e) => setConfirmNewPassword(e.target.value)}
                  disabled={changingPassword}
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

            {passwordError && (
              <div
                role="alert"
                className="bg-beige border border-primary-green/30 text-primary-green rounded-lg p-3 text-sm font-medium"
              >
                {passwordError}
              </div>
            )}

            {passwordSuccess && (
              <div
                role="status"
                className="bg-light-green text-primary-green rounded-lg p-3 text-sm font-medium flex items-center gap-2"
              >
                <CheckCircle2 size={18} />
                <span>{passwordSuccess}</span>
              </div>
            )}

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                disabled={changingPassword}
                className="flex items-center gap-2 bg-primary-green text-cream px-5 py-3 rounded-lg font-semibold hover:bg-secondary-green transition cursor-pointer disabled:opacity-50"
              >
                <KeyRound size={18} />
                {changingPassword ? 'Updating...' : 'Update Password'}
              </button>
            </div>
          </form>
        </section>
      </main>

    </div>

  )
}

export default Profile