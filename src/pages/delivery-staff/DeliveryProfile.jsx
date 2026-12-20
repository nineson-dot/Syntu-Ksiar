import { useState } from 'react'

import {
  UserRound,
  Mail,
  Phone,
  MapPin,
  ShieldCheck,
  Lock,
  Save,
  CircleCheck,
  Eye,
  EyeOff,
} from 'lucide-react'

import { useAuth } from '../../hooks/useAuth.js'

import { authService } from '../../services/authService.js'

// =========================================
// INPUT STYLE
// =========================================

const inputStyle =
  'w-full rounded-lg border border-light-green bg-cream px-4 py-3 text-primary-green outline-none focus:border-primary-green disabled:opacity-70'

// =========================================
// PASSWORD INPUT
// =========================================

function PasswordInput({
  id,
  label,
  value,
  onChange,
  disabled,
  autoComplete,
}) {

  const [showPassword, setShowPassword] =
    useState(false)

  return (

    <div>

      <label
        htmlFor={id}
        className="mb-2 block text-sm font-semibold"
      >

        {label}

      </label>

      <div className="relative">

        <input
          id={id}
          type={showPassword ? 'text' : 'password'}
          value={value}
          onChange={(e) =>
            onChange(e.target.value)
          }
          autoComplete={autoComplete}
          disabled={disabled}
          required
          className={`${inputStyle} pr-12`}
        />

        <button
          type="button"
          aria-label={
            showPassword
              ? 'Hide password'
              : 'Show password'
          }
          disabled={disabled}
          onClick={() =>
            setShowPassword((previous) => !previous)
          }
          className="absolute right-3 top-1/2 -translate-y-1/2 text-secondary-green"
        >

          {showPassword

            ? <EyeOff size={19} />

            : <Eye size={19} />}

        </button>

      </div>

    </div>

  )

}

// =========================================
// DELIVERY PROFILE FORM
// =========================================

function DeliveryProfileForm({
  preview,
  account,
  accountId,
  setProfile,
}) {

  // Personal Information

  const [fullName, setFullName] =
    useState(account.full_name || '')

  const [phone, setPhone] =
    useState(account.phone || '')

  const [saving, setSaving] =
    useState(false)

  const [profileError, setProfileError] =
    useState('')

  const [profileSuccess, setProfileSuccess] =
    useState('')

  // Password Information

  const [currentPassword, setCurrentPassword] =
    useState('')

  const [newPassword, setNewPassword] =
    useState('')

  const [confirmPassword, setConfirmPassword] =
    useState('')

  const [changingPassword, setChangingPassword] =
    useState(false)

  const [passwordError, setPasswordError] =
    useState('')

  const [passwordSuccess, setPasswordSuccess] =
    useState('')

  // =========================================
  // UPDATE PROFILE
  // =========================================

  async function handleSave(event) {

    event.preventDefault()

    if (preview || saving) return

    setProfileError('')

    setProfileSuccess('')

    if (!fullName.trim()) {

      setProfileError(
        'Full name cannot be empty.'
      )

      return

    }

    setSaving(true)

    try {

      const updated =
        await authService.updateProfile(
          accountId,
          {
            fullName,
            phone,
          }
        )

      setProfile(updated)

      setFullName(updated.full_name || '')

      setPhone(updated.phone || '')

      setProfileSuccess(
        'Your profile has been updated successfully.'
      )

    } catch (err) {

      setProfileError(
        err instanceof Error

          ? err.message

          : 'Unable to update profile.'
      )

    } finally {

      setSaving(false)

    }

  }

  // =========================================
  // CHANGE PASSWORD
  // =========================================

  async function handleChangePassword(event) {

    event.preventDefault()

    if (preview || changingPassword) return

    setPasswordError('')

    setPasswordSuccess('')

    if (!currentPassword) {

      setPasswordError(
        'Please enter your current password.'
      )

      return

    }

    if (newPassword.length < 8) {

      setPasswordError(
        'New password must contain at least 8 characters.'
      )

      return

    }

    if (currentPassword === newPassword) {

      setPasswordError(
        'Your new password must be different from your current password.'
      )

      return

    }

    if (newPassword !== confirmPassword) {

      setPasswordError(
        'New password and confirmation do not match.'
      )

      return

    }

    setChangingPassword(true)

    try {

      await authService.changePassword({

        accountId,

        currentPassword,

        newPassword,

      })

      setCurrentPassword('')

      setNewPassword('')

      setConfirmPassword('')

      setPasswordSuccess(
        'Your password has been changed successfully.'
      )

    } catch (err) {

      setPasswordError(
        err instanceof Error

          ? err.message

          : 'Unable to change password.'
      )

    } finally {

      setChangingPassword(false)

    }

  }

  return (

    <div className="mx-auto max-w-4xl space-y-6 text-primary-green">

      {/* Page Heading */}

      <div>

        <h1 className="text-2xl font-bold sm:text-3xl">

          My Profile

        </h1>

        <p className="mt-2 text-sm text-secondary-green">

          Manage your personal information and account security.

        </p>

      </div>

      {/* Preview Notice */}

      {preview && (

        <div className="rounded-xl border border-light-green bg-light-green p-4 text-sm">

          Preview mode. Profile editing and password changes
          will become available when delivery staff authentication
          is connected.

        </div>

      )}

      {/* ================================= */}
      {/* ACCOUNT INFORMATION */}
      {/* ================================= */}

      <section className="rounded-2xl border border-light-green bg-cream p-6">

        <div className="flex flex-wrap items-center gap-5">

          {/* Profile Avatar */}

          <div className="flex h-20 w-20 items-center justify-center overflow-hidden rounded-full bg-light-green">

            {account.avatar_url ? (
              <img
                src={account.avatar_url}
                alt={account.full_name || 'Delivery Staff'}
                className="h-full w-full object-cover"
              />
            ) : (
              <UserRound size={42} />
            )}

          </div>

          <div>

            <h2 className="text-2xl font-bold">

              {account.full_name || 'Delivery Staff'}

            </h2>

            <p className="mt-1 text-sm text-secondary-green">

              {account.email}

            </p>

            <div className="mt-3 flex flex-wrap items-center gap-2">

              <span className="rounded-full bg-light-green px-3 py-1 text-xs font-semibold">

                Delivery Staff

              </span>

              <span
                className={`rounded-full px-3 py-1 text-xs font-semibold ${
                  account.is_active

                    ? 'bg-green-100 text-green-800'

                    : 'bg-red-100 text-red-800'
                }`}
              >

                {account.is_active

                  ? 'Active'

                  : 'Inactive'}

              </span>

            </div>

          </div>

        </div>

      </section>

      {/* ================================= */}
      {/* PERSONAL INFORMATION */}
      {/* ================================= */}

      <section className="space-y-5 rounded-2xl border border-light-green bg-cream p-6">

        <div className="flex items-center gap-3 border-b border-light-green pb-4">

          <UserRound size={24} />

          <h2 className="text-xl font-bold">

            Personal Information

          </h2>

        </div>

        <form
          onSubmit={handleSave}
          className="space-y-5"
        >

          {/* Full Name */}

          <div>

            <label
              htmlFor="delivery-fullname"
              className="mb-2 block text-sm font-semibold"
            >

              Full Name

            </label>

            <input
              id="delivery-fullname"
              type="text"
              value={fullName}
              onChange={(e) =>
                setFullName(e.target.value)
              }
              maxLength={120}
              autoComplete="name"
              required
              disabled={preview || saving}
              className={inputStyle}
            />

          </div>

          {/* Email Address */}

          <div>

            <label
              htmlFor="delivery-email"
              className="mb-2 flex items-center gap-2 text-sm font-semibold"
            >

              <Mail size={16} />

              Email Address

            </label>

            <input
              id="delivery-email"
              type="email"
              value={account.email || ''}
              disabled
              className={`${inputStyle} cursor-not-allowed`}
            />

          </div>

          {/* Phone Number */}

          <div>

            <label
              htmlFor="delivery-phone"
              className="mb-2 flex items-center gap-2 text-sm font-semibold"
            >

              <Phone size={16} />

              Phone Number

            </label>

            <input
              id="delivery-phone"
              type="tel"
              value={phone}
              onChange={(e) =>
                setPhone(e.target.value)
              }
              placeholder="Enter your phone number"
              maxLength={20}
              autoComplete="tel"
              disabled={preview || saving}
              className={inputStyle}
            />

          </div>

          {/* Profile Error */}

          {profileError && (

            <p
              role="alert"
              className="rounded-lg bg-red-100 p-3 text-sm text-red-800"
            >

              {profileError}

            </p>

          )}

          {/* Profile Success */}

          {profileSuccess && (

            <div
              role="status"
              className="flex items-center gap-2 rounded-lg bg-green-100 p-3 text-sm text-green-800"
            >

              <CircleCheck size={18} />

              {profileSuccess}

            </div>

          )}

          <div className="flex justify-end">

            <button
              type="submit"
              disabled={preview || saving}
              className="inline-flex items-center gap-2 rounded-lg bg-primary-green px-5 py-3 font-semibold text-white hover:bg-secondary-green disabled:opacity-50"
            >

              <Save size={18} />

              {saving

                ? 'Saving...'

                : 'Save Changes'}

            </button>

          </div>

        </form>

      </section>

      {/* ================================= */}
      {/* DELIVERY INFORMATION */}
      {/* ================================= */}

      <section className="space-y-5 rounded-2xl border border-light-green bg-cream p-6">

        <div className="flex items-center gap-3 border-b border-light-green pb-4">

          <MapPin size={24} />

          <h2 className="text-xl font-bold">

            Delivery Information

          </h2>

        </div>

        <div>

          <p className="text-sm text-secondary-green">

            Assigned Delivery Area

          </p>

          <p className="mt-2 font-semibold">

            {preview

              ? 'Shillong, East Khasi Hills'

              : 'Managed by administrator'}

          </p>

        </div>

        <div className="border-t border-light-green pt-4">

          <p className="text-sm text-secondary-green">

            Account Role

          </p>

          <p className="mt-2 font-semibold">

            Delivery Staff

          </p>

        </div>

        <p className="text-xs text-secondary-green">

          Delivery assignments and account permissions
          are managed by the administrator.

        </p>

      </section>

      {/* ================================= */}
      {/* ACCOUNT SECURITY */}
      {/* ================================= */}

      <section className="space-y-5 rounded-2xl border border-light-green bg-cream p-6">

        <div className="flex items-center gap-3 border-b border-light-green pb-4">

          <ShieldCheck size={24} />

          <h2 className="text-xl font-bold">

            Account Security

          </h2>

        </div>

        <div>

          <h3 className="flex items-center gap-2 font-semibold">

            <Lock size={18} />

            Change Password

          </h3>

          <p className="mt-2 text-sm text-secondary-green">

            Update your account password. Your new password
            must contain at least 8 characters.

          </p>

        </div>

        <form
  onSubmit={handleChangePassword}
  className="space-y-5"
  noValidate
>

          <PasswordInput
            id="delivery-current-password"
            label="Current Password"
            value={currentPassword}
            onChange={setCurrentPassword}
            disabled={preview || changingPassword}
            autoComplete="current-password"
          />

          <PasswordInput
            id="delivery-new-password"
            label="New Password"
            value={newPassword}
            onChange={setNewPassword}
            disabled={preview || changingPassword}
            autoComplete="new-password"
          />

          <PasswordInput
            id="delivery-confirm-password"
            label="Confirm New Password"
            value={confirmPassword}
            onChange={setConfirmPassword}
            disabled={preview || changingPassword}
            autoComplete="new-password"
          />

          {/* Password Error */}

          {passwordError && (

            <p
              role="alert"
              className="rounded-lg bg-red-100 p-3 text-sm text-red-800"
            >

              {passwordError}

            </p>

          )}

          {/* Password Success */}

          {passwordSuccess && (

            <div
              role="status"
              className="flex items-center gap-2 rounded-lg bg-green-100 p-3 text-sm text-green-800"
            >

              <CircleCheck size={18} />

              {passwordSuccess}

            </div>

          )}

          {/* Change Password Button */}

          <div className="flex justify-end">

            <button
              type="submit"
              disabled={preview || changingPassword}
              className="inline-flex items-center gap-2 rounded-lg bg-primary-green px-5 py-3 font-semibold text-white hover:bg-secondary-green disabled:opacity-50"
            >

              <Lock size={18} />

              {changingPassword

                ? 'Updating Password...'

                : 'Change Password'}

            </button>

          </div>

        </form>

      </section>

    </div>

  )

}

// =========================================
// MAIN DELIVERY PROFILE COMPONENT
// =========================================

function DeliveryProfile({ preview = false }) {

  const {
    user,
    session,
    profile,
    loading,
    setProfile,
  } = useAuth()

  // Development Preview

  if (preview) {

    if (!import.meta.env.DEV) {
      return null
    }

    return (

      <DeliveryProfileForm
        key="preview-profile"
        preview
        account={{
          full_name: 'Preview Staff',
          email: 'preview@example.invalid',
          phone: '',
          is_active: true,
        }}
      />

    )

  }

  // Authenticated Account

  const accountId =
    user?.id || session?.user?.id

  if (loading) {

    return (

      <p className="py-10 text-center text-secondary-green">

        Loading profile...

      </p>

    )

  }

  if (
    !accountId ||
    !profile ||
    profile.id !== accountId ||
    profile.role !== 'delivery_staff' ||
    !profile.is_active
  ) {

    return (

      <div className="rounded-xl border border-light-green bg-cream p-8 text-center">

        <h2 className="text-xl font-bold">

          Profile Unavailable

        </h2>

        <p className="mt-3 text-secondary-green">

          Please contact the administrator.

        </p>

      </div>

    )

  }

  return (

    <DeliveryProfileForm
      key={accountId}
      preview={false}
      account={profile}
      accountId={accountId}
      setProfile={setProfile}
    />

  )

}

export default DeliveryProfile