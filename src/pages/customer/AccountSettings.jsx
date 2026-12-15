import { useState } from 'react'

import { Link } from 'react-router-dom'

import {
  Settings,
  ShieldCheck,
  LockKeyhole,
  Bell,
  UserCog,
  User,
  LogOut,
  Trash2,
  Save,
  CheckCircle,
  AlertCircle,
  ChevronRight,
} from 'lucide-react'

import { useAuth } from '../../hooks/useAuth.js'

import {
  loadCustomerPreferences,
  saveCustomerPreferences,
} from '../../data/customerPreferences.js'

// Reusable settings toggle

function PreferenceToggle({
  title,
  description,
  checked,
  onChange,
}) {
  return (
    <label className="flex items-center justify-between gap-5 py-5 cursor-pointer">

      <div>

        <h3 className="font-semibold">
          {title}
        </h3>

        <p className="text-sm text-secondary-green mt-1">
          {description}
        </p>

      </div>

      <div className="relative shrink-0">

        <input
          type="checkbox"
          checked={checked}
          onChange={(event) =>
            onChange(event.target.checked)
          }
          className="sr-only peer"
        />

        <div className="w-12 h-6 rounded-full bg-gray-300 peer-checked:bg-primary-green transition peer-focus-visible:ring-2 peer-focus-visible:ring-primary-green peer-focus-visible:ring-offset-2" />

        <div className="absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow-sm transition-transform peer-checked:translate-x-6" />

      </div>

    </label>
  )
}

// Main settings page

function AccountSettingsPage({ accountId }) {

  const [savedPreferences, setSavedPreferences] =
    useState(
      () => loadCustomerPreferences(accountId)
    )

  const [preferences, setPreferences] = useState(
    () => loadCustomerPreferences(accountId)
  )

  const [success, setSuccess] = useState('')

  const [error, setError] = useState('')

  // Check for unsaved changes

  const hasChanges =
    Object.keys(preferences).some(
      (key) =>
        preferences[key] !== savedPreferences[key]
    )

  // Update notification preference

  const handlePreferenceChange = (key, value) => {

    setSuccess('')
    setError('')

    setPreferences((previous) => ({
      ...previous,
      [key]: value,
    }))

  }

  // Save notification preferences

  const handleSave = (event) => {

    event.preventDefault()

    setSuccess('')
    setError('')

    try {

      const updated = saveCustomerPreferences(
        accountId,
        preferences
      )

      setPreferences(updated)
      setSavedPreferences(updated)

      setSuccess(
        'Your notification preferences have been saved.'
      )

    } catch (err) {

      setError(
        err instanceof Error
          ? err.message
          : 'Unable to save your preferences.'
      )

    }
  }

  // Discard unsaved changes

  const handleCancel = () => {

    setPreferences({ ...savedPreferences })

    setSuccess('')
    setError('')

  }

  return (
    <div className="max-w-5xl mx-auto text-primary-green">

      {/* Page heading */}

      <div className="mb-8">

        <div className="flex items-center gap-3">

          <div className="w-12 h-12 bg-light-green rounded-xl flex items-center justify-center">

            <Settings size={26} />

          </div>

          <h1 className="text-3xl font-bold">
            Account Settings
          </h1>

        </div>

        <p className="text-secondary-green mt-3">

          Manage your account security and preferences.

        </p>

      </div>

      {/* Account security */}

      <section className="bg-cream border border-light-green rounded-2xl p-6 mb-6">

        <div className="flex items-center gap-3 mb-5">

          <ShieldCheck size={25} />

          <h2 className="text-xl font-bold">
            Account Security
          </h2>

        </div>

        <div className="border-t border-light-green pt-5">

          <div className="flex flex-wrap items-center justify-between gap-4">

            <div className="flex items-center gap-4">

              <div className="bg-light-green w-12 h-12 rounded-xl flex items-center justify-center shrink-0">

                <LockKeyhole size={23} />

              </div>

              <div>

                <h3 className="font-semibold">
                  Change Password
                </h3>

                <p className="text-sm text-secondary-green mt-1">

                  Update your account password.

                </p>

              </div>

            </div>

            <Link
              to="/profile#security"
              className="inline-flex items-center gap-2 border border-light-green rounded-lg px-5 py-2.5 text-sm hover:bg-light-green transition"
            >

              Change Password

              <ChevronRight size={17} />

            </Link>

          </div>

          <p className="text-xs text-secondary-green mt-4">

            Update your password securely on your profile page.

          </p>

        </div>

      </section>

      {/* Notification preferences */}

      <section className="bg-cream border border-light-green rounded-2xl p-6 mb-6">

        <div className="flex items-center gap-3 mb-3">

          <Bell size={25} />

          <h2 className="text-xl font-bold">

            Notification Preferences

          </h2>

        </div>

        <p className="text-sm text-secondary-green mb-5">

          Choose which optional email updates you
          would like to receive.

        </p>

        <form onSubmit={handleSave}>

          <div className="border-t border-light-green divide-y divide-light-green">

            <PreferenceToggle
              title="Order Updates"
              description="Receive email updates about order progress and delivery."
              checked={preferences.orderUpdates}
              onChange={(value) =>
                handlePreferenceChange(
                  'orderUpdates',
                  value
                )
              }
            />

            <PreferenceToggle
              title="Payment Updates"
              description="Receive optional email updates about payments and refunds."
              checked={preferences.paymentUpdates}
              onChange={(value) =>
                handlePreferenceChange(
                  'paymentUpdates',
                  value
                )
              }
            />

            <PreferenceToggle
              title="Promotional Offers"
              description="Receive information about discounts, new plants and special offers."
              checked={preferences.promotionalOffers}
              onChange={(value) =>
                handlePreferenceChange(
                  'promotionalOffers',
                  value
                )
              }
            />

          </div>

          {/* Development notice */}

          <div className="bg-light-green/30 rounded-lg p-4 mt-3 flex items-start gap-3">

            <AlertCircle
              size={19}
              className="shrink-0"
            />

            <p className="text-sm text-secondary-green">

              Preferences are saved on this device.
              Email notifications are not connected yet.
              Your existing in-app order notifications
              will remain available.

            </p>

          </div>

          {/* Success message */}

          {success && (

            <div
              role="status"
              className="bg-green-100 border border-green-200 text-green-700 rounded-lg p-3 mt-5 flex items-center gap-2 text-sm"
            >

              <CheckCircle size={19} />

              {success}

            </div>

          )}

          {/* Error message */}

          {error && (

            <div
              role="alert"
              className="bg-red-100 border border-red-200 text-red-700 rounded-lg p-3 mt-5 text-sm"
            >

              {error}

            </div>

          )}

          {/* Save and cancel buttons */}

          <div className="flex flex-wrap justify-end gap-3 mt-6">

            <button
              type="button"
              onClick={handleCancel}
              disabled={!hasChanges}
              className="border border-light-green rounded-lg px-5 py-3 hover:bg-beige transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >

              Cancel

            </button>

            <button
              type="submit"
              disabled={!hasChanges}
              className="inline-flex items-center justify-center gap-2 bg-primary-green text-white rounded-lg px-6 py-3 hover:bg-secondary-green transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >

              <Save size={18} />

              Save Changes

            </button>

          </div>

        </form>

      </section>

      {/* Account management */}

      <section className="bg-cream border border-light-green rounded-2xl p-6">

        <div className="flex items-center gap-3 mb-5">

          <UserCog size={25} />

          <h2 className="text-xl font-bold">
            Account Management
          </h2>

        </div>

        <div className="border-t border-light-green divide-y divide-light-green">

          {/* My profile */}

          <div className="flex flex-wrap items-center justify-between gap-4 py-5">

            <div className="flex items-center gap-4">

              <div className="w-12 h-12 bg-light-green rounded-xl flex items-center justify-center shrink-0">

                <User size={23} />

              </div>

              <div>

                <h3 className="font-semibold">
                  My Profile
                </h3>

                <p className="text-sm text-secondary-green mt-1">

                  Manage your personal and contact details.

                </p>

              </div>

            </div>

            <Link
              to="/profile"
              className="inline-flex items-center gap-2 border border-light-green rounded-lg px-5 py-2.5 text-sm hover:bg-light-green transition"
            >

              View Profile

              <ChevronRight size={17} />

            </Link>

          </div>

          {/* Sign out through existing profile page */}

          <div className="flex flex-wrap items-center justify-between gap-4 py-5">

            <div className="flex items-center gap-4">

              <div className="w-12 h-12 bg-light-green rounded-xl flex items-center justify-center shrink-0">

                <LogOut size={23} />

              </div>

              <div>

                <h3 className="font-semibold">
                  Sign Out
                </h3>

                <p className="text-sm text-secondary-green mt-1">

                  Access your existing sign-out option
                  on the profile page.

                </p>

              </div>

            </div>

            <Link
              to="/profile"
              className="inline-flex items-center gap-2 border border-light-green rounded-lg px-5 py-2.5 text-sm hover:bg-light-green transition"
            >

              Go to Profile

            </Link>

          </div>

          {/* Delete account */}

          <div className="flex flex-wrap items-center justify-between gap-4 pt-5">

            <div className="flex items-center gap-4">

              <div className="bg-red-100 text-red-700 w-12 h-12 rounded-xl flex items-center justify-center shrink-0">

                <Trash2 size={23} />

              </div>

              <div>

                <h3 className="font-semibold text-red-700">
                  Delete Account
                </h3>

                <p className="text-sm text-secondary-green mt-1">

                  Request permanent deletion of
                  your customer account.

                </p>

              </div>

            </div>

            <button
              type="button"
              disabled
              className="text-red-700 border border-red-200 rounded-lg px-5 py-2.5 text-sm opacity-50 cursor-not-allowed"
            >

              Delete Account

            </button>

          </div>

        </div>

        <p className="text-xs text-secondary-green mt-5">

          Account deletion will be enabled after
          secure backend integration.

        </p>

      </section>

    </div>
  )
}

function AccountSettings() {

  const { user, session, profile } = useAuth()

  const accountId =
    user?.id ||
    session?.user?.id ||
    profile?.user_id ||
    profile?.id

  if (!accountId) {
    return (

      <div className="text-center py-16 text-primary-green">

        Unable to identify your account.
        Please sign in again.

      </div>

    )
  }

  return (
    <AccountSettingsPage
      key={accountId}
      accountId={accountId}
    />
  )
}

export default AccountSettings