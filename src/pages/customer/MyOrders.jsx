import { useState } from 'react'
import { Link } from 'react-router-dom'

import {
  Package,
  ShoppingBag,
  Clock,
  ChevronRight,
  Search,
} from 'lucide-react'

import { useAuth } from '../../hooks/useAuth.js'

import {
  loadDemoOrders,
  formatMoney,
} from '../../data/customerDemoOrders.js'

function MyOrders() {
  const { user, session, profile } = useAuth()

  const accountId =
    user?.id ||
    session?.user?.id ||
    profile?.user_id ||
    profile?.id

  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('all')

  const orders = loadDemoOrders(accountId)

  const filteredOrders = orders.filter((order) => {
    const matchesSearch =
      order.orderNumber
        .toLowerCase()
        .includes(search.toLowerCase()) ||
      order.items.some((item) =>
        item.name
          .toLowerCase()
          .includes(search.toLowerCase())
      )

    const matchesStatus =
      status === 'all' ||
      order.status === status

    return matchesSearch && matchesStatus
  })

  const statusStyles = {
    pending: 'bg-yellow-100 text-yellow-800',

    confirmed: 'bg-blue-100 text-blue-800',

    processing: 'bg-light-green text-primary-green',

    packed: 'bg-purple-100 text-purple-800',

    out_for_delivery: 'bg-blue-100 text-blue-800',

    delivered: 'bg-green-100 text-green-800',

    cancelled: 'bg-red-100 text-red-800',
  }

  return (
    <div className="min-h-screen bg-beige text-primary-green">

      <div className="max-w-6xl mx-auto px-4 py-10">

        <h1 className="text-3xl font-bold">
          My Orders
        </h1>

        <p className="text-secondary-green mt-2">
          View your purchases and order status.
        </p>

        <div className="mt-4 text-sm bg-light-green/50 border border-light-green rounded-lg p-3">

          Only frontend test orders are displayed here.

        </div>

        {/* Search and Filter */}

        <div className="bg-cream border border-light-green rounded-xl p-5 mt-6 flex flex-col md:flex-row gap-4">

          <div className="relative flex-1">

            <Search
              size={20}
              className="absolute left-4 top-1/2 -translate-y-1/2 text-secondary-green"
            />

            <input
              type="text"
              value={search}
              onChange={(e) =>
                setSearch(e.target.value)
              }
              placeholder="Search order ID or product..."
              className="w-full bg-cream border border-light-green rounded-lg pl-12 pr-4 py-3 outline-none focus:border-primary-green"
            />

          </div>

          <select
            value={status}
            onChange={(e) =>
              setStatus(e.target.value)
            }
            className="bg-cream border border-light-green rounded-lg px-4 py-3 outline-none"
          >

            <option value="all">All Orders</option>

            <option value="pending">Pending</option>

            <option value="confirmed">Confirmed</option>

            <option value="processing">Processing</option>

            <option value="packed">Packed</option>

            <option value="out_for_delivery">
              Out for Delivery
            </option>

            <option value="delivered">Delivered</option>

            <option value="cancelled">Cancelled</option>

          </select>

        </div>

        {/* Empty Orders */}

        {filteredOrders.length === 0 ? (

          <div className="bg-cream border border-light-green rounded-2xl mt-6 text-center py-16 px-5">

            <Package
              size={60}
              className="mx-auto text-secondary-green mb-5"
            />

            <h2 className="text-xl font-bold">
              No Orders Found
            </h2>

            <p className="text-secondary-green mt-2">
              {orders.length === 0
                ? 'Your orders will appear here.'
                : 'No orders match your search.'}
            </p>

            <Link
              to="/shop"
              className="inline-flex items-center gap-2 bg-primary-green text-white px-6 py-3 rounded-lg mt-6"
            >

              <ShoppingBag size={20} />
              Continue Shopping

            </Link>

          </div>

        ) : (

          <div className="space-y-5 mt-6">

            {filteredOrders.map((order) => (

              <div
                key={order.id}
                className="bg-cream border border-light-green rounded-2xl overflow-hidden"
              >

                {/* Order Header */}

                <div className="bg-light-green/40 border-b border-light-green p-5 flex flex-wrap justify-between items-center gap-4">

                  <div>

                    <h2 className="font-bold">
                      Order #{order.orderNumber}
                    </h2>

                    <p className="text-sm text-secondary-green flex items-center gap-2 mt-1">

                      <Clock size={15} />

                      {new Date(
                        order.createdAt
                      ).toLocaleString('en-IN')}

                    </p>

                  </div>

                  <span
                    className={`px-4 py-1 rounded-full text-sm capitalize ${
                      statusStyles[order.status] ||
                      'bg-light-green'
                    }`}
                  >

                    {order.status.replaceAll('_', ' ')}

                  </span>

                </div>

                {/* Products */}

                <div className="p-5">

                  {order.items.map((item, index) => (

                    <div
                      key={`${item.id}-${index}`}
                      className="flex items-center justify-between gap-4 py-3 border-b border-light-green"
                    >

                      <div className="flex items-center gap-4">

                        <div className="w-14 h-14 bg-light-green rounded-lg flex items-center justify-center">

                          <Package size={26} />

                        </div>

                        <div>

                          <h3 className="font-semibold">
                            {item.name}
                          </h3>

                          <p className="text-sm text-secondary-green">
                            Qty: {item.quantity}
                          </p>

                        </div>

                      </div>

                      <span className="font-semibold">

                        {formatMoney(
                          item.price * item.quantity
                        )}

                      </span>

                    </div>

                  ))}

                  <div className="flex flex-wrap justify-between items-center gap-4 mt-5">

                    <div>

                      <p className="text-sm text-secondary-green">
                        Total Amount
                      </p>

                      <p className="text-xl font-bold">
                        {formatMoney(order.totalPayable)}
                      </p>

                      <p className="text-xs text-secondary-green mt-1">
                        UPI · Test payment
                      </p>

                    </div>

                   <div className="flex flex-wrap items-center gap-3">

  <Link
    to={`/order-confirmation/${order.id}`}
    className="flex items-center justify-center gap-2 border border-primary-green text-primary-green px-5 py-3 rounded-lg hover:bg-light-green transition"
  >

    View Details

  </Link>

  <Link
    to={`/track-order/${order.id}`}
    className="flex items-center justify-center gap-2 bg-primary-green text-white px-5 py-3 rounded-lg hover:bg-secondary-green transition"
  >

    Track Order

    <ChevronRight size={18} />

  </Link>

</div>

                  </div>

                </div>

              </div>

            ))}

          </div>

        )}

      </div>

    </div>
  )
}

export default MyOrders