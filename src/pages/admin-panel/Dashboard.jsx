import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'

import {
  IndianRupee,
  ShoppingBag,
  Sprout,
  Users,
  Clock,
  AlertTriangle,
  Truck,
  Wallet,
  Store,
  RefreshCw,
  ArrowRight,
  ChartNoAxesColumn,
  Package,
  CreditCard,
} from 'lucide-react'

import { dashboardService } from '../../services/dashboardService.js'
import { getPaymentMethodLabel } from '../../services/storeSettingsService.js'

const ORDER_STATUS = {
  pending: 'Pending',
  confirmed: 'Confirmed',
  processing: 'Processing',
  ready_for_dispatch: 'Ready for Dispatch',
  out_for_delivery: 'Out for Delivery',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
}

const PAYMENT_STATUS = {
  pending: 'Pending',
  paid: 'Paid',
  failed: 'Failed',
  refunded: 'Refunded',
}

const cardStyle =
  'rounded-xl border border-light-green bg-cream p-5 shadow-sm'

function money(value) {
  return Number(value || 0).toLocaleString('en-IN', {
    style: 'currency',
    currency: 'INR',
  })
}

function formatDate(value) {
  if (!value) return 'Not recorded'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Not recorded'
  return date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

function StatCard({ title, value, icon: Icon, path, description }) {
  return (
    <Link
      to={path}
      className={`${cardStyle} block transition hover:border-secondary-green hover:shadow-md`}
    >
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-secondary-green">{title}</p>
        <div className="rounded-lg bg-light-green p-3 text-primary-green">
          <Icon size={22} />
        </div>
      </div>

      <h2 className="mt-4 text-2xl font-bold text-primary-green xl:text-3xl">
        {value}
      </h2>

      <p className="mt-2 text-xs text-secondary-green">{description}</p>
    </Link>
  )
}

function StatusBadge({ status, payment = false }) {
  const labels = payment ? PAYMENT_STATUS : ORDER_STATUS

  const style = ['paid', 'delivered'].includes(status)
    ? 'bg-green-100 text-green-800'
    : ['failed', 'cancelled'].includes(status)
      ? 'bg-red-100 text-red-800'
      : status === 'pending'
        ? 'bg-amber-100 text-amber-800'
        : 'bg-light-green text-primary-green'

  return (
    <span
      className={`inline-flex whitespace-nowrap rounded-full px-3 py-1 text-xs font-medium ${style}`}
    >
      {labels[status] || status || 'Unknown'}
    </span>
  )
}

function SectionHeader({ title, icon: Icon, path, linkText = 'View All' }) {
  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
      <h2 className="flex items-center gap-2 text-lg font-bold">
        <Icon size={21} />
        {title}
      </h2>

      {path && (
        <Link
          to={path}
          className="inline-flex items-center gap-1 text-sm font-medium text-primary-green hover:underline"
        >
          {linkText}
          <ArrowRight size={16} />
        </Link>
      )}
    </div>
  )
}

function Dashboard() {
  const [summary, setSummary] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [refreshVersion, setRefreshVersion] = useState(0)

  useEffect(() => {
    let active = true

    async function loadDashboard() {
      setLoading(true)
      try {
        const data = await dashboardService.getAdminDashboardSummary()
        if (active) {
          setSummary(data)
          setError('')
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : 'Unable to load dashboard data.'
          )
        }
      } finally {
        if (active) {
          setLoading(false)
        }
      }
    }

    loadDashboard()

    return () => {
      active = false
    }
  }, [refreshVersion])

  function refreshDashboard() {
    setRefreshVersion((previous) => previous + 1)
  }

  const metrics = summary?.metrics
  const settings = summary?.settings
  const salesOverview = summary?.salesOverview || []
  const orderStatistics = summary?.orderStatusBreakdown || []
  const recentOrders = summary?.recentOrders || []
  const recentPayments = summary?.recentPayments || []
  const lowStockProducts = summary?.lowStockProducts || []

  const maximumSales = Math.max(
    1,
    ...salesOverview.map((item) => item.sales)
  )
  const weeklySales = salesOverview.reduce((sum, item) => sum + item.sales, 0)

  const enabledPaymentMethods = settings?.enabled_payment_methods || []
  const checkoutAvailable =
    Boolean(settings?.is_store_open) && enabledPaymentMethods.length > 0

  const statistics = [
    {
      title: 'Total Revenue',
      value: loading && !metrics ? '—' : money(metrics?.totalRevenue),
      icon: IndianRupee,
      path: '/admin/reports',
      description: 'Paid non-cancelled orders',
    },
    {
      title: 'Total Orders',
      value: loading && !metrics ? '—' : (metrics?.totalOrders ?? 0),
      icon: ShoppingBag,
      path: '/admin/orders',
      description: 'All orders in database',
    },
    {
      title: 'Pending Orders',
      value: loading && !metrics ? '—' : (metrics?.pendingOrders ?? 0),
      icon: Clock,
      path: '/admin/orders',
      description: 'Awaiting confirmation',
    },
    {
      title: 'Unpaid Payments',
      value: loading && !metrics ? '—' : (metrics?.unpaidPayments ?? 0),
      icon: Wallet,
      path: '/admin/payments',
      description: 'Active orders with pending/failed payment',
    },
    {
      title: 'Total Products',
      value: loading && !metrics ? '—' : (metrics?.totalProducts ?? 0),
      icon: Sprout,
      path: '/admin/products',
      description: 'Catalog products in database',
    },
    {
      title: 'Active Customers',
      value: loading && !metrics ? '—' : (metrics?.activeCustomers ?? 0),
      icon: Users,
      path: '/admin/customers',
      description: `${metrics?.totalCustomers ?? 0} total registered`,
    },
    {
      title: 'Active Delivery Staff',
      value: loading && !metrics ? '—' : (metrics?.activeDeliveryStaff ?? 0),
      icon: Truck,
      path: '/admin/delivery-staff',
      description: `${metrics?.availableDeliveryStaff ?? 0} available now`,
    },
    {
      title: 'Low Stock Products',
      value: loading && !metrics ? '—' : (metrics?.lowStockCount ?? 0),
      icon: AlertTriangle,
      path: '/admin/products',
      description: 'Products requiring restocking',
    },
  ]

  return (
    <div className="space-y-6 text-primary-green">
      {/* Page Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Dashboard</h1>
          <p className="mt-2 text-secondary-green">
            Welcome back! Here is your live business overview.
          </p>
        </div>

        <button
          type="button"
          onClick={refreshDashboard}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-lg border border-light-green bg-cream px-4 py-3 hover:bg-light-green disabled:opacity-50"
        >
          <RefreshCw size={18} className={loading ? 'animate-spin' : ''} />
          {loading ? 'Loading...' : 'Refresh Dashboard'}
        </button>
      </div>

      {/* Error Alert */}
      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
        >
          Unable to load dashboard data: {error}
        </div>
      )}

      {/* Store Status */}
      {settings && (
        <div className={`${cardStyle} flex flex-wrap items-center justify-between gap-4`}>
          <div className="flex items-center gap-4">
            <div className="rounded-xl bg-light-green p-3">
              <Store size={28} />
            </div>

            <div>
              <h2 className="font-bold">{settings.store_name}</h2>
              <p className="mt-1 text-sm text-secondary-green">
                Live store availability and checkout configuration
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <span
              className={`rounded-full px-3 py-1.5 text-sm font-medium ${
                settings.is_store_open
                  ? 'bg-green-100 text-green-800'
                  : 'bg-red-100 text-red-800'
              }`}
            >
              Store: {settings.is_store_open ? 'Open' : 'Closed'}
            </span>

            <span
              className={`rounded-full px-3 py-1.5 text-sm font-medium ${
                enabledPaymentMethods.length > 0
                  ? 'bg-green-100 text-green-800'
                  : 'bg-red-100 text-red-800'
              }`}
            >
              Payments: {enabledPaymentMethods.length} Enabled
            </span>

            <Link
              to="/admin/settings"
              className="text-sm font-semibold hover:underline"
            >
              Manage Settings
            </Link>
          </div>
        </div>
      )}

      {settings && !checkoutAvailable && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          Store checkout is currently unavailable because the store is closed or no payment methods are enabled.
        </div>
      )}

      {/* Statistics Cards */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {statistics.map((item) => (
          <StatCard key={item.title} {...item} />
        ))}
      </div>

      {/* Important Business Alerts */}
      {metrics &&
        (metrics.awaitingRefundCount > 0 || metrics.outOfStockCount > 0) && (
          <div className="grid gap-3 md:grid-cols-2">
            {metrics.outOfStockCount > 0 && (
              <Link
                to="/admin/products"
                className="flex items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-amber-900"
              >
                <AlertTriangle size={22} className="shrink-0" />
                <span className="text-sm font-medium">
                  {metrics.outOfStockCount} product(s) are out of stock.
                </span>
                <ArrowRight size={17} className="ml-auto shrink-0" />
              </Link>
            )}

            {metrics.awaitingRefundCount > 0 && (
              <Link
                to="/admin/payments"
                className="flex items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-amber-900"
              >
                <Wallet size={22} className="shrink-0" />
                <span className="text-sm font-medium">
                  {metrics.awaitingRefundCount} cancelled paid order(s) require refund review.
                </span>
                <ArrowRight size={17} className="ml-auto shrink-0" />
              </Link>
            )}
          </div>
        )}

      {/* Dashboard Charts */}
      <div className="grid gap-5 xl:grid-cols-2">
        {/* Sales Overview Chart */}
        <section className={cardStyle}>
          <SectionHeader
            title="Revenue Overview"
            icon={ChartNoAxesColumn}
            path="/admin/reports"
            linkText="View Reports"
          />

          <p className="text-sm text-secondary-green">Last 7 days</p>
          <h3 className="mt-2 text-2xl font-bold">{money(weeklySales)}</h3>

          {weeklySales === 0 && (
            <p className="mt-3 text-sm text-secondary-green">
              No paid revenue recorded in the last 7 days.
            </p>
          )}

          <div className="mt-6 overflow-x-auto">
            <div className="grid min-w-[420px] grid-cols-7 gap-2">
              {salesOverview.map((item) => (
                <div key={item.key} className="flex flex-col items-center gap-2">
                  <div className="flex h-40 w-full items-end justify-center border-b border-light-green bg-beige/50">
                    <div
                      role="img"
                      aria-label={`${item.label}: ${money(item.sales)}`}
                      title={money(item.sales)}
                      className="w-8 rounded-t-md bg-secondary-green transition-all hover:bg-primary-green"
                      style={{
                        height: `${Math.max(0, (item.sales / maximumSales) * 100)}%`,
                      }}
                    />
                  </div>
                  <span className="whitespace-nowrap text-xs text-secondary-green">
                    {item.label}
                  </span>
                  <span className="text-center text-xs font-semibold">
                    {money(item.sales)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <p className="mt-4 text-xs text-secondary-green">
            Paid non-cancelled orders, grouped by order creation date.
          </p>
        </section>

        {/* Order Status Chart */}
        <section className={cardStyle}>
          <SectionHeader
            title="Order Status"
            icon={ShoppingBag}
            path="/admin/orders"
          />

          <div className="space-y-5">
            {orderStatistics.map((item) => (
              <div key={item.label}>
                <div className="mb-2 flex items-center justify-between gap-3 text-sm">
                  <span>{item.label}</span>
                  <span className="font-semibold">
                    {item.count} ({Math.round(item.percentage)}%)
                  </span>
                </div>

                <div
                  role="progressbar"
                  aria-label={item.label}
                  aria-valuenow={Math.round(item.percentage)}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  className="h-3 overflow-hidden rounded-full bg-beige"
                >
                  <div
                    className={`h-full rounded-full ${item.color}`}
                    style={{ width: `${item.percentage}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Recent Orders */}
      <section className={cardStyle}>
        <SectionHeader
          title="Recent Orders"
          icon={ShoppingBag}
          path="/admin/orders"
        />

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-light-green">
              <tr>
                {[
                  'Order Number',
                  'Customer',
                  'Order Date',
                  'Total Amount',
                  'Payment',
                  'Order Status',
                ].map((heading) => (
                  <th key={heading} className="whitespace-nowrap p-4">
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>

            <tbody>
              {recentOrders.length > 0 ? (
                recentOrders.map((order) => (
                  <tr
                    key={order.id}
                    className="border-b border-light-green hover:bg-beige"
                  >
                    <td className="whitespace-nowrap p-4 font-bold">
                      {order.order_number}
                    </td>

                    <td className="p-4">
                      <p className="font-medium">
                        {order.shipping_recipient_name || 'Unknown'}
                      </p>
                      <p className="text-xs text-secondary-green">
                        {order.shipping_city || '—'}
                      </p>
                    </td>

                    <td className="whitespace-nowrap p-4">
                      {formatDate(order.created_at)}
                    </td>

                    <td className="whitespace-nowrap p-4 font-semibold">
                      {money(order.total_amount)}
                    </td>

                    <td className="p-4">
                      <StatusBadge status={order.payment_status} payment />
                    </td>

                    <td className="p-4">
                      <StatusBadge status={order.status} />
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td
                    colSpan={6}
                    className="py-12 text-center text-secondary-green"
                  >
                    <ShoppingBag size={32} className="mx-auto mb-3" />
                    {loading ? 'Loading recent orders...' : 'No recent orders found.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Recent Payment Records */}
      <section className={cardStyle}>
        <SectionHeader
          title="Recent Payment Records"
          icon={CreditCard}
          path="/admin/payments"
        />

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-light-green">
              <tr>
                {[
                  'Order Number',
                  'Reference',
                  'Method',
                  'Amount',
                  'Date',
                  'Payment Status',
                ].map((heading) => (
                  <th key={heading} className="whitespace-nowrap p-4">
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>

            <tbody>
              {recentPayments.length > 0 ? (
                recentPayments.map((payment) => (
                  <tr
                    key={payment.id}
                    className="border-b border-light-green hover:bg-beige"
                  >
                    <td className="whitespace-nowrap p-4 font-bold">
                      {payment.order_number}
                    </td>

                    <td className="p-4">
                      {payment.transaction_reference || 'Not recorded'}
                    </td>

                    <td className="p-4">
                      {getPaymentMethodLabel(payment.payment_method)}
                    </td>

                    <td className="whitespace-nowrap p-4 font-semibold">
                      {money(payment.amount)}
                    </td>

                    <td className="whitespace-nowrap p-4">
                      {formatDate(payment.paid_at || payment.created_at)}
                    </td>

                    <td className="p-4">
                      <StatusBadge status={payment.payment_status} payment />
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td
                    colSpan={6}
                    className="py-12 text-center text-secondary-green"
                  >
                    <Wallet size={32} className="mx-auto mb-3" />
                    {loading ? 'Loading payments...' : 'No payment records found.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Low Stock Products */}
      <section className={cardStyle}>
        <SectionHeader
          title="Low Stock Products"
          icon={Package}
          path="/admin/products"
          linkText="Manage Products"
        />

        {loading && !summary ? (
          <p className="py-8 text-center text-secondary-green">
            Loading products...
          </p>
        ) : lowStockProducts.length === 0 ? (
          <p className="py-8 text-center text-secondary-green">
            No low-stock products found.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-light-green">
                <tr>
                  <th className="p-4">Product</th>
                  <th className="p-4">SKU</th>
                  <th className="p-4">Stock Quantity</th>
                  <th className="p-4">Status</th>
                </tr>
              </thead>

              <tbody>
                {lowStockProducts.map((product) => (
                  <tr key={product.id} className="border-b border-light-green">
                    <td className="p-4 font-medium">{product.name}</td>
                    <td className="p-4">{product.sku || '—'}</td>
                    <td className="p-4 font-semibold">{product.stock_quantity}</td>
                    <td className="p-4">
                      <span className="whitespace-nowrap rounded-full bg-amber-100 px-3 py-1 text-xs font-medium text-amber-800">
                        Low Stock
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}

export default Dashboard
