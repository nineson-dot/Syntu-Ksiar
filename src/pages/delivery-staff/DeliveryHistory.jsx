import { useEffect, useState } from 'react'

import {
  History,
  CircleCheck,
  Package,
  Search,
  MapPin,
  UserRound,
  CalendarDays,
  RefreshCw,
  AlertCircle,
} from 'lucide-react'

import { useAuth } from '../../hooks/useAuth.js'
import { supabase } from '../../lib/supabase.js'

// =========================================
// FORMAT DELIVERY DATE
// =========================================

function formatDate(value) {
  if (!value) {
    return 'Not recorded'
  }

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) {
    return 'Not recorded'
  }

  return date.toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  })
}

// =========================================
// FORMAT DELIVERY LOCATION
// =========================================

function getLocation(order) {
  if (!order) {
    return 'Location unavailable'
  }

  return [
    order.shipping_locality,
    order.shipping_city,
    order.shipping_district,
    order.shipping_postal_code,
  ]
    .filter(Boolean)
    .join(', ') || 'Location unavailable'
}

// =========================================
// LOAD COMPLETED DELIVERIES FROM SUPABASE
// =========================================

async function loadCompletedDeliveries(staffId) {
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
          shipping_recipient_name,
          shipping_locality,
          shipping_city,
          shipping_district,
          shipping_postal_code,
          items:order_items (
            id,
            product_name,
            quantity
          )
        )
      `)
      .eq('delivery_staff_id', staffId)
      .eq('status', 'delivered')
      .order('delivered_at', {
        ascending: false,
        nullsFirst: false,
      })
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

// =========================================
// DELIVERY HISTORY PAGE
// =========================================

function DeliveryHistoryPage({ profile }) {
  const staffId = profile.id

  const [completedOrders, setCompletedOrders] =
    useState([])

  const [search, setSearch] = useState('')

  const [loading, setLoading] = useState(true)

  const [error, setError] = useState('')

  const [refreshVersion, setRefreshVersion] =
    useState(0)

  // =========================================
  // REFRESH DELIVERY RECORDS
  // =========================================

  function refresh() {
    setLoading(true)

    setRefreshVersion(
      (previous) => previous + 1
    )
  }

  // =========================================
  // LOAD REAL DELIVERY HISTORY
  // =========================================

  useEffect(() => {
    let cancelled = false

    async function loadHistory() {
      try {
        const data =
          await loadCompletedDeliveries(staffId)

        if (cancelled) return

        setCompletedOrders(data)
        setError('')
      } catch (err) {
        if (cancelled) return

        setError(
          err instanceof Error
            ? err.message
            : 'Unable to load delivery history.'
        )
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }

    loadHistory()

    return () => {
      cancelled = true
    }
  }, [staffId, refreshVersion])

  // =========================================
  // SEARCH COMPLETED DELIVERIES
  // =========================================

  const filteredOrders = completedOrders.filter(
    (delivery) => {
      const order = delivery.order

      const query = search.trim().toLowerCase()

      return [
        delivery.order_id,
        order?.order_number,
        order?.shipping_recipient_name,
        order?.shipping_locality,
        order?.shipping_city,
        order?.shipping_district,
        order?.shipping_postal_code,
        getLocation(order),
      ].some((value) =>
        String(value ?? '')
          .toLowerCase()
          .includes(query)
      )
    }
  )

  // =========================================
  // CALCULATE TOTAL DELIVERED PRODUCTS
  // =========================================

  const hasProductDetails = completedOrders.every(
    (delivery) =>
      Array.isArray(delivery.order?.items) &&
      delivery.order.items.length > 0
  )

  const totalProducts = completedOrders.reduce(
    (total, delivery) =>
      total +
      (delivery.order?.items || []).reduce(
        (sum, item) =>
          sum + Number(item.quantity || 0),
        0
      ),
    0
  )

  // =========================================
  // DELIVERY HISTORY INTERFACE
  // =========================================

  return (
    <div className="space-y-4 text-primary-green">

      {/* Page Heading */}

      <div className="flex flex-wrap items-center justify-between gap-3">

        <div>

          <div className="flex items-center gap-2">

            <History size={23} />

            <h1 className="text-xl font-bold sm:text-2xl">
              Delivery History
            </h1>

          </div>

          <p className="mt-1 text-sm text-secondary-green">
            View your successfully completed deliveries.
          </p>

        </div>

        <button
          type="button"
          onClick={refresh}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-lg border border-light-green bg-cream px-3 py-2 text-sm hover:bg-light-green disabled:opacity-50"
        >

          <RefreshCw
            size={15}
            className={loading ? 'animate-spin' : ''}
          />

          {loading ? 'Refreshing...' : 'Refresh'}

        </button>

      </div>

      {/* Error Message */}

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg bg-red-100 p-3 text-sm text-red-800"
        >

          <AlertCircle
            size={18}
            className="shrink-0"
          />

          {error}

        </div>
      )}

      {/* Loading State */}

      {loading ? (

        <div className="rounded-xl border border-light-green bg-cream py-10 text-center text-sm text-secondary-green">

          Loading delivery history...

        </div>

      ) : !error && (

        <>

          {/* Compact Summary Cards */}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">

            {/* Total Deliveries */}

            <div className="flex items-center justify-between rounded-xl border border-light-green bg-cream p-3">

              <div>

                <p className="text-xs text-secondary-green sm:text-sm">
                  Completed Deliveries
                </p>

                <p className="mt-1 text-2xl font-bold">
                  {completedOrders.length}
                </p>

              </div>

              <div className="rounded-lg bg-light-green p-2.5">

                <CircleCheck size={22} />

              </div>

            </div>

            {/* Total Products */}

            <div className="flex items-center justify-between rounded-xl border border-light-green bg-cream p-3">

              <div>

                <p className="text-xs text-secondary-green sm:text-sm">
                  Products Delivered
                </p>

                <p className="mt-1 text-2xl font-bold">
                  {hasProductDetails
                    ? totalProducts
                    : '—'}
                </p>

                {!hasProductDetails && (
                  <p className="mt-1 text-xs text-secondary-green">
                    Some product details are unavailable.
                  </p>
                )}

              </div>

              <div className="rounded-lg bg-light-green p-2.5">

                <Package size={22} />

              </div>

            </div>

          </div>

          {/* Compact Search Bar */}

          <div className="rounded-xl border border-light-green bg-cream p-3">

            <div className="relative">

              <Search
                size={18}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-secondary-green"
              />

              <input
                type="text"
                aria-label="Search delivery history"
                value={search}
                onChange={(e) =>
                  setSearch(e.target.value)
                }
                placeholder="Search order, customer or location..."
                className="w-full rounded-lg border border-light-green bg-cream py-2 pl-10 pr-3 text-sm outline-none focus:border-primary-green"
              />

            </div>

          </div>

          {/* Delivery Count */}

          <p className="text-xs text-secondary-green sm:text-sm">

            Showing {filteredOrders.length} of{' '}
            {completedOrders.length} completed deliveries

          </p>

          {/* Empty State */}

          {filteredOrders.length === 0 ? (

            <div className="rounded-xl border border-light-green bg-cream py-10 text-center">

              <History
                size={36}
                className="mx-auto mb-3 text-secondary-green"
              />

              <h2 className="text-lg font-bold">
                No Completed Deliveries
              </h2>

              <p className="mt-1 text-sm text-secondary-green">

                {search.trim()
                  ? 'No deliveries match your search.'
                  : 'Your completed deliveries will appear here.'}

              </p>

            </div>

          ) : (

            // =========================================
            // COMPACT RESPONSIVE DELIVERY CARDS
            // =========================================

            <div className="grid grid-cols-1 items-start gap-3 md:grid-cols-2 xl:grid-cols-3">

              {filteredOrders.map((delivery) => {
                const order = delivery.order
                const items = order?.items || []

                return (

                  <article
                    key={delivery.id}
                    className="min-w-0 overflow-hidden rounded-xl border border-light-green bg-cream"
                  >

                    {/* Order Header */}

                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-light-green bg-light-green/30 px-3 py-3">

                      <h2 className="min-w-0 break-all text-sm font-bold">

                        #{order?.order_number || delivery.order_id}

                      </h2>

                      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-green-100 px-2 py-1 text-xs font-semibold text-green-800">

                        <CircleCheck size={13} />

                        Delivered

                      </span>

                    </div>

                    {/* Card Content */}

                    <div className="space-y-3 p-3">

                      {/* Customer */}

                      <div className="flex items-start gap-2">

                        <UserRound
                          size={17}
                          className="mt-0.5 shrink-0"
                        />

                        <div className="min-w-0">

                          <p className="text-xs text-secondary-green">
                            Customer
                          </p>

                          <p className="break-words text-sm font-semibold">

                            {order?.shipping_recipient_name ||
                              'Customer unavailable'}

                          </p>

                        </div>

                      </div>

                      {/* Delivery Location */}

                      <div className="flex items-start gap-2">

                        <MapPin
                          size={17}
                          className="mt-0.5 shrink-0"
                        />

                        <div className="min-w-0">

                          <p className="text-xs text-secondary-green">
                            Delivery Location
                          </p>

                          <p className="break-words text-sm leading-snug">

                            {getLocation(order)}

                          </p>

                        </div>

                      </div>

                      {/* Delivery Date */}

                      <div className="flex items-start gap-2">

                        <CalendarDays
                          size={17}
                          className="mt-0.5 shrink-0"
                        />

                        <div className="min-w-0">

                          <p className="text-xs text-secondary-green">
                            Delivered On
                          </p>

                          <p className="text-sm font-medium">

                            {formatDate(delivery.delivered_at)}

                          </p>

                        </div>

                      </div>

                      {/* Delivered Products */}

                      <div className="border-t border-light-green pt-2">

                        <h3 className="mb-1 flex items-center gap-2 text-sm font-semibold">

                          <Package size={16} />

                          Delivered Products

                        </h3>

                        {items.length === 0 ? (

                          <p className="text-xs text-secondary-green">
                            Product details unavailable.
                          </p>

                        ) : (

                          items.map((item) => (

                            <div
                              key={item.id}
                              className="flex items-start justify-between gap-2 py-1.5 text-sm"
                            >

                              <span className="min-w-0 break-words">

                                {item.product_name || 'Product'}

                              </span>

                              <span className="shrink-0 text-xs font-medium">

                                Qty: {item.quantity}

                              </span>

                            </div>

                          ))

                        )}

                      </div>

                    </div>

                  </article>

                )
              })}

            </div>

          )}

        </>

      )}

    </div>
  )
}

// =========================================
// MAIN AUTHENTICATED COMPONENT
// =========================================

function DeliveryHistory({ preview = false }) {
  const {
    user,
    session,
    profile,
    loading,
  } = useAuth()

  const accountId =
    user?.id || session?.user?.id

  if (preview) {
    return (
      <div className="rounded-xl border border-light-green bg-cream p-6 text-center">

        Please sign in to a real delivery staff account.

      </div>
    )
  }

  if (loading) {
    return (
      <p className="py-10 text-center text-secondary-green">

        Loading delivery history...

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
      <div className="rounded-xl border border-light-green bg-cream p-6 text-center">

        <History
          size={36}
          className="mx-auto mb-3 text-secondary-green"
        />

        <h1 className="text-lg font-bold">

          Delivery Staff Account Unavailable

        </h1>

        <p className="mt-2 text-sm text-secondary-green">

          Please contact the administrator.

        </p>

      </div>
    )
  }

  return (
    <DeliveryHistoryPage
      key={accountId}
      profile={profile}
    />
  )
}

export default DeliveryHistory