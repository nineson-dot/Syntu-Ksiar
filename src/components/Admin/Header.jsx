
import { Bell, CircleUserRound } from 'lucide-react'

function Header() {
  return (
    <header className="bg-cream border-b border-light-green px-6 py-5 flex items-center justify-between">

      <div>
        <h2 className="text-xl font-semibold">
          Admin Panel
        </h2>
        <p className="text-sm text-secondary-green">
          Manage your plant business
        </p>
      </div>

      <div className="flex items-center gap-5">
        <Bell size={22} />

        <div className="flex items-center gap-2">
          <CircleUserRound size={30} />
          <span className="font-medium">Admin</span>
        </div>
      </div>

    </header>
  )
}

export default Header
