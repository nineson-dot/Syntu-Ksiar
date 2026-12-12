import { useState } from 'react'
import { CheckCircle2, CircleUserRound, Save } from 'lucide-react'
import { useAuth } from '../../hooks/useAuth.js'
import { authService } from '../../services/authService.js'

const inputStyle =
  'w-full border border-light-green rounded-lg px-4 py-3 bg-cream text-primary-green outline-none focus:border-primary-green'

function AdminProfile() {
  const { user, profile, setProfile } = useAuth()

  const [fullName, setFullName] = useState(profile?.full_name || '')
  const [phone, setPhone] = useState(profile?.phone || '')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const handleSubmit = async (event) => {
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
      setSuccess('Administrator profile updated.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update profile.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-3xl font-bold text-primary-green">Admin Profile</h1>
        <p className="mt-2 text-secondary-green">
          View and update your administrator account details.
        </p>
      </div>

      <div className="bg-cream border border-light-green rounded-xl p-6 space-y-6">
        <div className="flex items-center gap-4 pb-5 border-b border-light-green">
          <div className="w-14 h-14 rounded-full bg-light-green flex items-center justify-center text-primary-green">
            <CircleUserRound size={32} />
          </div>
          <div>
            <h2 className="text-lg font-bold text-primary-green">
              {profile?.full_name}
            </h2>
            <p className="text-sm text-secondary-green">{profile?.email}</p>
            <span className="inline-block mt-1 text-xs px-2.5 py-0.5 rounded-full bg-light-green text-primary-green font-semibold uppercase">
              {profile?.role}
            </span>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="admin-profile-name"
              className="block text-sm font-semibold mb-1.5"
            >
              Full Name *
            </label>
            <input
              id="admin-profile-name"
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
              htmlFor="admin-profile-email"
              className="block text-sm font-semibold mb-1.5"
            >
              Email Address
            </label>
            <input
              id="admin-profile-email"
              type="email"
              value={profile?.email || ''}
              disabled
              className={`${inputStyle} opacity-70 cursor-not-allowed`}
            />
          </div>

          <div>
            <label
              htmlFor="admin-profile-phone"
              className="block text-sm font-semibold mb-1.5"
            >
              Phone Number
            </label>
            <input
              id="admin-profile-phone"
              type="tel"
              maxLength={20}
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
    </div>
  )
}

export default AdminProfile
