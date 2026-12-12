import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  CheckCircle2,
  CircleUserRound,
  LayoutDashboard,
  LogOut,
  Save,
  Sprout,
} from 'lucide-react'
import { useAuth } from '../../hooks/useAuth.js'
import { authService } from '../../services/authService.js'

const inputStyle =
  'w-full border border-light-green rounded-lg px-4 py-3 bg-cream text-primary-green outline-none focus:border-primary-green'

function Profile() {
  const navigate = useNavigate()
  const { user, profile, isAdmin, setProfile, logout } = useAuth()

  const [fullName, setFullName] = useState(profile?.full_name || '')
  const [phone, setPhone] = useState(profile?.phone || '')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const handleSave = async (event) => {
    event.preventDefault()
    setError('')
    setSuccess('')

    if (!fullName.trim()) {
      setError('Full name cannot be empty.')
      return
    }

    setSaving(true)
    try {
      const updated = await authService.updateProfile(user.id, {
        fullName,
        phone,
      })
      setProfile(updated)
      setSuccess('Your profile has been updated.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update profile.')
    } finally {
      setSaving(false)
    }
  }

  const handleLogout = async () => {
    await logout()
    navigate('/login', { replace: true })
  }

  return (
    <div className="min-h-screen bg-beige">
      <header className="bg-cream border-b border-light-green px-6 py-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2.5 text-primary-green">
          <Sprout size={26} />
          <span className="text-xl font-bold">Syntu Ksiar</span>
        </div>

        <div className="flex items-center gap-3">
          {isAdmin && (
            <Link
              to="/admin"
              className="flex items-center gap-2 px-4 py-2 rounded-lg bg-light-green text-primary-green font-medium text-sm hover:opacity-90"
            >
              <LayoutDashboard size={16} />
              Admin Panel
            </Link>
          )}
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

      <main className="max-w-2xl mx-auto p-4 sm:p-6 space-y-6">
        <div>
          <h1 className="text-3xl font-bold text-primary-green">My Profile</h1>
          <p className="text-secondary-green mt-1">
            Manage your personal account details.
          </p>
        </div>

        <div className="bg-cream border border-light-green rounded-2xl p-6 space-y-6 shadow-sm">
          <div className="flex flex-wrap items-center gap-4 pb-5 border-b border-light-green">
            <div className="w-14 h-14 rounded-full bg-light-green flex items-center justify-center text-primary-green">
              <CircleUserRound size={32} />
            </div>
            <div>
              <h2 className="text-lg font-bold text-primary-green">
                {profile?.full_name}
              </h2>
              <p className="text-sm text-secondary-green">{profile?.email}</p>
              <div className="flex items-center gap-2 mt-1.5">
                <span className="text-xs px-2.5 py-0.5 rounded-full bg-light-green text-primary-green font-semibold capitalize">
                  {profile?.role?.replace('_', ' ')}
                </span>
                <span className="text-xs px-2.5 py-0.5 rounded-full bg-beige border border-light-green text-secondary-green">
                  {profile?.is_active ? 'Active' : 'Inactive'}
                </span>
              </div>
            </div>
          </div>

          <form onSubmit={handleSave} className="space-y-4">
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
                onChange={(e) => setFullName(e.target.value)}
                disabled={saving}
                className={inputStyle}
              />
            </div>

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
                onChange={(e) => setPhone(e.target.value)}
                disabled={saving}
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
                className="bg-light-green text-primary-green rounded-lg p-3 text-sm font-medium flex items-center gap-2"
              >
                <CheckCircle2 size={18} />
                <span>{success}</span>
              </div>
            )}

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                disabled={saving}
                className="flex items-center gap-2 bg-primary-green text-cream px-5 py-3 rounded-lg font-semibold hover:bg-secondary-green transition cursor-pointer disabled:opacity-50"
              >
                <Save size={18} />
                {saving ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      </main>
    </div>
  )
}

export default Profile
