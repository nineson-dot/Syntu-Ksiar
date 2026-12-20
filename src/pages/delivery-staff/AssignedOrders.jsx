import { useEffect, useState } from 'react'

import {
  ClipboardList,
  Search,
  Package,
  MapPin,
  Phone,
  UserRound,
  Truck,
  CircleCheck,
  RefreshCw,
  CreditCard,
  AlertCircle,
} from 'lucide-react'

import { useAuth } from '../../hooks/useAuth.js'
import { supabase } from '../../lib/supabase.js'

// =========================================
// STATUS LABELS
// =========================================

const STATUS_LABELS = {
  confirmed: 'Confirmed',
  processing: 'Processing',
  ready_for_dispatch: 'Packed',
  out_for_delivery: 'Out for Delivery',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
  failed: 'Delivery Failed',
  accepted: 'Accepted',
}

// =========================================
// STATUS COLORS
// =========================================

const STATUS_STYLES = {
  confirmed: 'bg-blue-100 text-blue-800',
  processing: 'bg-light-green text-primary-green',
  ready_for_dispatch: 'bg-purple-100 text-purple-800',
  out_for_delivery: 'bg-blue-100 text-blue-800',
  delivered: 'bg-green-100 text-green-800',
  cancelled: 'bg-red-100 text-red-800',
  failed: 'bg-red-100 text-red-800',
  accepted: 'bg-green-100 text-green-800',
}

// =========================================
// FORMAT ADDRESS
// =========================================

function getAddress(order) {
  if (!order) return 'Address unavailable'

  return [
    order.shipping_address_line1,
    order.shipping_address_line2,
    order.shipping_locality,
    order.shipping_city,
    order.shipping_district,
    order.shipping_state,
    order.shipping_postal_code,
  ]
    .filter(Boolean)
    .join(', ') || 'Address unavailable'
}

// =========================================
// GET CURRENT STATUS
// =========================================

function getStatus(delivery) {
  if (delivery.order?.status === 'cancelled') {
    return 'cancelled'
  }

  if (delivery.status === 'delivered') {
    return 'delivered'
  }

  if (delivery.status === 'failed') {
    return 'failed'
  }

  if (delivery.status === 'in_transit') {
    return 'out_for_delivery'
  }

  return delivery.order?.status || delivery.status
}

// =========================================
// GET AVAILABLE DELIVERY ACTION
// =========================================

function getNextAction(delivery) {
  if (!delivery.order) return null

  // Processing -> Packed

  if (
    delivery.status === 'accepted' &&
    delivery.order.status === 'processing'
  ) {
    return {
      label: 'Mark as Packed',
      status: 'ready_for_dispatch',
      Icon: Package,
    }
  }

  // Packed -> Out for Delivery

  if (
    delivery.status === 'accepted' &&
    delivery.order.status === 'ready_for_dispatch'
  ) {
    return {
      label: 'Start Delivery',
      status: 'in_transit',
      Icon: Truck,
    }
  }

  // Out for Delivery -> Delivered

  if (
    delivery.status === 'in_transit' &&
    delivery.order.status === 'out_for_delivery'
  ) {
    return {
      label: 'Mark as Delivered',
      status: 'delivered',
      Icon: CircleCheck,
    }
  }

  return null
}

// =========================================
// LOAD REAL ASSIGNED ORDERS
// =========================================

async function loadAssignedOrders(staffId) {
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
        delivery_notes,
        order:orders!deliveries_order_id_fkey (
          id,
          order_number,
          status,
          created_at,
          shipping_recipient_name,
          shipping_phone,
          shipping_address_line1,
          shipping_address_line2,
          shipping_locality,
          shipping_city,
          shipping_district,
          shipping_state,
          shipping_postal_code,
          shipping_landmark,
          items:order_items (
            id,
            product_name,
            quantity
          )
        )
      `)
      .eq('delivery_staff_id', staffId)
      .in('status', [
        'accepted',
        'in_transit',
        'delivered',
        'failed',
      ])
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

// =========================================
// ASSIGNED ORDERS PAGE
// =========================================

function AssignedOrdersPage({ profile }) {
  const staffId = profile.id

  const [deliveries, setDeliveries] = useState([])
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('active')

  const [loading, setLoading] = useState(true)
  const [updatingId, setUpdatingId] = useState(null)

  const [error, setError] = useState('')
  const [loadError, setLoadError] = useState('')
  const [success, setSuccess] = useState('')

  const [refreshVersion, setRefreshVersion] =
    useState(0)

  // =========================================
  // REFRESH ORDERS
  // =========================================

  function refresh() {
    setLoading(true)

    setRefreshVersion(
      (previous) => previous + 1
    )
  }

  // =========================================
  // LOAD ORDERS FROM SUPABASE
  // =========================================

  useEffect(() => {
    let cancelled = false

    async function loadOrders() {
      try {
        const data = await loadAssignedOrders(staffId)

        if (cancelled) return

        setDeliveries(data)
        setLoadError('')
      } catch (err) {
        if (cancelled) return

        setLoadError(
          err instanceof Error
            ? err.message
            : 'Unable to load assigned orders.'
        )
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }

    loadOrders()

    return () => {
      cancelled = true
    }
  }, [staffId, refreshVersion])

  // =========================================
  // SEARCH AND FILTER ORDERS
  // =========================================

  const filteredOrders = deliveries.filter(
    (delivery) => {
      const order = delivery.order

      const currentStatus = getStatus(delivery)

      const query = search.trim().toLowerCase()

      const matchesSearch = [
        delivery.order_id,
        order?.order_number,
        order?.shipping_recipient_name,
        order?.shipping_phone,
        order?.shipping_locality,
        order?.shipping_city,
        order?.shipping_district,
      ].some((value) =>
        String(value ?? '')
          .toLowerCase()
          .includes(query)
      )

      const matchesStatus =
        status === 'all' ||
        (
          status === 'active' &&
          ['accepted', 'in_transit'].includes(
            delivery.status
          ) &&
          !['cancelled', 'delivered'].includes(
            currentStatus
          )
        ) ||
        currentStatus === status

      return matchesSearch && matchesStatus
    }
  )

  // =========================================
  // UPDATE DELIVERY STATUS
  // =========================================

  async function handleUpdateStatus(delivery) {
    const action = getNextAction(delivery)

    if (!action || updatingId || loading) {
      return
    }

    setError('')
    setSuccess('')

    // Confirm packing.

    if (
      action.status === 'ready_for_dispatch' &&
      !window.confirm(
        'Confirm that all products have been packed for delivery?'
      )
    ) {
      return
    }

    // Confirm starting delivery.

    if (
      action.status === 'in_transit' &&
      !window.confirm(
        'Start this delivery? For real orders, confirm that payment has been verified by the administrator before proceeding.'
      )
    ) {
      return
    }

    // Confirm completed delivery.

    if (
      action.status === 'delivered' &&
      !window.confirm(
        'Confirm that this order has been delivered to the customer?'
      )
    ) {
      return
    }

    setUpdatingId(delivery.id)

    try {

      // =========================================
      // MARK AS PACKED
      // =========================================

      if (action.status === 'ready_for_dispatch') {

        const { data, error } = await supabase.rpc(
          'mark_order_packed',
          {
            p_order_id: delivery.order_id,
          }
        )

        if (error) {
          throw new Error(error.message)
        }

        if (data !== delivery.order_id) {
          throw new Error(
            'Unable to verify packing. Please refresh and check the order.'
          )
        }

      } else {

        // =========================================
        // START DELIVERY OR MARK DELIVERED
        // =========================================

        const { data, error } = await supabase
          .from('deliveries')
          .update({
            status: action.status,
          })
          .eq('id', delivery.id)
          .eq('delivery_staff_id', staffId)
          .eq('status', delivery.status)
          .select('id, status')
          .maybeSingle()

        if (error) {
          throw new Error(error.message)
        }

        if (!data || data.status !== action.status) {
          throw new Error(
            'Delivery status has changed. Please refresh and try again.'
          )
        }
      }

      // =========================================
      // VERIFY ORDER STATUS
      // =========================================

      const {
        data: updatedOrder,
        error: orderError,
      } = await supabase
        .from('orders')
        .select('status')
        .eq('id', delivery.order_id)
        .maybeSingle()

      const expectedOrderStatus =
        action.status === 'ready_for_dispatch'
          ? 'ready_for_dispatch'
          : action.status === 'in_transit'
            ? 'out_for_delivery'
            : 'delivered'

      if (
        orderError ||
        !updatedOrder ||
        updatedOrder.status !== expectedOrderStatus
      ) {
        throw new Error(
          'The update was submitted, but the order status could not be verified. Please refresh and contact the administrator if needed.'
        )
      }

      // =========================================
      // SUCCESS MESSAGE
      // =========================================

      setSuccess(
        `Order #${
          delivery.order?.order_number ||
          delivery.order_id
        } ${
          action.status === 'ready_for_dispatch'
            ? 'packed successfully.'
            : action.status === 'in_transit'
              ? 'is now out for delivery.'
              : 'delivered successfully.'
        }`
      )

    } catch (err) {

      setError(
        err instanceof Error
          ? err.message
          : 'Unable to update delivery status.'
      )

    } finally {

      setUpdatingId(null)

      refresh()

    }
  }

  // =========================================
  // PAGE INTERFACE
  // =========================================

  return (
    <div className="space-y-6 text-primary-green">

      {/* Page Heading */}

      <div className="flex flex-wrap items-center justify-between gap-4">

        <div>

          <h1 className="text-2xl sm:text-3xl font-bold">
            Assigned Orders
          </h1>

          <p className="mt-2 text-sm text-secondary-green">
            View and manage your accepted deliveries.
          </p>

        </div>

        <button
          type="button"
          onClick={refresh}
          disabled={loading || Boolean(updatingId)}
          className="inline-flex items-center gap-2 bg-cream border border-light-green rounded-lg px-4 py-2.5 hover:bg-light-green disabled:opacity-50"
        >
          <RefreshCw
            size={17}
            className={loading ? 'animate-spin' : ''}
          />

          {loading ? 'Refreshing...' : 'Refresh'}
        </button>

      </div>

      {/* =========================================
          SEARCH AND FILTER
          ========================================= */}

      <div className="bg-cream border border-light-green rounded-xl p-4 flex flex-col sm:flex-row gap-4">

        <div className="relative flex-1">

          <Search
            size={20}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-secondary-green"
          />

          <input
            type="text"
            aria-label="Search assigned orders"
            value={search}
            onChange={(e) =>
              setSearch(e.target.value)
            }
            placeholder="Search order or customer..."
            className="w-full bg-cream border border-light-green rounded-lg pl-11 pr-4 py-3 outline-none focus:border-primary-green"
          />

        </div>

        <select
          value={status}
          aria-label="Filter by order status"
          onChange={(e) =>
            setStatus(e.target.value)
          }
          className="bg-cream border border-light-green rounded-lg px-4 py-3 outline-none"
        >

          <option value="active">
            Active Orders
          </option>

          <option value="all">
            All Orders
          </option>

          <option value="confirmed">
            Confirmed
          </option>

          <option value="processing">
            Processing
          </option>

          <option value="ready_for_dispatch">
            Packed
          </option>

          <option value="out_for_delivery">
            Out for Delivery
          </option>

          <option value="delivered">
            Delivered
          </option>

          <option value="cancelled">
            Cancelled
          </option>

          <option value="failed">
            Delivery Failed
          </option>

        </select>

      </div>

      {/* =========================================
          SUCCESS MESSAGE
          ========================================= */}

      {success && (
        <div
          role="status"
          className="flex items-center gap-3 bg-green-100 text-green-800 rounded-lg p-4"
        >
          <CircleCheck size={20} />

          {success}
        </div>
      )}

      {/* =========================================
          ERROR MESSAGE
          ========================================= */}

      {(error || loadError) && (
        <div
          role="alert"
          className="flex items-start gap-3 bg-red-100 text-red-800 rounded-lg p-4"
        >
          <AlertCircle
            size={20}
            className="shrink-0"
          />

          {error || loadError}
        </div>
      )}

      {/* =========================================
          LOADING STATE
          ========================================= */}

      {loading ? (

        <div className="bg-cream border border-light-green rounded-2xl py-16 text-center text-secondary-green">

          Loading assigned orders...

        </div>

      ) : !loadError && (

        <>

          <p className="text-sm text-secondary-green">

            Showing {filteredOrders.length} of{' '}
            {deliveries.length} assigned orders

          </p>

          {/* Empty State */}

          {filteredOrders.length === 0 ? (

            <div className="bg-cream border border-light-green rounded-2xl py-16 text-center">

              <ClipboardList
                size={48}
                className="mx-auto mb-4 text-secondary-green"
              />

              <h2 className="text-xl font-bold">
                No Orders Found
              </h2>

              <p className="mt-2 text-sm text-secondary-green">
                There are no assigned orders matching
                your selection.
              </p>

            </div>

          ) : (

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">

              {filteredOrders.map((delivery) => {

                const order = delivery.order

                const currentStatus =
                  getStatus(delivery)

                const action =
                  getNextAction(delivery)

                const items = order?.items || []

                const phone = String(
                  order?.shipping_phone || ''
                ).trim()

                const dialablePhone =
                  /^\+?[\d\s()-]+$/.test(phone)
                    ? phone.replace(/[^\d+]/g, '')
                    : ''

                const date =
                  order?.created_at ||
                  delivery.assigned_at

                return (

                  <article
                    key={delivery.id}
                    className="bg-cream border border-light-green rounded-2xl overflow-hidden flex flex-col"
                  >

                    {/* =========================================
                        ORDER HEADER
                        ========================================= */}

                    <div className="p-5 bg-light-green/30 border-b border-light-green flex flex-wrap justify-between items-center gap-3">

                      <div>

                        <h2 className="font-bold text-lg">
                          #{order?.order_number || delivery.order_id}
                        </h2>

                        <p className="text-xs text-secondary-green mt-1">

                          {date
                            ? new Date(date).toLocaleString('en-IN')
                            : 'Date unavailable'}

                        </p>

                      </div>

                      {/* Order Status Badge */}

                      <span
                        className={`rounded-full px-3 py-1 text-xs font-semibold ${
                          STATUS_STYLES[currentStatus] ||
                          'bg-light-green'
                        }`}
                      >
                        {STATUS_LABELS[currentStatus] ||
                          currentStatus}
                      </span>

                    </div>

                    {/* =========================================
                        ORDER DETAILS
                        ========================================= */}

                    <div className="p-5 space-y-5 flex-1">

                      {/* Delivery Accepted */}

                      {delivery.status === 'accepted' && (

                        <div className="flex items-center gap-2 rounded-lg p-3 text-sm font-medium bg-green-100 text-green-800">

                          <CircleCheck size={18} />

                          Delivery Accepted

                        </div>

                      )}

                      {!order && (

                        <p className="text-sm text-secondary-green">
                          Order details are unavailable.
                        </p>

                      )}

                      {/* =========================================
                          CUSTOMER DETAILS
                          ========================================= */}

                      <div className="flex items-start gap-3">

                        <UserRound
                          size={22}
                          className="shrink-0"
                        />

                        <div>

                          <p className="text-xs text-secondary-green">
                            Customer
                          </p>

                          <h3 className="font-semibold">
                            {order?.shipping_recipient_name ||
                              'Customer unavailable'}
                          </h3>

                        </div>

                      </div>

                      {/* =========================================
                          PHONE NUMBER
                          ========================================= */}

                      <div className="flex items-start gap-3">

                        <Phone
                          size={20}
                          className="shrink-0"
                        />

                        <div>

                          <p className="text-xs text-secondary-green">
                            Phone Number
                          </p>

                          {dialablePhone ? (

                            <a
                              href={`tel:${dialablePhone}`}
                              className="font-semibold hover:underline"
                            >
                              {phone}
                            </a>

                          ) : (

                            <p className="text-sm">
                              {phone || 'Not provided'}
                            </p>

                          )}

                        </div>

                      </div>

                      {/* =========================================
                          DELIVERY ADDRESS
                          ========================================= */}

                      <div className="flex items-start gap-3">

                        <MapPin
                          size={22}
                          className="shrink-0"
                        />

                        <div>

                          <p className="text-xs text-secondary-green">
                            Delivery Address
                          </p>

                          <p className="text-sm mt-1 leading-relaxed">
                            {getAddress(order)}
                          </p>

                          {order?.shipping_landmark && (

                            <p className="text-sm mt-2">

                              <span className="font-semibold">
                                Landmark:{' '}
                              </span>

                              {order.shipping_landmark}

                            </p>

                          )}

                        </div>

                      </div>

                      {/* =========================================
                          ORDERED PRODUCTS
                          ========================================= */}

                      <div className="border-t border-light-green pt-4">

                        <h3 className="flex items-center gap-2 font-semibold mb-3">

                          <Package size={19} />

                          Ordered Products

                        </h3>

                        {items.length === 0 ? (

                          <p className="text-sm text-secondary-green">
                            Product details unavailable.
                          </p>

                        ) : (

                          items.map((item) => (

                            <div
                              key={item.id}
                              className="flex justify-between gap-3 py-2 text-sm"
                            >

                              <span>
                                {item.product_name || 'Product'}
                              </span>

                              <span className="font-medium">
                                Qty: {item.quantity}
                              </span>

                            </div>

                          ))

                        )}

                      </div>

                      {/* =========================================
                          PAYMENT INFORMATION
                          ========================================= */}

                      <div className="border-t border-light-green pt-4 flex flex-wrap items-center justify-between gap-3">

                        <span className="flex items-center gap-2 font-medium text-sm">

                          <CreditCard size={19} />

                          Payment

                        </span>

                        <span className="text-sm text-secondary-green">
                          Managed by administrator
                        </span>

                      </div>

                    </div>

                    {/* =========================================
                        DELIVERY ACTION BUTTON
                        ========================================= */}

                    <div className="p-5 border-t border-light-green">

                      {action ? (

                        <button
                          type="button"
                          disabled={
                            loading || Boolean(updatingId)
                          }
                          onClick={() =>
                            handleUpdateStatus(delivery)
                          }
                          className="w-full inline-flex items-center justify-center gap-2 bg-primary-green text-white rounded-lg py-3 px-4 font-semibold hover:bg-secondary-green transition disabled:opacity-50"
                        >

                          <action.Icon size={19} />

                          {updatingId === delivery.id
                            ? 'Updating...'
                            : action.label}

                        </button>

                      ) : (

                        <p className="text-center text-sm text-secondary-green">

                          {currentStatus === 'delivered'
                            ? 'Delivery completed'
                            : currentStatus === 'cancelled'
                              ? 'Order cancelled'
                              : currentStatus === 'failed'
                                ? 'Delivery failed'
                                : !order
                                  ? 'Order details unavailable'
                                  : currentStatus === 'confirmed'
                                    ? 'Awaiting administrator processing'
                                    : 'No delivery action available'}

                        </p>

                      )}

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

function AssignedOrders({ preview = false }) {
  const {
    user,
    session,
    profile,
    loading,
  } = useAuth()

  const accountId =
    user?.id || session?.user?.id

  // Preview mode restriction.

  if (preview) {

    return (

      <div className="rounded-xl border border-light-green bg-cream p-8 text-center">

        Please sign in to a real delivery staff account.

      </div>

    )

  }

  // Authentication loading.

  if (loading) {

    return (

      <p className="py-10 text-center text-secondary-green">

        Loading assigned orders...

      </p>

    )

  }

  // Verify delivery staff account.

  if (
    !accountId ||
    !profile ||
    profile.id !== accountId ||
    profile.role !== 'delivery_staff' ||
    !profile.is_active
  ) {

    return (

      <div className="rounded-2xl border border-light-green bg-cream p-10 text-center">

        <Truck
          size={44}
          className="mx-auto mb-4 text-secondary-green"
        />

        <h1 className="text-xl font-bold">
          Delivery Staff Account Unavailable
        </h1>

        <p className="mt-3 text-secondary-green">
          Please contact the administrator.
        </p>

      </div>

    )

  }

  return (

    <AssignedOrdersPage
      key={accountId}
      profile={profile}
    />

  )
}

export default AssignedOrders