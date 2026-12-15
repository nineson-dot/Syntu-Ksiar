import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Package,
  ShoppingBag,
  Clock,
  ChevronRight,
  Search,
  Sprout,
  AlertCircle,
  FileText,
} from 'lucide-react'
import { useAuth } from '../../hooks/useAuth.js'
import {
  orderService,
  ORDER_STATUS_LABELS,
  PAYMENT_STATUS_LABELS,
} from '../../services/orderService.js'

function formatMoney(value) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(Number(value || 0))
}

const statusStyles = {
  pending: 'bg-yellow-100 text-yellow-800',
  confirmed: 'bg-blue-100 text-blue-800',
  processing: 'bg-light-green text-primary-green',
  ready_for_dispatch: 'bg-purple-100 text-purple-800',
  out_for_delivery: 'bg-cyan-100 text-cyan-800',
  delivered: 'bg-green-100 text-green-800',
  cancelled: 'bg-red-100 text-red-800',
}

const paymentStyles = {
  paid: 'bg-green-100 text-green-800',
  pending: 'bg-amber-100 text-amber-800',
  failed: 'bg-red-100 text-red-700',
  refunded: 'bg-gray-100 text-gray-700',
}

function MyOrders() {
  const { user } = useAuth()

  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('all')

  useEffect(() => {
    let active = true
    async function loadOrders() {
      if (!user?.id) {
        if (active) setLoading(false)
        return
      }
      try {
        const data = await orderService.listMyOrders(user.id)
        if (active) {
          setOrders(data)
          setError('')
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error ? err.message : 'Unable to load your orders.'
          )
        }
      } finally {
        if (active) setLoading(false)
      }
    }
    loadOrders()
    return () => {
      active = false
    }
  }, [user?.id])

  const filteredOrders = orders.filter((order) => {
    const query = search.trim().toLowerCase()
    const matchesSearch =
      !query ||
      order.order_number.toLowerCase().includes(query) ||
      order.items.some((item) =>
        item.product_name.toLowerCase().includes(query)
      )

    const matchesStatus = status === 'all' || order.status === status
    return matchesSearch && matchesStatus
  })

  return (
    <div className="min-h-screen bg-beige text-primary-green">
      <div className="max-w-6xl mx-auto px-4 py-10">
        <h1 className="text-3xl font-bold">My Orders</h1>
        <p className="text-secondary-green mt-2">
          View your purchases, payment status, receipts and delivery progress.
        </p>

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
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search order number or product..."
              className="w-full bg-cream border border-light-green rounded-lg pl-12 pr-4 py-3 outline-none focus:border-primary-green"
            />
          </div>

          <select
            aria-label="Filter by order status"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="bg-cream border border-light-green rounded-lg px-4 py-3 outline-none"
          >
            <option value="all">All Orders</option>
            {Object.entries(ORDER_STATUS_LABELS).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </div>

        {/* Loading */}
        {loading && (
          <div className="py-20 text-center">
            <Sprout size={45} className="mx-auto animate-pulse mb-4" />
            <p className="text-secondary-green">Loading your orders...</p>
          </div>
        )}

        {/* Error */}
        {!loading && error && (
          <div
            role="alert"
            className="bg-cream border border-red-200 text-red-700 rounded-xl p-6 mt-6 flex items-center gap-3"
          >
            <AlertCircle size={22} className="shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Empty Orders */}
        {!loading && !error && filteredOrders.length === 0 && (
          <div className="bg-cream border border-light-green rounded-2xl mt-6 text-center py-16 px-5">
            <Package size={60} className="mx-auto text-secondary-green mb-5" />
            <h2 className="text-xl font-bold">No Orders Found</h2>
            <p className="text-secondary-green mt-2">
              {orders.length === 0
                ? 'Your placed orders will appear here.'
                : 'No orders match your search or filter.'}
            </p>
            <Link
              to="/shop"
              className="inline-flex items-center gap-2 bg-primary-green text-white px-6 py-3 rounded-lg mt-6 hover:bg-secondary-green transition"
            >
              <ShoppingBag size={20} />
              Continue Shopping
            </Link>
          </div>
        )}

        {/* Orders List */}
        {!loading && !error && filteredOrders.length > 0 && (
          <div className="space-y-5 mt-6">
            {filteredOrders.map((order) => {
              const payStatus = order.latestPayment?.payment_status || 'pending'

              return (
                <div
                  key={order.id}
                  className="bg-cream border border-light-green rounded-2xl overflow-hidden"
                >
                  {/* Order Header */}
                  <div className="bg-light-green/40 border-b border-light-green p-5 flex flex-wrap justify-between items-center gap-4">
                    <div>
                      <h2 className="font-bold">Order {order.order_number}</h2>
                      <p className="text-sm text-secondary-green flex items-center gap-2 mt-1">
                        <Clock size={15} />
                        {new Date(order.created_at).toLocaleString('en-IN', {
                          dateStyle: 'medium',
                          timeStyle: 'short',
                        })}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`px-3.5 py-1 rounded-full text-xs font-semibold ${
                          paymentStyles[payStatus] || 'bg-beige'
                        }`}
                      >
                        {PAYMENT_STATUS_LABELS[payStatus] || payStatus}
                      </span>

                      <span
                        className={`px-3.5 py-1 rounded-full text-xs font-semibold ${
                          statusStyles[order.status] || 'bg-light-green'
                        }`}
                      >
                        {ORDER_STATUS_LABELS[order.status] || order.status}
                      </span>
                    </div>
                  </div>

                  {/* Products */}
                  <div className="p-5">
                    {order.items.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between gap-4 py-3 border-b border-light-green last:border-b-0"
                      >
                        <div className="flex items-center gap-4 min-w-0">
                          <div className="w-14 h-14 bg-light-green rounded-lg overflow-hidden shrink-0 flex items-center justify-center">
                            {item.product_image_url ? (
                              <img
                                src={item.product_image_url}
                                alt={item.product_name}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <Package size={24} />
                            )}
                          </div>

                          <div className="min-w-0">
                            <h3 className="font-semibold truncate">
                              {item.product_name}
                            </h3>
                            <p className="text-sm text-secondary-green">
                              Qty: {item.quantity} ×{' '}
                              {formatMoney(item.unit_price)}
                            </p>
                          </div>
                        </div>

                        <p className="font-semibold whitespace-nowrap">
                          {formatMoney(item.line_total)}
                        </p>
                      </div>
                    ))}

                    {/* Order Footer */}
                    <div className="pt-4 mt-2 border-t border-light-green flex flex-wrap items-center justify-between gap-4">
                      <div>
                        <p className="text-xs text-secondary-green">
                          Total Amount
                        </p>
                        <p className="text-xl font-bold">
                          {formatMoney(order.total_amount)}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-3">
                        <Link
                          to={`/order-confirmation/${encodeURIComponent(order.id)}`}
                          className="inline-flex items-center gap-1.5 border border-light-green bg-beige px-4 py-2.5 rounded-lg text-sm font-medium hover:bg-light-green transition"
                        >
                          <FileText size={16} />
                          View Receipt
                        </Link>

                        <Link
                          to={`/track-order/${encodeURIComponent(order.id)}`}
                          className="inline-flex items-center gap-1.5 bg-primary-green text-cream px-4 py-2.5 rounded-lg text-sm font-semibold hover:bg-secondary-green transition"
                        >
                          Track Order
                          <ChevronRight size={17} />
                        </Link>
                      </div>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}

export default MyOrders
