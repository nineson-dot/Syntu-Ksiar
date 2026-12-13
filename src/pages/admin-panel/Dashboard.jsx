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

import { productService } from '../../services/productService.js'

import {
  STAFF_KEY,
  ORDER_KEY,
  CUSTOMER_KEY,
  loadRecords,
} from '../../data/deliveryWorkflow.js'

// Store Settings Key

const SETTINGS_KEY = 'syntu-ksiar-store-settings'

// Order Status Labels

const ORDER_STATUS = {
  pending: 'Pending',
  confirmed: 'Confirmed',
  processing: 'Processing',
  packed: 'Packed',
  out_for_delivery: 'Out for Delivery',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
}

// Payment Status Labels

const PAYMENT_STATUS = {
  pending: 'Pending',
  paid: 'Paid',
  failed: 'Failed',
  refunded: 'Refunded',
}

// Reusable Card Style

const cardStyle =
  'rounded-xl border border-light-green bg-cream p-5 shadow-sm'

// Currency Format

function money(value) {
  return Number(value).toLocaleString('en-IN', {
    style: 'currency',
    currency: 'INR',
  })
}

// Date Format

function formatDate(value) {

  if (!value) return 'Not recorded'

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) {
    return 'Not recorded'
  }

  return date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

// Local Date Key

function localDate(value) {

  const date = new Date(value)

  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-')
}

// Calculate Order Amount

function orderTotal(order) {

  const subtotal = (order.items || []).reduce(
    (total, item) =>
      total +
      Number(item.price || 0) *
      Number(item.quantity || 0),
    0
  )

  return (
    subtotal +
    Number(order.deliveryCharge || 0) -
    Number(order.discount || 0)
  )
}

// Load Store Settings

function loadStoreSettings() {

  const defaults = {
    businessName: 'Syntu Ksiar',
    storeOpen: true,
    upiEnabled: true,
  }

  try {

    const saved = localStorage.getItem(SETTINGS_KEY)

    if (saved) {

      const parsed = JSON.parse(saved)

      if (parsed && typeof parsed === 'object') {
        return {
          ...defaults,
          ...parsed,
        }
      }
    }

  } catch (error) {
    console.error('Unable to load store settings:', error)
  }

  return defaults
}

// Load Dashboard Records

function loadDashboardRecords() {
  return {
    orders: loadRecords(ORDER_KEY),
    customers: loadRecords(CUSTOMER_KEY, null),
    staff: loadRecords(STAFF_KEY),
    settings: loadStoreSettings(),
  }
}

// Reusable Statistics Card

function StatCard({
  title,
  value,
  icon: Icon,
  path,
  description,
}) {
  return (
    <Link
      to={path}
      className={`${cardStyle} block transition hover:border-secondary-green hover:shadow-md`}
    >

      <div className="flex items-center justify-between gap-3">

        <p className="text-sm text-secondary-green">
          {title}
        </p>

        <div className="rounded-lg bg-light-green p-3 text-primary-green">
          <Icon size={22} />
        </div>

      </div>

      <h2 className="mt-4 text-2xl font-bold text-primary-green xl:text-3xl">
        {value}
      </h2>

      <p className="mt-2 text-xs text-secondary-green">
        {description}
      </p>

    </Link>
  )
}

// Reusable Status Badge

function StatusBadge({ status, payment = false }) {

  const labels = payment
    ? PAYMENT_STATUS
    : ORDER_STATUS

  const style =
    ['paid', 'delivered'].includes(status)

      ? 'bg-green-100 text-green-800'

      : ['failed', 'cancelled'].includes(status)

        ? 'bg-red-100 text-red-800'

        : status === 'pending'

          ? 'bg-amber-100 text-amber-800'

          : 'bg-light-green text-primary-green'

  return (
    <span className={`inline-flex whitespace-nowrap rounded-full px-3 py-1 text-xs font-medium ${style}`}>
      {labels[status] || status || 'Unknown'}
    </span>
  )
}

// Reusable Section Header

function SectionHeader({
  title,
  icon: Icon,
  path,
  linkText = 'View All',
}) {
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

// Main Dashboard Component

function Dashboard() {

  // Load Saved Frontend Records

  const [records, setRecords] =
    useState(loadDashboardRecords)

  // Load Products from Database

  const [products, setProducts] =
    useState([])

  const [loadingProducts, setLoadingProducts] =
    useState(true)

  const [productError, setProductError] =
    useState('')

  const [refreshVersion, setRefreshVersion] =
    useState(0)

  useEffect(() => {

    let active = true

    async function fetchProducts() {

      try {

        const data =
          await productService.listProducts()

        if (!Array.isArray(data)) {
          throw new Error('Invalid product records.')
        }

        if (active) {

          setProducts(data)

          setProductError('')

        }

      } catch (error) {

        if (active) {

          setProductError(
            error instanceof Error
              ? error.message
              : 'Unable to load products.'
          )

        }

      } finally {

        if (active) {
          setLoadingProducts(false)
        }

      }
    }

    fetchProducts()

    return () => {
      active = false
    }

  }, [refreshVersion])

  // Refresh Dashboard

  function refreshDashboard() {

    setRecords(loadDashboardRecords())

    setLoadingProducts(true)

    setProductError('')

    setRefreshVersion((previous) =>
      previous + 1
    )
  }

  const {
    orders,
    customers,
    staff,
    settings,
  } = records

  // Only UPI Payment Records

  const upiOrders = orders.filter(
    (order) =>
      order.paymentMethod === 'UPI'
  )

  // Successful UPI Payments

  const paidOrders = upiOrders.filter(
    (order) =>
      order.paymentStatus === 'paid'
  )

  // Completed Sales

  const completedOrders = paidOrders.filter(
    (order) =>
      order.status === 'delivered'
  )

  const completedSales = completedOrders.reduce(
    (total, order) =>
      total + orderTotal(order),
    0
  )

  // Currently Paid Amount

  const paidAmount = paidOrders.reduce(
    (total, order) =>
      total + orderTotal(order),
    0
  )

  // Pending Orders

  const pendingOrders = orders.filter(
    (order) =>
      order.status === 'pending'
  )

  // Refunds Awaiting Review

  const awaitingRefund = paidOrders.filter(
    (order) =>
      order.status === 'cancelled'
  )

  // Low Stock Products

  const lowStockProducts = products.filter(
    (product) =>

      Number(product.stock_quantity) > 0 &&

      Number(product.stock_quantity) <=
        Number(product.low_stock_threshold ?? 5)
  )

  // Out of Stock Products

  const outOfStockProducts = products.filter(
    (product) =>
      Number(product.stock_quantity) === 0
  )

  // Active Delivery Staff

  const activeStaff = staff.filter(
    (member) =>
      member.status === 'active' &&
      !member.removedAt
  )

  // Available Delivery Staff

  const availableStaff = activeStaff.filter(
    (member) =>

      member.availability === 'available' &&

      !orders.some(
        (order) =>
          order.delivery?.staffId === member.id &&
          order.status === 'out_for_delivery'
      )
  )

  // Dashboard Statistics

  const statistics = [

    {
      title: 'Completed Sales',
      value: money(completedSales),
      icon: IndianRupee,
      path: '/admin/reports',
      description: 'Delivered and paid orders',
    },

    {
      title: 'Total Orders',
      value: orders.length,
      icon: ShoppingBag,
      path: '/admin/orders',
      description: 'All saved orders',
    },

    {
      title: 'Total Products',
      value:
        loadingProducts || productError
          ? '—'
          : products.length,
      icon: Sprout,
      path: '/admin/products',
      description: 'Products in your database',
    },

    {
      title: 'Total Customers',
      value: customers?.length ?? '—',
      icon: Users,
      path: '/admin/customers',
      description: 'Saved customer records',
    },

    {
      title: 'Pending Orders',
      value: pendingOrders.length,
      icon: Clock,
      path: '/admin/orders',
      description: 'Awaiting confirmation',
    },

    {
      title: 'Low Stock Products',
      value:
        loadingProducts || productError
          ? '—'
          : lowStockProducts.length,
      icon: AlertTriangle,
      path: '/admin/products',
      description: 'Products requiring restocking',
    },

    {
      title: 'Available Staff',
      value: availableStaff.length,
      icon: Truck,
      path: '/admin/delivery-staff',
      description: 'Active staff not out for delivery',
    },

    {
      title: 'Paid Order Amount',
      value: money(paidAmount),
      icon: Wallet,
      path: '/admin/payments',
      description: 'UPI orders currently marked paid',
    },

  ]

  // Sales Overview — Last 7 Days

  const salesOverview = Array.from(
    { length: 7 },
    (_, index) => {

      const date = new Date()

      date.setDate(
        date.getDate() - (6 - index)
      )

      const key = localDate(date)

      const sales = completedOrders

        .filter(
          (order) =>
            localDate(order.createdAt) === key
        )

        .reduce(
          (total, order) =>
            total + orderTotal(order),
          0
        )

      return {
        key,

        label: date.toLocaleDateString(
          'en-IN',
          {
            day: 'numeric',
            month: 'short',
          }
        ),

        sales,
      }

    }
  )

  const maximumSales = Math.max(
    1,
    ...salesOverview.map(
      (item) => item.sales
    )
  )

  const weeklySales = salesOverview.reduce(
    (total, item) =>
      total + item.sales,
    0
  )

  // Order Status Overview

  const orderStatistics = [

    {
      label: 'Pending',
      values: ['pending'],
      color: 'bg-amber-400',
    },

    {
      label: 'Processing',
      values: [
        'confirmed',
        'processing',
        'packed',
      ],
      color: 'bg-secondary-green',
    },

    {
      label: 'Out for Delivery',
      values: ['out_for_delivery'],
      color: 'bg-blue-400',
    },

    {
      label: 'Delivered',
      values: ['delivered'],
      color: 'bg-green-600',
    },

    {
      label: 'Cancelled',
      values: ['cancelled'],
      color: 'bg-red-400',
    },

  ].map((item) => {

    const count = orders.filter(
      (order) =>
        item.values.includes(order.status)
    ).length

    return {
      ...item,

      count,

      percentage:
        orders.length > 0
          ? (count / orders.length) * 100
          : 0,
    }

  })

  // Recent Orders

  const recentOrders = [...orders]

    .sort(
      (a, b) =>
        new Date(b.createdAt) -
        new Date(a.createdAt)
    )

    .slice(0, 5)

  // Recent UPI Payment Records

  const recentPayments = [...upiOrders]

    .sort(
      (a, b) =>
        new Date(
          b.paymentUpdatedAt ||
          b.createdAt
        ) -
        new Date(
          a.paymentUpdatedAt ||
          a.createdAt
        )
    )

    .slice(0, 5)

  // Checkout Availability

  const checkoutAvailable =
    settings.storeOpen &&
    settings.upiEnabled

  return (
    <div className="space-y-6 text-primary-green">

      {/* Page Header */}

      <div className="flex flex-wrap items-start justify-between gap-4">

        <div>

          <h1 className="text-3xl font-bold">
            Dashboard
          </h1>

          <p className="mt-2 text-secondary-green">
            Welcome back! Here is your business overview.
          </p>

        </div>

        <button
          type="button"
          onClick={refreshDashboard}
          disabled={loadingProducts}
          className="inline-flex items-center gap-2 rounded-lg border border-light-green bg-cream px-4 py-3 hover:bg-light-green disabled:opacity-50"
        >

          <RefreshCw
            size={18}
            className={
              loadingProducts
                ? 'animate-spin'
                : ''
            }
          />

          {loadingProducts
            ? 'Loading...'
            : 'Refresh Dashboard'}

        </button>

      </div>

      {/* Store Status */}

      <div className={`${cardStyle} flex flex-wrap items-center justify-between gap-4`}>

        <div className="flex items-center gap-4">

          <div className="rounded-xl bg-light-green p-3">

            <Store size={28} />

          </div>

          <div>

            <h2 className="font-bold">
              {settings.businessName}
            </h2>

            <p className="mt-1 text-sm text-secondary-green">
              Saved store and payment preferences
            </p>

          </div>

        </div>

        <div className="flex flex-wrap items-center gap-3">

          <span className={`rounded-full px-3 py-1.5 text-sm font-medium ${
            settings.storeOpen
              ? 'bg-green-100 text-green-800'
              : 'bg-red-100 text-red-800'
          }`}>
            Store: {settings.storeOpen ? 'Open' : 'Closed'}
          </span>

          <span className={`rounded-full px-3 py-1.5 text-sm font-medium ${
            settings.upiEnabled
              ? 'bg-green-100 text-green-800'
              : 'bg-red-100 text-red-800'
          }`}>
            UPI: {settings.upiEnabled ? 'Enabled' : 'Disabled'}
          </span>

          <Link
            to="/admin/settings"
            className="text-sm font-semibold hover:underline"
          >
            Manage Settings
          </Link>

        </div>

      </div>

      {!checkoutAvailable && (

        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">

          Your saved store preferences indicate
          that new checkout transactions should be unavailable.

        </div>

      )}

      {/* Product Loading Errors */}

      {productError && (

        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
        >
          Unable to load product statistics: {productError}
        </div>

      )}

      {/* Customer Records Not Yet Initialized */}

      {customers === null && (

        <div className="rounded-xl border border-light-green bg-cream p-4 text-sm">

          Customer records have not been initialized.

          {' '}

          <Link
            to="/admin/customers"
            className="font-semibold underline"
          >
            Open Customers
          </Link>

        </div>

      )}

      {/* Statistics Cards */}

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">

        {statistics.map((item) => (

          <StatCard
            key={item.title}
            {...item}
          />

        ))}

      </div>

      {/* Important Business Alerts */}

      {(awaitingRefund.length > 0 ||
        (!loadingProducts &&
          !productError &&
          outOfStockProducts.length > 0)) && (

        <div className="grid gap-3 md:grid-cols-2">

          {!loadingProducts &&
            !productError &&
            outOfStockProducts.length > 0 && (

              <Link
                to="/admin/products"
                className="flex items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-amber-900"
              >

                <AlertTriangle
                  size={22}
                  className="shrink-0"
                />

                <span className="text-sm font-medium">

                  {outOfStockProducts.length} product(s)
                  are out of stock.

                </span>

                <ArrowRight
                  size={17}
                  className="ml-auto shrink-0"
                />

              </Link>

            )}

          {awaitingRefund.length > 0 && (

            <Link
              to="/admin/payments"
              className="flex items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-amber-900"
            >

              <Wallet
                size={22}
                className="shrink-0"
              />

              <span className="text-sm font-medium">

                {awaitingRefund.length} cancelled
                paid order(s) require refund review.

              </span>

              <ArrowRight
                size={17}
                className="ml-auto shrink-0"
              />

            </Link>

          )}

        </div>

      )}

      {/* Dashboard Charts */}

      <div className="grid gap-5 xl:grid-cols-2">

        {/* Sales Overview Chart */}

        <section className={cardStyle}>

          <SectionHeader
            title="Sales Overview"
            icon={ChartNoAxesColumn}
            path="/admin/reports"
            linkText="View Reports"
          />

          <p className="text-sm text-secondary-green">
            Last 7 days
          </p>

          <h3 className="mt-2 text-2xl font-bold">
            {money(weeklySales)}
          </h3>

          {weeklySales === 0 && (

            <p className="mt-3 text-sm text-secondary-green">
              No completed sales for this period.
            </p>

          )}

          <div className="mt-6 overflow-x-auto">

            <div className="grid min-w-[420px] grid-cols-7 gap-2">

              {salesOverview.map((item) => (

                <div
                  key={item.key}
                  className="flex flex-col items-center gap-2"
                >

                  <div className="flex h-40 w-full items-end justify-center border-b border-light-green bg-beige/50">

                    <div
                      role="img"
                      aria-label={`${item.label}: ${money(item.sales)}`}
                      title={money(item.sales)}
                      className="w-8 rounded-t-md bg-secondary-green transition-all hover:bg-primary-green"
                      style={{
                        height: `${Math.max(
                          0,
                          item.sales / maximumSales * 100
                        )}%`,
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
            Delivered and paid UPI orders, grouped by order creation date.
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

                  <span>
                    {item.label}
                  </span>

                  <span className="font-semibold">

                    {item.count}

                    {' ('}

                    {Math.round(item.percentage)}

                    {'%)'}

                  </span>

                </div>

                <div
                  role="progressbar"
                  aria-label={item.label}
                  aria-valuenow={
                    Math.round(item.percentage)
                  }
                  aria-valuemin={0}
                  aria-valuemax={100}
                  className="h-3 overflow-hidden rounded-full bg-beige"
                >

                  <div
                    className={`h-full rounded-full ${item.color}`}
                    style={{
                      width: `${item.percentage}%`,
                    }}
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
                  'Order ID',
                  'Customer',
                  'Order Date',
                  'Total Amount',
                  'Payment',
                  'Order Status',
                ].map((heading) => (

                  <th
                    key={heading}
                    className="whitespace-nowrap p-4"
                  >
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
                      {order.id}
                    </td>

                    <td className="p-4">

                      <p className="font-medium">
                        {order.customer?.name || 'Unknown'}
                      </p>

                      <p className="text-xs text-secondary-green">
                        {order.customer?.city}
                      </p>

                    </td>

                    <td className="whitespace-nowrap p-4">
                      {formatDate(order.createdAt)}
                    </td>

                    <td className="whitespace-nowrap p-4 font-semibold">
                      {money(orderTotal(order))}
                    </td>

                    <td className="p-4">

                      <StatusBadge
                        status={order.paymentStatus}
                        payment
                      />

                    </td>

                    <td className="p-4">

                      <StatusBadge
                        status={order.status}
                      />

                    </td>

                  </tr>

                ))

              ) : (

                <tr>

                  <td
                    colSpan={6}
                    className="py-12 text-center text-secondary-green"
                  >

                    <ShoppingBag
                      size={32}
                      className="mx-auto mb-3"
                    />

                    No recent orders found.

                  </td>

                </tr>

              )}

            </tbody>

          </table>

        </div>

      </section>

      {/* Recent UPI Payments */}

      <section className={cardStyle}>

        <SectionHeader
          title="Recent UPI Payment Records"
          icon={CreditCard}
          path="/admin/payments"
        />

        <div className="overflow-x-auto">

          <table className="w-full text-left text-sm">

            <thead className="bg-light-green">

              <tr>

                {[
                  'Order ID',
                  'Reference',
                  'Method',
                  'Order Amount',
                  'Date',
                  'Payment Status',
                ].map((heading) => (

                  <th
                    key={heading}
                    className="whitespace-nowrap p-4"
                  >
                    {heading}
                  </th>

                ))}

              </tr>

            </thead>

            <tbody>

              {recentPayments.length > 0 ? (

                recentPayments.map((order) => (

                  <tr
                    key={order.id}
                    className="border-b border-light-green hover:bg-beige"
                  >

                    <td className="whitespace-nowrap p-4 font-bold">
                      {order.id}
                    </td>

                    <td className="p-4">

                      {order.transactionReference ||
                        'Not available'}

                    </td>

                    <td className="p-4">
                      UPI
                    </td>

                    <td className="whitespace-nowrap p-4 font-semibold">
                      {money(orderTotal(order))}
                    </td>

                    <td className="whitespace-nowrap p-4">

                      {formatDate(
                        order.paymentUpdatedAt ||
                        order.createdAt
                      )}

                    </td>

                    <td className="p-4">

                      <StatusBadge
                        status={order.paymentStatus}
                        payment
                      />

                    </td>

                  </tr>

                ))

              ) : (

                <tr>

                  <td
                    colSpan={6}
                    className="py-12 text-center text-secondary-green"
                  >

                    <Wallet
                      size={32}
                      className="mx-auto mb-3"
                    />

                    No UPI payment records found.

                  </td>

                </tr>

              )}

            </tbody>

          </table>

        </div>

        <p className="mt-4 text-xs text-secondary-green">
          Shows saved payment statuses and order amounts,
          not verified bank settlement transactions.
        </p>

      </section>

      {/* Low Stock Products */}

      <section className={cardStyle}>

        <SectionHeader
          title="Low Stock Products"
          icon={Package}
          path="/admin/products"
          linkText="Manage Products"
        />

        {loadingProducts ? (

          <p className="py-8 text-center text-secondary-green">
            Loading products...
          </p>

        ) : productError ? (

          <p className="py-8 text-center text-red-700">
            Product stock information is unavailable.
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

                {[...lowStockProducts]

                  .sort(
                    (a, b) =>
                      a.stock_quantity -
                      b.stock_quantity
                  )

                  .slice(0, 5)

                  .map((product) => (

                    <tr
                      key={product.id}
                      className="border-b border-light-green"
                    >

                      <td className="p-4 font-medium">
                        {product.name}
                      </td>

                      <td className="p-4">
                        {product.sku || '—'}
                      </td>

                      <td className="p-4 font-semibold">
                        {product.stock_quantity}
                      </td>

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