import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'

import {
  ClipboardList,
  Package,
  Truck,
  CircleCheck,
  MapPin,
  RefreshCw,
  UserRound,
  ChevronRight,
  AlertCircle,
} from 'lucide-react'

import { useAuth } from '../../hooks/useAuth.js'
import { supabase } from '../../lib/supabase.js'

// Delivery status labels

const STATUS = {
  assigned: 'Awaiting Acceptance',
  accepted: 'Accepted',
  in_transit: 'Out for Delivery',
  delivered: 'Delivered',
  rejected: 'Rejected',
  failed: 'Failed',
}

// Format delivery location

function getLocation(order) {
  if (!order) return 'Location unavailable'

  return [
    order.shipping_locality,
    order.shipping_city,
    order.shipping_district,
    order.shipping_postal_code,
  ]
    .filter(Boolean)
    .join(', ') || 'Location unavailable'
}

// Get total item quantity

function getItemCount(order) {
  if (!order?.items?.length) {
    return 'Item details unavailable'
  }

  const total = order.items.reduce(
    (sum, item) => sum + Number(item.quantity || 0),
    0
  )

  return `${total} ${total === 1 ? 'item' : 'items'}`
}

// Load real delivery assignments

async function loadDeliveries(staffId) {
  const deliveries = []
  const pageSize = 200

  for (let start = 0; ; start += pageSize) {
    const { data, error } = await supabase
      .from('deliveries')
      .select(`
        id,
        order_id,
        delivery_staff_id,
        status,
        assigned_at,
        accepted_at,
        started_at,
        delivered_at,
        order:orders!deliveries_order_id_fkey (
          id,
          order_number,
          status,
          shipping_recipient_name,
          shipping_locality,
          shipping_city,
          shipping_district,
          shipping_postal_code,
          items:order_items (
            id,
            quantity
          )
        )
      `)
      .eq('delivery_staff_id', staffId)
      .order('assigned_at', { ascending: false })
      .order('id', { ascending: false })
      .range(start, start + pageSize - 1)

    if (error) {
      throw new Error(error.message)
    }

    deliveries.push(...(data || []))

    if (!data || data.length < pageSize) {
      break
    }
  }

  return deliveries
}

// Check whether a delivery can be accepted

function canAccept(delivery) {
  return (
    delivery.status === 'assigned' &&
    Boolean(delivery.order) &&
    !['cancelled', 'delivered'].includes(
      delivery.order.status
    )
  )
}

// Dashboard content

function DeliveryDashboardPage({ profile }) {
  const staffId = profile.id

  const [deliveries, setDeliveries] = useState([])
  const [availability, setAvailability] = useState(null)

  const [loading, setLoading] = useState(true)
  const [accepting, setAccepting] = useState(false)

  const [success, setSuccess] = useState('')
  const [error, setError] = useState('')
  const [loadError, setLoadError] = useState('')

  const [refreshVersion, setRefreshVersion] = useState(0)

  // Refresh dashboard

  function refresh() {
    setLoading(true)
    setRefreshVersion((previous) => previous + 1)
  }

  // Load database records when dashboard opens

  useEffect(() => {
    let cancelled = false

    async function loadDashboard() {
      try {
        const [deliveryRecords, settings] =
          await Promise.all([
            loadDeliveries(staffId),

            supabase
              .from('delivery_staff_settings')
              .select('availability')
              .eq('staff_id', staffId)
              .maybeSingle(),
          ])

        if (cancelled) return

        setDeliveries(deliveryRecords)

        setAvailability(
          settings.error
            ? null
            : settings.data?.availability || null
        )

        setLoadError('')
      } catch (err) {
        if (cancelled) return

        setLoadError(
          err instanceof Error
            ? err.message
            : 'Unable to load delivery assignments.'
        )
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }

    loadDashboard()

    return () => {
      cancelled = true
    }
  }, [staffId, refreshVersion])

  // New assignments

  const newAssignments = deliveries.filter(
    (delivery) =>
      delivery.status === 'assigned' &&
      !['cancelled', 'delivered'].includes(
        delivery.order?.status
      )
  )

  // Accepted active deliveries

  const activeOrders = deliveries.filter(
    (delivery) =>
      ['accepted', 'in_transit'].includes(
        delivery.status
      ) &&
      delivery.order?.status !== 'cancelled'
  )

  // Out for delivery

  const onDelivery = activeOrders.filter(
    (delivery) => delivery.status === 'in_transit'
  )

  // Completed deliveries

  const completedOrders = deliveries.filter(
    (delivery) => delivery.status === 'delivered'
  )

  const acceptableOrders =
    newAssignments.filter(canAccept)

  // Dashboard statistics

  const statistics = [
    {
      title: 'New Assignments',
      count: newAssignments.length,
      Icon: ClipboardList,
    },
    {
      title: 'Active Deliveries',
      count: activeOrders.length,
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

  // Accept individual or multiple deliveries

  async function handleAcceptOrders(orders) {
    if (accepting || loading || orders.length === 0) {
      return
    }

    setAccepting(true)
    setSuccess('')
    setError('')

    let acceptedCount = 0
    const failedOrders = []

    try {
      for (const delivery of orders) {
        try {
          if (!canAccept(delivery)) {
            throw new Error(
              'This delivery cannot be accepted.'
            )
          }

          const { data, error } = await supabase
            .from('deliveries')
            .update({
              status: 'accepted',
              accepted_at: new Date().toISOString(),
            })
            .eq('id', delivery.id)
            .eq('delivery_staff_id', staffId)
            .eq('status', 'assigned')
            .select('id, status')
            .maybeSingle()

          if (error) {
            throw new Error(error.message)
          }

          if (!data || data.status !== 'accepted') {
            throw new Error(
              'Assignment is no longer available.'
            )
          }

          acceptedCount += 1
        } catch (err) {
          failedOrders.push(
            `#${delivery.order?.order_number || delivery.order_id}: ${
              err instanceof Error
                ? err.message
                : 'Unable to accept delivery.'
            }`
          )
        }
      }

      if (acceptedCount > 0) {
        setSuccess(
          `${acceptedCount} ${
            acceptedCount === 1
              ? 'delivery'
              : 'deliveries'
          } accepted successfully.`
        )
      }

      if (failedOrders.length > 0) {
        setError(failedOrders.join(' '))
      }
    } finally {
      setAccepting(false)
      refresh()
    }
  }

  // Accept all assignments

  function handleAcceptAll() {
    if (acceptableOrders.length === 0) return

    const confirmed = window.confirm(
      `Accept all ${acceptableOrders.length} new delivery assignments?`
    )

    if (confirmed) {
      handleAcceptOrders(acceptableOrders)
    }
  }

  // Dashboard interface

  return (
    <div className="space-y-6 text-primary-green">

      {/* Dashboard heading */}

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold sm:text-3xl">
            Welcome, {profile.full_name}
          </h1>

          <p className="mt-1 text-sm text-secondary-green">
            Accept new assignments and manage your deliveries.
          </p>
        </div>

        <button
          type="button"
          onClick={refresh}
          disabled={loading || accepting}
          className="inline-flex items-center gap-2 rounded-lg border border-light-green bg-cream px-4 py-2 text-sm hover:bg-light-green disabled:opacity-50"
        >
          <RefreshCw
            size={16}
            className={loading ? 'animate-spin' : ''}
          />

          {loading ? 'Refreshing...' : 'Refresh'}
        </button>
      </div>

      {/* Staff availability */}

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-light-green bg-cream p-4">
        <span className="font-semibold">
          Availability
        </span>

        <span
          className={`rounded-full px-3 py-1 text-sm font-medium ${
            availability === 'available'
              ? 'bg-green-100 text-green-800'
              : 'bg-amber-100 text-amber-800'
          }`}
        >
          {availability === 'available'
            ? 'Available'
            : availability === 'off_duty'
              ? 'Off Duty'
              : 'Not Configured'}
        </span>
      </div>

      {/* Success message */}

      {success && (
        <div
          role="status"
          className="flex items-center gap-3 rounded-lg bg-green-100 p-4 text-sm text-green-800"
        >
          <CircleCheck size={20} />
          {success}
        </div>
      )}

      {/* Error message */}

      {(error || loadError) && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-lg bg-red-100 p-4 text-sm text-red-800"
        >
          <AlertCircle size={20} className="shrink-0" />

          {error || loadError}
        </div>
      )}

      {loading ? (
        <div className="rounded-xl border border-light-green bg-cream py-12 text-center text-secondary-green">
          Loading delivery assignments...
        </div>
      ) : !loadError && (
        <>

          {/* Statistics cards */}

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

          {/* New assignments */}

          <section className="space-y-5 rounded-2xl border border-light-green bg-cream p-5">

            <div className="flex flex-wrap items-center justify-between gap-3">

              <div className="flex items-center gap-3">
                <h2 className="text-xl font-bold">
                  New Assignments
                </h2>

                {newAssignments.length > 0 && (
                  <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800">
                    {newAssignments.length} New
                  </span>
                )}
              </div>

              {acceptableOrders.length > 1 && (
                <button
                  type="button"
                  disabled={accepting}
                  onClick={handleAcceptAll}
                  className="inline-flex items-center gap-2 rounded-lg bg-primary-green px-4 py-2.5 text-sm font-semibold text-white hover:bg-secondary-green disabled:opacity-50"
                >
                  <CircleCheck size={18} />

                  {accepting ? 'Accepting...' : 'Accept All'}
                </button>
              )}

            </div>

            {newAssignments.length === 0 ? (
              <div className="py-10 text-center text-secondary-green">

                <ClipboardList
                  size={44}
                  className="mx-auto mb-3"
                />

                <p className="font-medium">
                  No new delivery assignments.
                </p>

                <p className="mt-2 text-sm">
                  New orders will appear here once assigned by the administrator.
                </p>

              </div>
            ) : (
              <div className="space-y-3">

                {newAssignments.map((delivery) => {
                  const order = delivery.order

                  return (
                    <article
                      key={delivery.id}
                      className="rounded-xl border border-light-green p-4 sm:p-5"
                    >

                      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">

                        <div className="space-y-3">

                          <div className="flex flex-wrap items-center gap-3">

                            <h3 className="text-lg font-bold">
                              #{order?.order_number || delivery.order_id}
                            </h3>

                            <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800">
                              Awaiting Acceptance
                            </span>

                          </div>

                          <div className="flex items-center gap-2 text-sm">
                            <UserRound size={17} />

                            {order?.shipping_recipient_name ||
                              'Customer details unavailable'}
                          </div>

                          <div className="flex items-start gap-2 text-sm text-secondary-green">

                            <MapPin
                              size={18}
                              className="shrink-0"
                            />

                            <span>{getLocation(order)}</span>

                          </div>

                          <div className="flex items-center gap-2 text-sm">
                            <Package size={17} />

                            {getItemCount(order)}
                          </div>

                          {!order && (
                            <p className="text-sm text-red-700">
                              Order details are unavailable.
                              Contact the administrator.
                            </p>
                          )}

                        </div>

                        <button
                          type="button"
                          disabled={accepting || !canAccept(delivery)}
                          onClick={() =>
                            handleAcceptOrders([delivery])
                          }
                          className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary-green px-5 py-3 text-sm font-semibold text-white hover:bg-secondary-green disabled:opacity-50"
                        >
                          <CircleCheck size={18} />

                          {accepting
                            ? 'Accepting...'
                            : 'Accept Delivery'}
                        </button>

                      </div>

                    </article>
                  )
                })}

              </div>
            )}

          </section>

          {/* Active deliveries */}

          <section className="space-y-4 rounded-2xl border border-light-green bg-cream p-5">

            <div className="flex flex-wrap items-center justify-between gap-3">

              <h2 className="text-xl font-bold">
                Active Deliveries
              </h2>

              <Link
                to="/delivery/orders"
                className="inline-flex items-center gap-2 text-sm font-semibold hover:underline"
              >
                Manage Orders
                <ChevronRight size={18} />
              </Link>

            </div>

            {activeOrders.length === 0 ? (
              <div className="py-10 text-center text-secondary-green">

                <Package
                  size={44}
                  className="mx-auto mb-3"
                />

                <p>No accepted active deliveries.</p>

              </div>
            ) : (
              activeOrders.map((delivery) => (
                <article
                  key={delivery.id}
                  className="space-y-3 rounded-xl border border-light-green p-4"
                >

                  <div className="flex flex-wrap items-center justify-between gap-2">

                    <h3 className="font-bold">
                      #{delivery.order?.order_number ||
                        delivery.order_id}
                    </h3>

                    <span className="rounded-full bg-light-green px-3 py-1 text-xs font-semibold">
                      {STATUS[delivery.status] ||
                        delivery.status}
                    </span>

                  </div>

                  <div className="flex items-start gap-2 text-sm text-secondary-green">

                    <MapPin
                      size={18}
                      className="shrink-0"
                    />

                    <p>{getLocation(delivery.order)}</p>

                  </div>

                  <p className="text-sm">
                    {getItemCount(delivery.order)}
                  </p>

                </article>
              ))
            )}

          </section>

        </>
      )}

    </div>
  )
}

// Main authenticated dashboard

function DeliveryDashboard({ preview = false }) {
  const { user, session, profile, loading } = useAuth()

  const accountId =
    user?.id || session?.user?.id

  if (preview) {
    return (
      <div className="rounded-xl border border-light-green bg-cream p-8 text-center">
        Please sign in to a real delivery staff account.
      </div>
    )
  }

  if (loading) {
    return (
      <p className="py-10 text-center text-secondary-green">
        Loading dashboard...
      </p>
    )
  }

  if (
    !accountId ||
    !profile ||
    profile.id !== accountId ||
    profile.role !== 'delivery_staff' ||
    !profile.is_active
  ) {
    return (
      <div className="rounded-xl border border-light-green bg-cream p-8 text-center">

        <Truck
          size={44}
          className="mx-auto mb-4 text-secondary-green"
        />

        <h2 className="text-xl font-bold">
          Delivery Staff Account Unavailable
        </h2>

        <p className="mt-3 text-secondary-green">
          Please contact the administrator.
        </p>

      </div>
    )
  }

  return (
    <DeliveryDashboardPage
      key={accountId}
      profile={profile}
    />
  )
}

export default DeliveryDashboard