import { useEffect, useState, useRef } from 'react'
import { useOutletContext } from 'react-router-dom'
import {
  ShoppingBag,
  Clock,
  CircleCheck,
  IndianRupee,
  Search,
  Eye,
  X,
  MapPin,
  UserRound,
  CreditCard,
  CheckCircle2,
  AlertCircle,
  Truck,
} from 'lucide-react'

import { useAuth } from '../../hooks/useAuth.js'

import {
  orderService,
  ORDER_STATUS_LABELS,
  ALLOWED_NEXT_ORDER_STATUSES,
  PAYMENT_STATUS_LABELS,
  DELIVERY_STATUS_LABELS,
} from '../../services/orderService.js'

import {
  getPaymentMethodLabel,
  PAYMENT_METHODS,
} from '../../services/storeSettingsService.js'

const inputStyle =
  'w-full rounded-lg border border-light-green bg-cream px-3.5 py-2.5 outline-none focus:border-primary-green'

// =========================================
// FORMAT MONEY
// =========================================

function formatMoney(value) {
  return Number(value || 0).toLocaleString('en-IN', {
    style: 'currency',
    currency: 'INR',
  })
}

// =========================================
// FORMAT DATE AND TIME
// =========================================

function formatDateTime(value) {
  if (!value) return '—'

  return new Date(value).toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  })
}

// =========================================
// ORDER STATUS BADGE
// =========================================

function OrderStatusBadge({ status }) {
  const styles = {
    pending: 'bg-amber-100 text-amber-800',
    confirmed: 'bg-blue-100 text-blue-800',
    processing: 'bg-indigo-100 text-indigo-800',
    ready_for_dispatch: 'bg-purple-100 text-purple-800',
    out_for_delivery: 'bg-cyan-100 text-cyan-800',
    delivered: 'bg-green-100 text-green-800',
    cancelled: 'bg-red-100 text-red-700',
  }

  return (
    <span
      className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${
        styles[status] || 'bg-beige text-primary-green'
      }`}
    >
      {ORDER_STATUS_LABELS[status] || status}
    </span>
  )
}

// =========================================
// PAYMENT STATUS BADGE
// =========================================

function PaymentStatusBadge({ status }) {
  const styles = {
    paid: 'bg-green-100 text-green-800',
    pending: 'bg-amber-100 text-amber-800',
    failed: 'bg-red-100 text-red-700',
    refunded: 'bg-gray-100 text-gray-700',
  }

  return (
    <span
      className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${
        styles[status] || 'bg-beige text-primary-green'
      }`}
    >
      {PAYMENT_STATUS_LABELS[status] || status || 'Pending'}
    </span>
  )
}

// =========================================
// DISTRICT MATCHING
// =========================================

function normalizeDistrict(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ')
}

function matchesOrderDistrict(staff, order) {
  const orderDistrict = normalizeDistrict(
    order?.shipping_district
  )

  if (!orderDistrict) {
    return false
  }

  return (staff.districts || []).some(
    (district) =>
      normalizeDistrict(district) === orderDistrict
  )
}

// =========================================
// RANK AVAILABLE DELIVERY STAFF
// =========================================

function rankDeliveryStaff(staffRecords, order) {
  return [...staffRecords].sort((a, b) => {
    const aMatches = matchesOrderDistrict(a, order)
    const bMatches = matchesOrderDistrict(b, order)

    // Matching districts come first.

    if (aMatches !== bMatches) {
      return aMatches ? -1 : 1
    }

    // Prioritize staff with fewer active assignments.

    return (
      (a.activeAssignmentCount || 0) -
        (b.activeAssignmentCount || 0) ||
      String(a.full_name || '').localeCompare(
        String(b.full_name || '')
      )
    )
  })
}

// =========================================
// FORMAT STAFF OPTION
// =========================================

function formatStaffOption(staff) {
  const districts =
    (staff.districts || []).join(', ') ||
    'No preferred district'

  return [
    staff.full_name || 'Delivery Staff',
    districts,
    `${staff.activeAssignmentCount || 0} active`,
    staff.onDelivery ? 'On Delivery' : 'Available',
  ].join(' — ')
}

// =========================================
// MAIN ORDERS COMPONENT
// =========================================

function Orders() {

    const { orderRefreshVersion = 0 } =
    useOutletContext() ?? {}

  const { user } = useAuth()

  const [orders, setOrders] = useState([])
  const [deliveryStaff, setDeliveryStaff] = useState([])

  const [
    loadingDeliveryStaff,
    setLoadingDeliveryStaff,
  ] = useState(false)

  const [
    deliveryStaffError,
    setDeliveryStaffError,
  ] = useState('')

  const staffRequestRef = useRef(0)

  const [loading, setLoading] = useState(true)
  const [pageError, setPageError] = useState('')
  const [pageSuccess, setPageSuccess] = useState('')

  const [search, setSearch] = useState('')

  const [
    orderStatusFilter,
    setOrderStatusFilter,
  ] = useState('all')

  const [
    paymentStatusFilter,
    setPaymentStatusFilter,
  ] = useState('all')

  const [selectedOrder, setSelectedOrder] = useState(null)

  const [
    nextOrderStatus,
    setNextOrderStatus,
  ] = useState('')

  const [cancelReason, setCancelReason] = useState('')

  const [
    selectedStaffId,
    setSelectedStaffId,
  ] = useState('')

  const [
    assigningDelivery,
    setAssigningDelivery,
  ] = useState(false)

  const [paymentRef, setPaymentRef] = useState('')
  const [paymentNotes, setPaymentNotes] = useState('')

  const [
    updatingOrder,
    setUpdatingOrder,
  ] = useState(false)

  const [
    recordingPayment,
    setRecordingPayment,
  ] = useState(false)

  const [modalError, setModalError] = useState('')

  // =========================================
  // RECOMMENDED DELIVERY STAFF
  // =========================================

  const rankedStaff = rankDeliveryStaff(
    deliveryStaff,
    selectedOrder
  )

  const recommendedStaff = rankedStaff.filter(
    (staff) =>
      matchesOrderDistrict(staff, selectedOrder)
  )

  const otherAvailableStaff = rankedStaff.filter(
    (staff) =>
      !matchesOrderDistrict(staff, selectedOrder)
  )

  const selectedStaffMember = rankedStaff.find(
    (staff) => staff.id === selectedStaffId
  )

   // =========================================
  // LOAD AND AUTOMATICALLY REFRESH ORDERS
  // =========================================

  const pauseOrderRefresh =
    Boolean(selectedOrder) ||
    updatingOrder ||
    assigningDelivery ||
    recordingPayment

  useEffect(() => {
    // Avoid interrupting the admin while managing
    // an order or performing an operation.

    if (pauseOrderRefresh) return

    let active = true

    async function loadOrders() {
      try {
        const ordersData =
          await orderService.listAdminOrders()

        if (active) {
          setOrders(ordersData)
          setPageError('')
        }
      } catch (err) {
        if (active) {
          setPageError(
            err instanceof Error
              ? err.message
              : 'Unable to load orders.'
          )
        }
      } finally {
        if (active) {
          setLoading(false)
        }
      }
    }

    void loadOrders()

    return () => {
      active = false
    }
  }, [orderRefreshVersion, pauseOrderRefresh])

  // =========================================
  // LOAD AVAILABLE DELIVERY STAFF
  // =========================================

  const loadAssignableStaff = async (order) => {
    const requestId = ++staffRequestRef.current

    setLoadingDeliveryStaff(true)
    setDeliveryStaffError('')
    setDeliveryStaff([])
    setSelectedStaffId('')

    try {
      const staffData =
        await orderService.listActiveDeliveryStaff()

      if (requestId !== staffRequestRef.current) {
        return
      }

      const ranked = rankDeliveryStaff(
        staffData,
        order
      )

      setDeliveryStaff(ranked)

      // Automatically select matching staff.
      // Other districts require manual selection.

      const recommended = ranked.find(
        (staff) =>
          matchesOrderDistrict(staff, order)
      )

      setSelectedStaffId(recommended?.id || '')
    } catch (err) {
      if (requestId === staffRequestRef.current) {
        setDeliveryStaffError(
          err instanceof Error
            ? err.message
            : 'Unable to load available delivery staff.'
        )
      }
    } finally {
      if (requestId === staffRequestRef.current) {
        setLoadingDeliveryStaff(false)
      }
    }
  }

  // =========================================
  // OPEN ORDER DETAILS
  // =========================================

  const openOrderModal = (order) => {
    setSelectedOrder(order)

    const allowed =
      ALLOWED_NEXT_ORDER_STATUSES[order.status] || []

    setNextOrderStatus(allowed[0] || '')
    setCancelReason('')

    setPaymentRef(
      order.latestPayment?.transaction_reference || ''
    )

    setPaymentNotes(
      order.latestPayment?.notes || ''
    )

    setModalError('')

    loadAssignableStaff(order)
  }

  // =========================================
  // REFRESH SELECTED ORDER
  // =========================================

  const refreshAndSyncSelected = async (orderId) => {
    const refreshed =
      await orderService.listAdminOrders()

    setOrders(refreshed)

    const updated =
      refreshed.find((order) => order.id === orderId) ||
      null

    setSelectedOrder(updated)

    if (updated) {
      const allowed =
        ALLOWED_NEXT_ORDER_STATUSES[updated.status] || []

      setNextOrderStatus(allowed[0] || '')

      setPaymentRef(
        updated.latestPayment?.transaction_reference || ''
      )

      setPaymentNotes(
        updated.latestPayment?.notes || ''
      )
    }
  }

  // =========================================
  // UPDATE ORDER STATUS
  // =========================================

  const handleUpdateOrderStatus = async () => {
    if (
      !selectedOrder ||
      !nextOrderStatus ||
      updatingOrder
    ) {
      return
    }

    const label =
      ORDER_STATUS_LABELS[nextOrderStatus] ||
      nextOrderStatus

    if (
      !window.confirm(
        `Update order ${selectedOrder.order_number} status to "${label}"?` +
          (nextOrderStatus === 'cancelled'
            ? ' Product stock will be restored automatically.'
            : '')
      )
    ) {
      return
    }

    setUpdatingOrder(true)
    setModalError('')
    setPageSuccess('')

    try {
      await orderService.updateOrderStatus(
        selectedOrder.id,
        nextOrderStatus,
        cancelReason
      )

      await refreshAndSyncSelected(selectedOrder.id)

      setPageSuccess(
        `Order ${selectedOrder.order_number} updated to ${label}.`
      )
    } catch (err) {
      setModalError(
        err instanceof Error
          ? err.message
          : 'Unable to update order status.'
      )
    } finally {
      setUpdatingOrder(false)
    }
  }

  // =========================================
  // ASSIGN DELIVERY STAFF
  // =========================================

  const handleAssignDelivery = async () => {
    if (
      !selectedOrder ||
      !selectedStaffId ||
      assigningDelivery ||
      loadingDeliveryStaff
    ) {
      return
    }

    const staffMember = deliveryStaff.find(
      (staff) => staff.id === selectedStaffId
    )

    if (!staffMember) {
      setModalError(
        'Please select an available delivery staff member.'
      )
      return
    }

    const sameDistrict = matchesOrderDistrict(
      staffMember,
      selectedOrder
    )

    let confirmationMessage =
      `Assign order ${selectedOrder.order_number} to "${staffMember.full_name}"?`

    // Manual cross-district assignment warning.

    if (!sameDistrict) {
      confirmationMessage +=
        `\n\nThis staff member does not have a preferred area in ${
          selectedOrder.shipping_district ||
          'the customer’s district'
        }.\n\nDo you want to proceed with manual assignment?`
    }

    // Existing workload warning.

    if (staffMember.activeAssignmentCount > 0) {
      confirmationMessage +=
        `\n\nThis staff member already has ${staffMember.activeAssignmentCount} active assignment(s).`
    }

    if (!window.confirm(confirmationMessage)) {
      return
    }

    setAssigningDelivery(true)
    setModalError('')
    setPageSuccess('')

    try {
      await orderService.assignDelivery({
        orderId: selectedOrder.id,
        deliveryStaffId: selectedStaffId,
        assignedBy: user?.id || null,
      })

      try {
        await refreshAndSyncSelected(selectedOrder.id)

        setPageSuccess(
          `Order ${selectedOrder.order_number} assigned to ${staffMember.full_name} successfully.`
        )
      } catch {
        setPageSuccess(
          'Delivery assignment was saved successfully. Refresh the page to see the updated order.'
        )

        setSelectedOrder(null)
      }
    } catch (err) {
      setModalError(
        err instanceof Error
          ? err.message
          : 'Unable to assign delivery.'
      )

      // Reload staff availability when assignment fails.

      await loadAssignableStaff(selectedOrder)
    } finally {
      setAssigningDelivery(false)
    }
  }

  // =========================================
  // RECORD MANUAL PAYMENT
  // =========================================

  const handleRecordPayment = async (targetStatus) => {
    if (
      !selectedOrder?.latestPayment ||
      recordingPayment
    ) {
      return
    }

    const payment = selectedOrder.latestPayment

    const requiresRef =
      targetStatus === 'paid' &&
      PAYMENT_METHODS[payment.payment_method]
        ?.requiresReference

    if (requiresRef && !paymentRef.trim()) {
      setModalError(
        `Please enter a transaction reference for ${getPaymentMethodLabel(
          payment.payment_method
        )}.`
      )

      return
    }

    if (
      !window.confirm(
        `Mark payment for order ${
          selectedOrder.order_number
        } (${formatMoney(payment.amount)}) as "${targetStatus.toUpperCase()}"?`
      )
    ) {
      return
    }

    setRecordingPayment(true)
    setModalError('')
    setPageSuccess('')

    try {
      await orderService.recordManualPayment({
        paymentId: payment.id,
        status: targetStatus,
        transactionReference: paymentRef,
        notes: paymentNotes,
      })

      await refreshAndSyncSelected(selectedOrder.id)

      setPageSuccess(
        `Payment for ${selectedOrder.order_number} recorded as ${targetStatus.toUpperCase()}.`
      )
    } catch (err) {
      setModalError(
        err instanceof Error
          ? err.message
          : 'Unable to record payment.'
      )
    } finally {
      setRecordingPayment(false)
    }
  }

  // =========================================
  // FILTER ORDERS
  // =========================================

  const filteredOrders = orders.filter((order) => {
    const q = search.trim().toLowerCase()

    const matchesSearch =
      !q ||
      order.order_number.toLowerCase().includes(q) ||
      (order.shipping_recipient_name || '')
        .toLowerCase()
        .includes(q) ||
      (order.customer?.full_name || '')
        .toLowerCase()
        .includes(q) ||
      (order.customer?.email || '')
        .toLowerCase()
        .includes(q) ||
      (order.shipping_phone || '')
        .toLowerCase()
        .includes(q)

    const matchesOrderStatus =
      orderStatusFilter === 'all' ||
      order.status === orderStatusFilter

    const payStatus =
      order.latestPayment?.payment_status || 'pending'

    const matchesPaymentStatus =
      paymentStatusFilter === 'all' ||
      payStatus === paymentStatusFilter

    return (
      matchesSearch &&
      matchesOrderStatus &&
      matchesPaymentStatus
    )
  })

  // =========================================
  // ORDER STATISTICS
  // =========================================

  const totalOrderValue = orders
    .filter((order) => order.status !== 'cancelled')
    .reduce(
      (sum, order) => sum + order.total_amount,
      0
    )

  const stats = [
    {
      title: 'Total Orders',
      value: orders.length,
      Icon: ShoppingBag,
    },
    {
      title: 'Pending Orders',
      value: orders.filter(
        (order) => order.status === 'pending'
      ).length,
      Icon: Clock,
    },
    {
      title: 'Paid Orders',
      value: orders.filter(
        (order) =>
          order.latestPayment?.payment_status === 'paid'
      ).length,
      Icon: CircleCheck,
    },
    {
      title: 'Order Value',
      value: formatMoney(totalOrderValue),
      Icon: IndianRupee,
    },
  ]

  // =========================================
  // USER INTERFACE
  // =========================================

  return (
    <div className="space-y-6">

      {/* Page Header */}

      <div>
        <h1 className="text-3xl font-bold text-primary-green">
          Orders
        </h1>

        <p className="mt-2 text-secondary-green">
          Review incoming customer orders, update
          fulfillment status, and record manual payments.
        </p>
      </div>

      {/* Page Error */}

      {pageError && (
        <div
          role="alert"
          className="bg-red-50 border border-red-200 text-red-700 rounded-xl p-4 flex items-center justify-between text-sm"
        >
          <span className="flex items-center gap-2">
            <AlertCircle size={18} />
            {pageError}
          </span>

          <button
            type="button"
            onClick={() => setPageError('')}
            className="cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {/* Success Message */}

      {pageSuccess && (
        <div
          role="status"
          className="bg-light-green text-primary-green rounded-xl p-4 flex items-center justify-between text-sm font-medium"
        >
          <span className="flex items-center gap-2">
            <CheckCircle2 size={18} />
            {pageSuccess}
          </span>

          <button
            type="button"
            onClick={() => setPageSuccess('')}
            className="cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {/* Statistics Cards */}

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
        {stats.map(({ title, value, Icon }) => (
          <div
            key={title}
            className="bg-cream border border-light-green rounded-xl p-5 flex items-center justify-between"
          >
            <div>
              <p className="text-sm text-secondary-green">
                {title}
              </p>

              <h2 className="text-2xl font-bold mt-2">
                {value}
              </h2>
            </div>

            <div className="bg-light-green p-3.5 rounded-xl">
              <Icon size={23} />
            </div>
          </div>
        ))}
      </div>

      {/* Filters and Orders Table */}

      <div className="bg-cream border border-light-green rounded-xl p-5 space-y-5">

        {/* Search and Filters */}

        <div className="flex flex-wrap gap-3">

          <div className="relative flex-1 min-w-[220px]">
            <Search
              size={18}
              className="absolute left-3.5 top-3 text-secondary-green"
            />

            <input
              type="text"
              placeholder="Search order #, customer, email or phone..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className={`${inputStyle} pl-10`}
            />
          </div>

          <select
            aria-label="Filter by order status"
            value={orderStatusFilter}
            onChange={(e) =>
              setOrderStatusFilter(e.target.value)
            }
            className="rounded-lg border border-light-green bg-cream px-4 py-2.5"
          >
            <option value="all">
              All Order Statuses
            </option>

            {Object.entries(ORDER_STATUS_LABELS).map(
              ([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              )
            )}
          </select>

          <select
            aria-label="Filter by payment status"
            value={paymentStatusFilter}
            onChange={(e) =>
              setPaymentStatusFilter(e.target.value)
            }
            className="rounded-lg border border-light-green bg-cream px-4 py-2.5"
          >
            <option value="all">
              All Payment Statuses
            </option>

            {Object.entries(PAYMENT_STATUS_LABELS).map(
              ([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              )
            )}
          </select>
        </div>

        {/* Orders Table */}

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">

            <thead className="bg-light-green">
              <tr>
                <th className="p-3.5">Order #</th>
                <th className="p-3.5">Customer</th>
                <th className="p-3.5">Items</th>
                <th className="p-3.5">Total</th>
                <th className="p-3.5">
                  Payment Method
                </th>
                <th className="p-3.5">Payment</th>
                <th className="p-3.5">
                  Order Status
                </th>
                <th className="p-3.5">Date</th>
                <th className="p-3.5">Actions</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-light-green">

              {loading ? (
                <tr>
                  <td
                    colSpan={9}
                    className="text-center py-14 text-secondary-green"
                  >
                    Loading orders...
                  </td>
                </tr>
              ) : filteredOrders.length === 0 ? (
                <tr>
                  <td
                    colSpan={9}
                    className="text-center py-14 text-secondary-green"
                  >
                    No orders found matching your criteria.
                  </td>
                </tr>
              ) : (
                filteredOrders.map((order) => (
                  <tr
                    key={order.id}
                    className="hover:bg-beige"
                  >

                    <td className="p-3.5 font-bold whitespace-nowrap">
                      {order.order_number}
                    </td>

                    <td className="p-3.5">
                      <p className="font-semibold">
                        {order.customer?.full_name ||
                          order.shipping_recipient_name}
                      </p>

                      <p className="text-xs text-secondary-green">
                        {order.customer?.email ||
                          order.shipping_phone}
                      </p>
                    </td>

                    <td className="p-3.5">
                      {order.items.reduce(
                        (sum, item) =>
                          sum + item.quantity,
                        0
                      )}
                    </td>

                    <td className="p-3.5 font-semibold whitespace-nowrap">
                      {formatMoney(order.total_amount)}
                    </td>

                    <td className="p-3.5">
                      {getPaymentMethodLabel(
                        order.latestPayment?.payment_method
                      )}
                    </td>

                    <td className="p-3.5">
                      <PaymentStatusBadge
                        status={
                          order.latestPayment?.payment_status
                        }
                      />
                    </td>

                    <td className="p-3.5">
                      <OrderStatusBadge
                        status={order.status}
                      />
                    </td>

                    <td className="p-3.5 text-xs text-secondary-green whitespace-nowrap">
                      {formatDateTime(order.created_at)}
                    </td>

                    <td className="p-3.5">
                      <button
                        type="button"
                        onClick={() =>
                          openOrderModal(order)
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-light-green text-primary-green font-medium cursor-pointer"
                      >
                        <Eye size={15} />
                        Manage
                      </button>
                    </td>

                  </tr>
                ))
              )}

            </tbody>
          </table>
        </div>
      </div>

      {/* =========================================
          ORDER DETAILS MODAL
          ========================================= */}

      {selectedOrder && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">

          <div
            role="dialog"
            aria-modal="true"
            className="bg-cream w-full max-w-3xl rounded-2xl shadow-xl p-6 max-h-[90vh] overflow-y-auto space-y-6"
          >

            {/* Modal Header */}

            <div className="flex items-start justify-between gap-4 pb-4 border-b border-light-green">
              <div>
                <h2 className="text-2xl font-bold">
                  Order {selectedOrder.order_number}
                </h2>

                <p className="text-xs text-secondary-green mt-1">
                  Placed{' '}
                  {formatDateTime(
                    selectedOrder.created_at
                  )}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                aria-label="Close modal"
                className="cursor-pointer"
              >
                <X size={24} />
              </button>
            </div>

            {/* Modal Error */}

            {modalError && (
              <div
                role="alert"
                className="bg-red-50 border border-red-200 text-red-700 rounded-lg p-3 text-sm font-medium"
              >
                {modalError}
              </div>
            )}

            {/* Customer and Delivery Address */}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">

              {/* Customer Information */}

              <div className="bg-beige rounded-xl p-4 space-y-1">

                <h3 className="font-bold flex items-center gap-1.5">
                  <UserRound size={16} />
                  Customer
                </h3>

                <p className="font-semibold">
                  {selectedOrder.customer?.full_name ||
                    selectedOrder.shipping_recipient_name}
                </p>

                <p className="text-xs text-secondary-green">
                  {selectedOrder.customer?.email || '—'}
                </p>

                <p className="text-xs text-secondary-green">
                  {selectedOrder.shipping_phone}
                </p>
              </div>

              {/* Delivery Address */}

              <div className="bg-beige rounded-xl p-4 space-y-1">

                <h3 className="font-bold flex items-center gap-1.5">
                  <MapPin size={16} />
                  Delivery Address
                </h3>

                <p className="text-xs leading-relaxed">
                  {selectedOrder.shipping_address_line1}

                  {selectedOrder.shipping_address_line2
                    ? `, ${selectedOrder.shipping_address_line2}`
                    : ''}

                  {selectedOrder.shipping_locality
                    ? `, ${selectedOrder.shipping_locality}`
                    : ''}

                  <br />

                  {selectedOrder.shipping_city}

                  {selectedOrder.shipping_district
                    ? `, ${selectedOrder.shipping_district}`
                    : ''}

                  , {selectedOrder.shipping_state} –{' '}
                  {selectedOrder.shipping_postal_code}

                  {selectedOrder.shipping_landmark
                    ? ` (Landmark: ${selectedOrder.shipping_landmark})`
                    : ''}
                </p>

              </div>
            </div>

            {/* Ordered Products */}

            <div className="border border-light-green rounded-xl overflow-hidden">

              <table className="w-full text-left text-sm">

                <thead className="bg-light-green">
                  <tr>
                    <th className="p-3">Product</th>

                    <th className="p-3 text-right">
                      Unit Price
                    </th>

                    <th className="p-3 text-center">
                      Qty
                    </th>

                    <th className="p-3 text-right">
                      Subtotal
                    </th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-light-green">

                  {selectedOrder.items.map((item) => (
                    <tr key={item.id}>

                      <td className="p-3 font-medium">
                        {item.product_name}
                      </td>

                      <td className="p-3 text-right">
                        {formatMoney(item.unit_price)}
                      </td>

                      <td className="p-3 text-center">
                        {item.quantity}
                      </td>

                      <td className="p-3 text-right font-semibold">
                        {formatMoney(item.line_total)}
                      </td>

                    </tr>
                  ))}

                </tbody>
              </table>
            </div>

            {/* Order Totals */}

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">

              <div className="bg-beige rounded-lg p-3">
                <p className="text-xs text-secondary-green">
                  Subtotal
                </p>

                <p className="font-bold">
                  {formatMoney(selectedOrder.subtotal)}
                </p>
              </div>

              <div className="bg-beige rounded-lg p-3">
                <p className="text-xs text-secondary-green">
                  Discount
                </p>

                <p className="font-bold text-green-700">
                  -{' '}
                  {formatMoney(
                    selectedOrder.discount_amount
                  )}
                </p>
              </div>

              <div className="bg-beige rounded-lg p-3">
                <p className="text-xs text-secondary-green">
                  Delivery
                </p>

                <p className="font-bold">
                  {formatMoney(
                    selectedOrder.delivery_fee
                  )}
                </p>
              </div>

              <div className="bg-light-green rounded-lg p-3">
                <p className="text-xs text-secondary-green">
                  Final Total
                </p>

                <p className="font-bold text-base">
                  {formatMoney(
                    selectedOrder.total_amount
                  )}
                </p>
              </div>
            </div>

            {/* =========================================
                ORDER STATUS MANAGEMENT
                ========================================= */}

            <div className="border-t border-light-green pt-5 space-y-3">

              <div className="flex items-center justify-between">
                <h3 className="font-bold">
                  Order Status Management
                </h3>

                <OrderStatusBadge
                  status={selectedOrder.status}
                />
              </div>

              {(ALLOWED_NEXT_ORDER_STATUSES[
                selectedOrder.status
              ] || []).length > 0 ? (

                <div className="flex flex-wrap gap-3 items-end">

                  <div className="flex-1 min-w-[180px]">
                    <label className="block text-xs font-semibold mb-1">
                      Next Status
                    </label>

                    <select
                      value={nextOrderStatus}
                      onChange={(e) =>
                        setNextOrderStatus(
                          e.target.value
                        )
                      }
                      className={inputStyle}
                    >
                      {ALLOWED_NEXT_ORDER_STATUSES[
                        selectedOrder.status
                      ].map((status) => (
                        <option
                          key={status}
                          value={status}
                        >
                          {ORDER_STATUS_LABELS[status] ||
                            status}
                        </option>
                      ))}
                    </select>
                  </div>

                  {nextOrderStatus === 'cancelled' && (
                    <div className="flex-1 min-w-[200px]">

                      <label className="block text-xs font-semibold mb-1">
                        Cancellation Reason (Optional)
                      </label>

                      <input
                        type="text"
                        value={cancelReason}
                        onChange={(e) =>
                          setCancelReason(
                            e.target.value
                          )
                        }
                        placeholder="e.g. Customer requested cancellation"
                        className={inputStyle}
                      />

                    </div>
                  )}

                  <button
                    type="button"
                    disabled={updatingOrder}
                    onClick={handleUpdateOrderStatus}
                    className="bg-primary-green text-cream px-5 py-2.5 rounded-lg font-semibold hover:bg-secondary-green cursor-pointer disabled:opacity-50"
                  >
                    {updatingOrder
                      ? 'Updating...'
                      : 'Update Status'}
                  </button>

                </div>
              ) : (
                <p className="text-xs text-secondary-green">
                  This order is in a terminal status (
                  {selectedOrder.status}).
                </p>
              )}
            </div>

            {/* =========================================
                DELIVERY ASSIGNMENT AND HISTORY
                ========================================= */}

            <div className="border-t border-light-green pt-5 space-y-4">

              <div className="flex flex-wrap items-center justify-between gap-2">

                <h3 className="font-bold flex items-center gap-2">
                  <Truck size={18} />
                  Delivery Assignment &amp; Status
                </h3>

                {selectedOrder.latestDelivery && (
                  <span className="inline-flex rounded-full px-3 py-1 text-xs font-semibold bg-light-green text-primary-green">
                    {DELIVERY_STATUS_LABELS[
                      selectedOrder.latestDelivery.status
                    ] ||
                      selectedOrder.latestDelivery.status}
                  </span>
                )}

              </div>

              {/* =========================================
                  DISTRICT-BASED DELIVERY ASSIGNMENT
                  ========================================= */}

              {!selectedOrder.activeDelivery &&
                [
                  'confirmed',
                  'processing',
                  'ready_for_dispatch',
                ].includes(selectedOrder.status) && (

                  <div className="space-y-4 rounded-xl bg-beige p-4">

                    {/* Customer District and Refresh */}

                    <div className="flex flex-wrap items-center justify-between gap-3">

                      <div>
                        <p className="text-xs text-secondary-green">
                          Customer Delivery District
                        </p>

                        <div className="mt-1 flex items-center gap-2 font-semibold">
                          <MapPin size={16} />

                          {selectedOrder.shipping_district ||
                            'District not provided'}
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={
                          loadingDeliveryStaff ||
                          assigningDelivery
                        }
                        onClick={() =>
                          loadAssignableStaff(selectedOrder)
                        }
                        className="rounded-lg border border-light-green bg-cream px-3 py-2 text-xs font-semibold hover:bg-light-green disabled:opacity-50"
                      >
                        Refresh Staff
                      </button>

                    </div>

                    {/* Staff Loading and Errors */}

                    {loadingDeliveryStaff ? (

                      <p className="py-3 text-sm text-secondary-green">
                        Loading available delivery staff...
                      </p>

                    ) : deliveryStaffError ? (

                      <p className="rounded-lg bg-red-100 p-3 text-sm text-red-700">
                        {deliveryStaffError}
                      </p>

                    ) : rankedStaff.length === 0 ? (

                      <div className="rounded-lg bg-amber-100 p-3 text-sm text-amber-800">
                        No available delivery staff found.
                        Check staff availability in the
                        Delivery Staff page.
                      </div>

                    ) : (

                      <>

                        {/* Recommended Staff Summary */}

                        <div className="flex flex-wrap gap-2">

                          <span className="rounded-full bg-green-100 px-3 py-1 text-xs font-semibold text-green-800">
                            {recommendedStaff.length}{' '}
                            matching district
                          </span>

                          <span className="rounded-full bg-blue-100 px-3 py-1 text-xs font-semibold text-blue-800">
                            {otherAvailableStaff.length}{' '}
                            other available
                          </span>

                        </div>

                        {/* No Matching District Warning */}

                        {recommendedStaff.length === 0 && (
                          <p className="rounded-lg bg-amber-100 p-3 text-sm text-amber-800">
                            No staff is configured for
                            this district. You can
                            manually assign an available
                            staff member from another
                            district.
                          </p>
                        )}

                        {/* Delivery Staff Selection */}

                        <div>

                          <label
                            htmlFor="assign-delivery-staff"
                            className="mb-2 block text-sm font-semibold"
                          >
                            Select Delivery Staff
                          </label>

                          <select
                            id="assign-delivery-staff"
                            value={selectedStaffId}
                            onChange={(event) =>
                              setSelectedStaffId(
                                event.target.value
                              )
                            }
                            disabled={assigningDelivery}
                            className={inputStyle}
                          >

                            <option value="">
                              Select a delivery staff member
                            </option>

                            {/* Matching District */}

                            {recommendedStaff.length > 0 && (
                              <optgroup label="Recommended — Matching District">

                                {recommendedStaff.map(
                                  (staff) => (
                                    <option
                                      key={staff.id}
                                      value={staff.id}
                                    >
                                      {formatStaffOption(
                                        staff
                                      )}
                                    </option>
                                  )
                                )}

                              </optgroup>
                            )}

                            {/* Other Districts */}

                            {otherAvailableStaff.length > 0 && (
                              <optgroup label="Other Available Staff — Manual Assignment">

                                {otherAvailableStaff.map(
                                  (staff) => (
                                    <option
                                      key={staff.id}
                                      value={staff.id}
                                    >
                                      {formatStaffOption(
                                        staff
                                      )}
                                    </option>
                                  )
                                )}

                              </optgroup>
                            )}

                          </select>
                        </div>

                        {/* Selected Staff Information */}

                        {selectedStaffMember && (

                          <div className="space-y-3 rounded-xl border border-light-green bg-cream p-4">

                            <div className="flex flex-wrap items-center justify-between gap-3">

                              <div>
                                <h4 className="font-bold">
                                  {
                                    selectedStaffMember.full_name
                                  }
                                </h4>

                                <p className="mt-1 text-sm text-secondary-green">
                                  {(
                                    selectedStaffMember.districts ||
                                    []
                                  ).join(', ') ||
                                    'No preferred district configured'}
                                </p>
                              </div>

                              {matchesOrderDistrict(
                                selectedStaffMember,
                                selectedOrder
                              ) ? (

                                <span className="rounded-full bg-green-100 px-3 py-1 text-xs font-semibold text-green-800">
                                  Recommended
                                </span>

                              ) : (

                                <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800">
                                  Manual Assignment
                                </span>

                              )}

                            </div>

                            {/* Availability and Workload */}

                            <div className="grid gap-3 sm:grid-cols-2">

                              <div>
                                <p className="text-xs text-secondary-green">
                                  Current Availability
                                </p>

                                <span
                                  className={`mt-1 inline-flex rounded-full px-3 py-1 text-xs font-semibold ${
                                    selectedStaffMember.onDelivery
                                      ? 'bg-amber-100 text-amber-800'
                                      : 'bg-green-100 text-green-800'
                                  }`}
                                >
                                  {selectedStaffMember.onDelivery
                                    ? 'On Delivery'
                                    : 'Available'}
                                </span>
                              </div>

                              <div>

                                <p className="text-xs text-secondary-green">
                                  Active Assignments
                                </p>

                                <p className="mt-1 text-lg font-bold">
                                  {selectedStaffMember.activeAssignmentCount ||
                                    0}
                                </p>

                              </div>
                            </div>

                            {/* Staff Contact */}

                            {selectedStaffMember.phone && (
                              <a
                                href={`tel:${selectedStaffMember.phone}`}
                                className="block text-sm text-primary-green hover:underline"
                              >
                                Contact:{' '}
                                {selectedStaffMember.phone}
                              </a>
                            )}

                            {/* Manual Assignment Warning */}

                            {!matchesOrderDistrict(
                              selectedStaffMember,
                              selectedOrder
                            ) && (
                              <p className="rounded-lg bg-amber-100 p-3 text-xs text-amber-800">
                                The selected staff member
                                does not have a preferred
                                delivery area matching the
                                customer's district.
                              </p>
                            )}

                          </div>

                        )}

                        {/* Assign Delivery Button */}

                        <button
                          type="button"
                          disabled={
                            assigningDelivery ||
                            !selectedStaffMember
                          }
                          onClick={handleAssignDelivery}
                          className="flex w-full items-center justify-center gap-2 rounded-lg bg-primary-green px-5 py-3 text-sm font-semibold text-white hover:bg-secondary-green disabled:opacity-50"
                        >
                          <Truck size={18} />

                          {assigningDelivery
                            ? 'Assigning...'
                            : 'Assign Delivery'}

                        </button>

                      </>

                    )}

                  </div>

                )}

              {/* Pending Order Warning */}

              {!selectedOrder.activeDelivery &&
                selectedOrder.status === 'pending' && (
                  <p className="text-xs text-secondary-green">
                    Confirm this order first before
                    assigning delivery staff.
                  </p>
                )}

              {/* =========================================
                  DELIVERY HISTORY AND TIMESTAMPS
                  ========================================= */}

              {selectedOrder.deliveries?.length > 0 ? (

                <div className="space-y-2.5">

                  {selectedOrder.deliveries.map((del) => (

                    <div
                      key={del.id}
                      className="rounded-xl border border-light-green p-3.5 text-xs space-y-1.5"
                    >

                      <div className="flex flex-wrap items-center justify-between gap-2">

                        <span className="font-semibold text-primary-green">
                          {del.staff?.full_name ||
                            'Delivery Staff'}

                          {del.staff?.phone
                            ? ` • ${del.staff.phone}`
                            : ''}
                        </span>

                        <span className="rounded-full bg-beige border border-light-green px-2.5 py-0.5 font-semibold">
                          {DELIVERY_STATUS_LABELS[
                            del.status
                          ] || del.status}
                        </span>

                      </div>

                      <div className="flex flex-wrap gap-x-4 gap-y-1 text-secondary-green">

                        <span>
                          Assigned:{' '}
                          {formatDateTime(
                            del.assigned_at
                          )}
                        </span>

                        {del.accepted_at && (
                          <span>
                            Accepted:{' '}
                            {formatDateTime(
                              del.accepted_at
                            )}
                          </span>
                        )}

                        {del.started_at && (
                          <span>
                            Started:{' '}
                            {formatDateTime(
                              del.started_at
                            )}
                          </span>
                        )}

                        {del.delivered_at && (
                          <span>
                            Delivered:{' '}
                            {formatDateTime(
                              del.delivered_at
                            )}
                          </span>
                        )}

                        {del.rejected_at && (
                          <span>
                            Rejected:{' '}
                            {formatDateTime(
                              del.rejected_at
                            )}
                          </span>
                        )}

                      </div>

                      {del.rejection_reason && (
                        <p className="text-red-700">
                          Rejection Reason:{' '}
                          {del.rejection_reason}
                        </p>
                      )}

                      {del.delivery_notes && (
                        <p className="text-secondary-green">
                          Notes: {del.delivery_notes}
                        </p>
                      )}

                    </div>

                  ))}

                </div>

              ) : (

                <p className="text-xs text-secondary-green">
                  No delivery assignments recorded for
                  this order yet.
                </p>

              )}

            </div>

            {/* =========================================
                MANUAL PAYMENT RECORDING
                ========================================= */}

            {selectedOrder.latestPayment && (

              <div className="border-t border-light-green pt-5 space-y-4">

                <div className="flex flex-wrap items-center justify-between gap-2">

                  <h3 className="font-bold flex items-center gap-2">
                    <CreditCard size={18} />
                    Manual Payment Recording
                  </h3>

                  <PaymentStatusBadge
                    status={
                      selectedOrder.latestPayment.payment_status
                    }
                  />

                </div>

                {/* Payment Details */}

                <div className="text-xs text-secondary-green flex flex-wrap gap-4">

                  <span>
                    Method:{' '}

                    <strong className="text-primary-green">
                      {getPaymentMethodLabel(
                        selectedOrder.latestPayment.payment_method
                      )}
                    </strong>
                  </span>

                  <span>
                    Amount:{' '}

                    <strong className="text-primary-green">
                      {formatMoney(
                        selectedOrder.latestPayment.amount
                      )}
                    </strong>
                  </span>

                  {selectedOrder.latestPayment.paid_at && (
                    <span>
                      Paid At:{' '}

                      <strong className="text-primary-green">
                        {formatDateTime(
                          selectedOrder.latestPayment.paid_at
                        )}
                      </strong>
                    </span>
                  )}

                </div>

                {/* Pending Payment */}

                {selectedOrder.latestPayment.payment_status ===
                  'pending' && (

                    <div className="space-y-3 bg-beige rounded-xl p-4">

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">

                        <div>

                          <label className="block text-xs font-semibold mb-1">
                            Payment / Transaction Reference

                            {PAYMENT_METHODS[
                              selectedOrder.latestPayment.payment_method
                            ]?.requiresReference
                              ? ' *'
                              : ' (Optional)'}
                          </label>

                          <input
                            type="text"
                            value={paymentRef}
                            onChange={(e) =>
                              setPaymentRef(e.target.value)
                            }
                            placeholder="e.g. UTR / UPI Ref / Receipt #"
                            className={inputStyle}
                          />

                        </div>

                        <div>

                          <label className="block text-xs font-semibold mb-1">
                            Verification Notes (Optional)
                          </label>

                          <input
                            type="text"
                            value={paymentNotes}
                            onChange={(e) =>
                              setPaymentNotes(
                                e.target.value
                              )
                            }
                            placeholder="e.g. Verified in bank statement"
                            className={inputStyle}
                          />

                        </div>

                      </div>

                      {/* Payment Actions */}

                      <div className="flex flex-wrap gap-2.5">

                        <button
                          type="button"
                          disabled={recordingPayment}
                          onClick={() =>
                            handleRecordPayment('paid')
                          }
                          className="bg-primary-green text-cream px-4 py-2.5 rounded-lg text-sm font-semibold hover:bg-secondary-green cursor-pointer disabled:opacity-50"
                        >
                          {recordingPayment
                            ? 'Recording...'
                            : 'Mark Payment Received'}
                        </button>

                        <button
                          type="button"
                          disabled={recordingPayment}
                          onClick={() =>
                            handleRecordPayment('failed')
                          }
                          className="border border-red-300 bg-red-50 text-red-700 px-4 py-2.5 rounded-lg text-sm font-semibold hover:bg-red-100 cursor-pointer disabled:opacity-50"
                        >
                          Mark Payment Failed
                        </button>

                      </div>
                    </div>

                  )}

                {/* Paid Payment */}

                {selectedOrder.latestPayment.payment_status ===
                  'paid' && (

                    <div className="flex flex-wrap items-center justify-between gap-3 bg-green-50 border border-green-200 rounded-xl p-3.5 text-xs text-green-900">

                      <div>

                        <p className="font-semibold">
                          Payment recorded as PAID

                          {selectedOrder.latestPayment.transaction_reference
                            ? ` • Ref: ${selectedOrder.latestPayment.transaction_reference}`
                            : ''}
                        </p>

                        {selectedOrder.latestPayment.notes && (
                          <p className="mt-0.5">
                            Notes:{' '}
                            {selectedOrder.latestPayment.notes}
                          </p>
                        )}

                      </div>

                      <button
                        type="button"
                        disabled={recordingPayment}
                        onClick={() =>
                          handleRecordPayment('refunded')
                        }
                        className="border border-gray-300 bg-white text-gray-800 px-3 py-1.5 rounded-lg font-semibold cursor-pointer disabled:opacity-50"
                      >
                        Mark Refunded
                      </button>

                    </div>

                  )}

              </div>

            )}

          </div>
        </div>
      )}

    </div>
  )
}

export default Orders