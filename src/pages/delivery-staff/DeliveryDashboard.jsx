import { useEffect, useState } from 'react'

import {
  ClipboardList,
  Package,
  Truck,
  CircleCheck,
  MapPin,
  RefreshCw,
} from 'lucide-react'

import { useAuth } from '../../hooks/useAuth.js'

import {
  STAFF_KEY,
  ORDER_KEY,
  loadRecords,
} from '../../data/deliveryWorkflow.js'

// Order Status

const STATUS = {
  pending: 'Pending',
  confirmed: 'Confirmed',
  processing: 'Processing',
  packed: 'Packed',
  out_for_delivery: 'Out for Delivery',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
}

// Orders Awaiting Dispatch

const WAITING = [
  'confirmed',
  'processing',
  'packed',
]

// Normalize Email

function normalizeEmail(value) {

  return String(value ?? '')
    .trim()
    .toLowerCase()

}

// Load Dashboard Data

function loadDashboard() {

  const staff = loadRecords(STAFF_KEY)

  const orders = loadRecords(ORDER_KEY)

  return {
    staff: Array.isArray(staff)
      ? staff
      : [],

    orders: Array.isArray(orders)
      ? orders
      : [],
  }

}

// Main Dashboard Component

function DeliveryDashboard() {

  const { user, session, profile } = useAuth()

  const [records, setRecords] =
    useState(loadDashboard)

  // Refresh Dashboard

  function refresh() {

    setRecords(loadDashboard())

  }

  // Refresh when order data changes

  useEffect(() => {

    function onStorage(event) {

      if (
        event.key === STAFF_KEY ||
        event.key === ORDER_KEY ||
        event.key === null
      ) {

        refresh()

      }
    }

    window.addEventListener(
      'focus',
      refresh
    )

    window.addEventListener(
      'storage',
      onStorage
    )

    return () => {

      window.removeEventListener(
        'focus',
        refresh
      )

      window.removeEventListener(
        'storage',
        onStorage
      )

    }

  }, [])

  // Identify Logged-In Delivery Staff

  const email = normalizeEmail(
    user?.email ||
    session?.user?.email ||
    profile?.email
  )

  // Match the authenticated email with
  // the administrator's registered staff record

  const staffMatches = email

    ? records.staff.filter(
        (staff) =>
          !staff.removedAt &&

          normalizeEmail(staff.email) === email
      )

    : []

  const staff =
    staffMatches.length === 1 &&
    staffMatches[0].status === 'active'

      ? staffMatches[0]

      : null

  // Load Orders Assigned to This Staff Member

  const assignedOrders = staff

    ? records.orders
        .filter(
          (order) =>
            order.delivery?.staffId === staff.id
        )
        .sort(
          (a, b) =>
            Date.parse(b.createdAt) -
            Date.parse(a.createdAt)
        )

    : []

  // Orders Awaiting Dispatch

  const pendingOrders = assignedOrders.filter(
    (order) =>
      WAITING.includes(order.status)
  )

  // Orders Out for Delivery

  const onDelivery = assignedOrders.filter(
    (order) =>
      order.status === 'out_for_delivery'
  )

  // Completed Orders

  const completedOrders = assignedOrders.filter(
    (order) =>
      order.status === 'delivered'
  )

  // Active Orders

  const activeOrders = assignedOrders.filter(
    (order) =>
      ![
        'delivered',
        'cancelled',
      ].includes(order.status)
  )

  // Dashboard Statistics

  const statistics = [
    {
      title: 'Active Deliveries',

      count: activeOrders.length,

      Icon: ClipboardList,
    },
    {
      title: 'Awaiting Dispatch',

      count: pendingOrders.length,

      Icon: Package,
    },
    {
      title: 'Out for Delivery',

      count: onDelivery.length,

      Icon: Truck,
    },
    {
      title: 'Delivered',

      count: completedOrders.length,

      Icon: CircleCheck,
    },
  ]

  // Staff Account Not Registered or Inactive

  if (!staff) {

    return (

      <div className="mx-auto max-w-xl rounded-2xl border border-light-green bg-cream p-6 text-center">

        <Truck
          size={44}
          className="mx-auto mb-4 text-secondary-green"
        />

        <h1 className="text-xl font-bold">
          Delivery Staff Account
        </h1>

        <p className="mt-3 text-sm text-secondary-green">

          Your account is not linked to a unique
          active delivery staff record.

          Ask the administrator to check your
          registered email and account status.

        </p>

        <button
          type="button"
          onClick={refresh}
          className="mt-5 inline-flex items-center gap-2 rounded-lg bg-primary-green px-5 py-3 text-cream"
        >

          <RefreshCw size={16} />

          Refresh

        </button>

      </div>

    )

  }

  return (

    <div className="space-y-6">

      {/* Dashboard Heading */}

      <div className="flex flex-wrap items-center justify-between gap-4">

        <div>

          <h1 className="text-2xl font-bold sm:text-3xl">

            Welcome, {staff.name}

          </h1>

          <p className="mt-1 text-sm text-secondary-green">

            View your assigned deliveries.

          </p>

        </div>

        <button
          type="button"
          onClick={refresh}
          className="inline-flex items-center gap-2 rounded-lg border border-light-green bg-cream px-4 py-2 text-sm hover:bg-light-green"
        >

          <RefreshCw size={16} />

          Refresh

        </button>

      </div>

      {/* Staff Availability */}

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-light-green bg-cream p-4">

        <span className="font-semibold">
          Availability
        </span>

        <span
          className={`rounded-full px-3 py-1 text-sm font-medium ${
            staff.availability === 'available'

              ? 'bg-green-100 text-green-800'

              : 'bg-amber-100 text-amber-800'
          }`}
        >

          {staff.availability === 'available'

            ? 'Available'

            : 'Off Duty'}

        </span>

      </div>

      {/* Development Notice */}

      <p className="text-xs text-secondary-green">

        Frontend test mode.
        Deliveries are stored in this browser.

      </p>

      {/* Statistics Cards */}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">

        {statistics.map(({ title, count, Icon }) => (

          <div
            key={title}
            className="flex items-center justify-between gap-3 rounded-xl border border-light-green bg-cream p-5"
          >

            <div>

              <p className="text-sm text-secondary-green">
                {title}
              </p>

              <p className="mt-2 text-3xl font-bold">
                {count}
              </p>

            </div>

            <div className="rounded-xl bg-light-green p-3">

              <Icon size={25} />

            </div>

          </div>

        ))}

      </div>

      {/* Active Deliveries */}

      <section className="space-y-4 rounded-2xl border border-light-green bg-cream p-5">

        <h2 className="text-xl font-bold">

          Active Deliveries

        </h2>

        {activeOrders.length === 0 ? (

          <div className="py-10 text-center text-secondary-green">

            <Package
              size={44}
              className="mx-auto mb-3"
            />

            <p>
              No active deliveries assigned to you.
            </p>

          </div>

        ) : (

          activeOrders.map((order) => (

            <article
              key={order.id}
              className="space-y-3 rounded-xl border border-light-green p-4"
            >

              {/* Order Header */}

              <div className="flex flex-wrap items-center justify-between gap-2">

                <h3 className="font-bold">

                  #{order.orderNumber || order.id}

                </h3>

                <span className="rounded-full bg-light-green px-3 py-1 text-xs font-semibold">

                  {STATUS[order.status] ||
                    order.status}

                </span>

              </div>

              {/* Delivery Location */}

              <div className="flex items-start gap-2 text-sm text-secondary-green">

                <MapPin
                  size={18}
                  className="shrink-0"
                />

                <p>

                  {[
                    order.customer?.locality,
                    order.customer?.city,
                    order.customer?.district,
                    order.customer?.pin,
                  ]
                    .filter(Boolean)
                    .join(', ') ||
                    'Location unavailable'}

                </p>

              </div>

              {/* Number of Products */}

              <p className="text-sm">

                {order.items?.reduce(
                  (total, item) =>
                    total + Number(item.quantity || 0),
                  0
                ) || 0} items

              </p>

            </article>

          ))

        )}

      </section>

    </div>

  )

}

export default DeliveryDashboard