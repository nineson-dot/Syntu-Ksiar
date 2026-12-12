
import {
  IndianRupee,
  ShoppingBag,
  Sprout,
  Users,
} from 'lucide-react'

const stats = [
  { title: 'Total Revenue', value: '₹0', icon: IndianRupee },
  { title: 'Total Orders', value: '0', icon: ShoppingBag },
  { title: 'Total Products', value: '0', icon: Sprout },
  { title: 'Total Customers', value: '0', icon: Users },
]

function Dashboard() {
  return (
    <div>

      <h1 className="text-3xl font-bold">
        Dashboard
      </h1>

      <p className="text-secondary-green mt-2 mb-6">
        Welcome back! Here is your business overview.
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">

        {stats.map(({ title, value, icon: Icon }) => (
          <div
            key={title}
            className="bg-cream rounded-xl border border-light-green p-5 shadow-sm"
          >
            <div className="flex items-center justify-between">
              <p className="text-sm text-secondary-green">
                {title}
              </p>

              <div className="bg-light-green p-3 rounded-lg">
                <Icon size={22} />
              </div>
            </div>

            <h2 className="text-3xl font-bold mt-4">
              {value}
            </h2>
          </div>
        ))}

      </div>
    </div>
  )
}

export default Dashboard
