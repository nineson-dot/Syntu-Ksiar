import { Outlet } from 'react-router-dom'
import Sidebar from '../components/Admin/Sidebar.jsx'
import Header from '../components/Admin/Header.jsx'

function AdminLayout() {
  return (
    <div className="flex min-h-screen bg-beige">
      <Sidebar />

      <div className="flex-1 min-w-0">
        <Header />

        <main className="p-6">
          <Outlet />
        </main>
      </div>
    </div>
  )
}

export default AdminLayout