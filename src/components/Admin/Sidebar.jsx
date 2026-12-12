
import {
  Sprout,
  LayoutDashboard,
  Layers,
  ShoppingBag,
  Users,
  Truck,
  CreditCard,
  ChartNoAxesColumn,
  Settings,
} from 'lucide-react'
import { NavLink } from 'react-router-dom'

const menuItems = [
  { name: 'Dashboard', icon: LayoutDashboard, path: '/admin' },
  { name: 'Categories', icon: Layers, path: '/admin/categories' },
  { name: 'Products', icon: Sprout, path: '/admin/products' },
  { name: 'Orders', icon: ShoppingBag, path: '/admin/orders' },
  { name: 'Customers', icon: Users, path: '/admin/customers' },
  { name: 'Delivery Staff', icon: Truck, path: '/admin/delivery-staff' },
  { name: 'Payments', icon: CreditCard, path: '/admin/payments' },
  { name: 'Reports', icon: ChartNoAxesColumn, path: '/admin/reports' },
  { name: 'Settings', icon: Settings, path: '/admin/settings' },
]

function Sidebar() {
  return (
    <aside className="w-64 min-h-screen bg-primary-green text-white p-5 shrink-0">

      <div className="flex items-center gap-3 mb-10">
        <Sprout size={32} />

        <div>
          <h1 className="text-xl font-bold">
            Syntu Ksiar
          </h1>
          <p className="text-xs text-light-green">
            ADMIN PANEL
          </p>
        </div>
      </div>

      <nav className="space-y-2">
        {menuItems.map(({ name, icon: Icon, path }) => (
          <NavLink
            key={path}
            to={path}
            end={path === '/admin'}
            className={({ isActive }) =>
              `flex items-center gap-3 px-4 py-3 rounded-lg transition ${
                isActive
                  ? 'bg-secondary-green'
                  : 'hover:bg-secondary-green/40'
              }`
            }
          >
            <Icon size={20} />
            {name}
          </NavLink>
        ))}
      </nav>

    </aside>
  )
}

export default Sidebar
