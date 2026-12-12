import { Link, useNavigate } from 'react-router-dom'
import { Bell, CircleUserRound, LogOut } from 'lucide-react'
import { useAuth } from '../../hooks/useAuth.js'

function Header() {
  const navigate = useNavigate()
  const { profile, logout } = useAuth()

  const handleLogout = async () => {
    await logout()
    navigate('/admin/login', { replace: true })
  }

  return (
    <header className="bg-cream border-b border-light-green px-6 py-5 flex items-center justify-between">
      <div>
        <h2 className="text-xl font-semibold">Admin Panel</h2>
        <p className="text-sm text-secondary-green">
          Manage your plant business
        </p>
      </div>

      <div className="flex items-center gap-5">
        <Bell size={22} />

        <Link
          to="/admin/profile"
          className="flex items-center gap-2 hover:opacity-80 transition"
          title="Admin Profile"
        >
          <CircleUserRound size={30} />
          <span className="font-medium">{profile?.full_name || 'Admin'}</span>
        </Link>

        <button
          type="button"
          onClick={handleLogout}
          title="Sign out"
          aria-label="Sign out"
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-light-green bg-beige text-sm font-medium hover:bg-light-green transition cursor-pointer"
        >
          <LogOut size={16} />
          <span className="hidden sm:inline">Sign Out</span>
        </button>
      </div>
    </header>
  )
}

export default Header
