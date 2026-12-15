import { useEffect, useState } from 'react'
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

function formatMoney(value) {
  return Number(value || 0).toLocaleString('en-IN', {
    style: 'currency',
    currency: 'INR',
  })
}

function formatDateTime(value) {
  if (!value) return '—'
  return new Date(value).toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  })
}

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

function Orders() {
  const { user } = useAuth()
  const [orders, setOrders] = useState([])
  const [deliveryStaff, setDeliveryStaff] = useState([])
  const [loading, setLoading] = useState(true)
  const [pageError, setPageError] = useState('')
  const [pageSuccess, setPageSuccess] = useState('')

  const [search, setSearch] = useState('')
  const [orderStatusFilter, setOrderStatusFilter] = useState('all')
  const [paymentStatusFilter, setPaymentStatusFilter] = useState('all')

  const [selectedOrder, setSelectedOrder] = useState(null)
  const [nextOrderStatus, setNextOrderStatus] = useState('')
  const [cancelReason, setCancelReason] = useState('')
  const [selectedStaffId, setSelectedStaffId] = useState('')
  const [assigningDelivery, setAssigningDelivery] = useState(false)
  const [paymentRef, setPaymentRef] = useState('')
  const [paymentNotes, setPaymentNotes] = useState('')
  const [updatingOrder, setUpdatingOrder] = useState(false)
  const [recordingPayment, setRecordingPayment] = useState(false)
  const [modalError, setModalError] = useState('')

  useEffect(() => {
    let active = true
    async function loadOrders() {
      try {
        const [ordersData, staffData] = await Promise.all([
          orderService.listAdminOrders(),
          orderService.listActiveDeliveryStaff().catch(() => []),
        ])
        if (active) {
          setOrders(ordersData)
          setDeliveryStaff(staffData)
          setPageError('')
        }
      } catch (err) {
        if (active) {
          setPageError(
            err instanceof Error ? err.message : 'Unable to load orders.'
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
  }, [])

  const openOrderModal = (order) => {
    setSelectedOrder(order)
    const allowed = ALLOWED_NEXT_ORDER_STATUSES[order.status] || []
    setNextOrderStatus(allowed[0] || '')
    setCancelReason('')
    setSelectedStaffId(deliveryStaff[0]?.id || '')
    setPaymentRef(order.latestPayment?.transaction_reference || '')
    setPaymentNotes(order.latestPayment?.notes || '')
    setModalError('')
  }

  const refreshAndSyncSelected = async (orderId) => {
    const refreshed = await orderService.listAdminOrders()
    setOrders(refreshed)
    const updated = refreshed.find((o) => o.id === orderId) || null
    setSelectedOrder(updated)
    if (updated) {
      const allowed = ALLOWED_NEXT_ORDER_STATUSES[updated.status] || []
      setNextOrderStatus(allowed[0] || '')
      setPaymentRef(updated.latestPayment?.transaction_reference || '')
      setPaymentNotes(updated.latestPayment?.notes || '')
    }
  }

  const handleUpdateOrderStatus = async () => {
    if (!selectedOrder || !nextOrderStatus || updatingOrder) return

    const label = ORDER_STATUS_LABELS[nextOrderStatus] || nextOrderStatus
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
        err instanceof Error ? err.message : 'Unable to update order status.'
      )
    } finally {
      setUpdatingOrder(false)
    }
  }

  const handleAssignDelivery = async () => {
    if (!selectedOrder || !selectedStaffId || assigningDelivery) return

    const staffMember = deliveryStaff.find((s) => s.id === selectedStaffId)
    if (
      !window.confirm(
        `Assign order ${selectedOrder.order_number} to delivery staff "${staffMember?.full_name || 'selected staff'}"?`
      )
    ) {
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
      await refreshAndSyncSelected(selectedOrder.id)
      setPageSuccess(
        `Order ${selectedOrder.order_number} assigned to ${staffMember?.full_name || 'delivery staff'}.`
      )
    } catch (err) {
      setModalError(
        err instanceof Error ? err.message : 'Unable to assign delivery.'
      )
    } finally {
      setAssigningDelivery(false)
    }
  }

  const handleRecordPayment = async (targetStatus) => {
    if (!selectedOrder?.latestPayment || recordingPayment) return

    const payment = selectedOrder.latestPayment
    const requiresRef =
      targetStatus === 'paid' &&
      PAYMENT_METHODS[payment.payment_method]?.requiresReference

    if (requiresRef && !paymentRef.trim()) {
      setModalError(
        `Please enter a transaction reference for ${getPaymentMethodLabel(payment.payment_method)}.`
      )
      return
    }

    if (
      !window.confirm(
        `Mark payment for order ${selectedOrder.order_number} (${formatMoney(payment.amount)}) as "${targetStatus.toUpperCase()}"?`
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
        err instanceof Error ? err.message : 'Unable to record payment.'
      )
    } finally {
      setRecordingPayment(false)
    }
  }

  const filteredOrders = orders.filter((order) => {
    const q = search.trim().toLowerCase()
    const matchesSearch =
      !q ||
      order.order_number.toLowerCase().includes(q) ||
      (order.shipping_recipient_name || '').toLowerCase().includes(q) ||
      (order.customer?.full_name || '').toLowerCase().includes(q) ||
      (order.customer?.email || '').toLowerCase().includes(q) ||
      (order.shipping_phone || '').toLowerCase().includes(q)

    const matchesOrderStatus =
      orderStatusFilter === 'all' || order.status === orderStatusFilter

    const payStatus = order.latestPayment?.payment_status || 'pending'
    const matchesPaymentStatus =
      paymentStatusFilter === 'all' || payStatus === paymentStatusFilter

    return matchesSearch && matchesOrderStatus && matchesPaymentStatus
  })

  const totalOrderValue = orders
    .filter((o) => o.status !== 'cancelled')
    .reduce((sum, o) => sum + o.total_amount, 0)

  const stats = [
    { title: 'Total Orders', value: orders.length, Icon: ShoppingBag },
    {
      title: 'Pending Orders',
      value: orders.filter((o) => o.status === 'pending').length,
      Icon: Clock,
    },
    {
      title: 'Paid Orders',
      value: orders.filter((o) => o.latestPayment?.payment_status === 'paid')
        .length,
      Icon: CircleCheck,
    },
    {
      title: 'Order Value',
      value: formatMoney(totalOrderValue),
      Icon: IndianRupee,
    },
  ]

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-primary-green">Orders</h1>
        <p className="mt-2 text-secondary-green">
          Review incoming customer orders, update fulfillment status, and record
          manual payments.
        </p>
      </div>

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

      {/* KPI cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
        {stats.map(({ title, value, Icon }) => (
          <div
            key={title}
            className="bg-cream border border-light-green rounded-xl p-5 flex items-center justify-between"
          >
            <div>
              <p className="text-sm text-secondary-green">{title}</p>
              <h2 className="text-2xl font-bold mt-2">{value}</h2>
            </div>
            <div className="bg-light-green p-3.5 rounded-xl">
              <Icon size={23} />
            </div>
          </div>
        ))}
      </div>

      {/* Filters + Table */}
      <div className="bg-cream border border-light-green rounded-xl p-5 space-y-5">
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
            onChange={(e) => setOrderStatusFilter(e.target.value)}
            className="rounded-lg border border-light-green bg-cream px-4 py-2.5"
          >
            <option value="all">All Order Statuses</option>
            {Object.entries(ORDER_STATUS_LABELS).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by payment status"
            value={paymentStatusFilter}
            onChange={(e) => setPaymentStatusFilter(e.target.value)}
            className="rounded-lg border border-light-green bg-cream px-4 py-2.5"
          >
            <option value="all">All Payment Statuses</option>
            {Object.entries(PAYMENT_STATUS_LABELS).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-light-green">
              <tr>
                <th className="p-3.5">Order #</th>
                <th className="p-3.5">Customer</th>
                <th className="p-3.5">Items</th>
                <th className="p-3.5">Total</th>
                <th className="p-3.5">Payment Method</th>
                <th className="p-3.5">Payment</th>
                <th className="p-3.5">Order Status</th>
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
                  <tr key={order.id} className="hover:bg-beige">
                    <td className="p-3.5 font-bold whitespace-nowrap">
                      {order.order_number}
                    </td>
                    <td className="p-3.5">
                      <p className="font-semibold">
                        {order.customer?.full_name ||
                          order.shipping_recipient_name}
                      </p>
                      <p className="text-xs text-secondary-green">
                        {order.customer?.email || order.shipping_phone}
                      </p>
                    </td>
                    <td className="p-3.5">
                      {order.items.reduce((s, i) => s + i.quantity, 0)}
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
                        status={order.latestPayment?.payment_status}
                      />
                    </td>
                    <td className="p-3.5">
                      <OrderStatusBadge status={order.status} />
                    </td>
                    <td className="p-3.5 text-xs text-secondary-green whitespace-nowrap">
                      {formatDateTime(order.created_at)}
                    </td>
                    <td className="p-3.5">
                      <button
                        type="button"
                        onClick={() => openOrderModal(order)}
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

      {/* Order Details & Manual Payment Modal */}
      {selectedOrder && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
          <div
            role="dialog"
            aria-modal="true"
            className="bg-cream w-full max-w-3xl rounded-2xl shadow-xl p-6 max-h-[90vh] overflow-y-auto space-y-6"
          >
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-light-green">
              <div>
                <h2 className="text-2xl font-bold">
                  Order {selectedOrder.order_number}
                </h2>
                <p className="text-xs text-secondary-green mt-1">
                  Placed {formatDateTime(selectedOrder.created_at)}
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

            {modalError && (
              <div
                role="alert"
                className="bg-red-50 border border-red-200 text-red-700 rounded-lg p-3 text-sm font-medium"
              >
                {modalError}
              </div>
            )}

            {/* Customer & Delivery Address */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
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

            {/* Ordered Items */}
            <div className="border border-light-green rounded-xl overflow-hidden">
              <table className="w-full text-left text-sm">
                <thead className="bg-light-green">
                  <tr>
                    <th className="p-3">Product</th>
                    <th className="p-3 text-right">Unit Price</th>
                    <th className="p-3 text-center">Qty</th>
                    <th className="p-3 text-right">Subtotal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-green">
                  {selectedOrder.items.map((item) => (
                    <tr key={item.id}>
                      <td className="p-3 font-medium">{item.product_name}</td>
                      <td className="p-3 text-right">
                        {formatMoney(item.unit_price)}
                      </td>
                      <td className="p-3 text-center">{item.quantity}</td>
                      <td className="p-3 text-right font-semibold">
                        {formatMoney(item.line_total)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Totals */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
              <div className="bg-beige rounded-lg p-3">
                <p className="text-xs text-secondary-green">Subtotal</p>
                <p className="font-bold">{formatMoney(selectedOrder.subtotal)}</p>
              </div>
              <div className="bg-beige rounded-lg p-3">
                <p className="text-xs text-secondary-green">Discount</p>
                <p className="font-bold text-green-700">
                  - {formatMoney(selectedOrder.discount_amount)}
                </p>
              </div>
              <div className="bg-beige rounded-lg p-3">
                <p className="text-xs text-secondary-green">Delivery</p>
                <p className="font-bold">
                  {formatMoney(selectedOrder.delivery_fee)}
                </p>
              </div>
              <div className="bg-light-green rounded-lg p-3">
                <p className="text-xs text-secondary-green">Final Total</p>
                <p className="font-bold text-base">
                  {formatMoney(selectedOrder.total_amount)}
                </p>
              </div>
            </div>

            {/* Update Order Status */}
            <div className="border-t border-light-green pt-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-bold">Order Status Management</h3>
                <OrderStatusBadge status={selectedOrder.status} />
              </div>

              {(ALLOWED_NEXT_ORDER_STATUSES[selectedOrder.status] || [])
                .length > 0 ? (
                <div className="flex flex-wrap gap-3 items-end">
                  <div className="flex-1 min-w-[180px]">
                    <label className="block text-xs font-semibold mb-1">
                      Next Status
                    </label>
                    <select
                      value={nextOrderStatus}
                      onChange={(e) => setNextOrderStatus(e.target.value)}
                      className={inputStyle}
                    >
                      {ALLOWED_NEXT_ORDER_STATUSES[selectedOrder.status].map(
                        (st) => (
                          <option key={st} value={st}>
                            {ORDER_STATUS_LABELS[st] || st}
                          </option>
                        )
                      )}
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
                        onChange={(e) => setCancelReason(e.target.value)}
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
                    {updatingOrder ? 'Updating...' : 'Update Status'}
                  </button>
                </div>
              ) : (
                <p className="text-xs text-secondary-green">
                  This order is in a terminal status ({selectedOrder.status}).
                </p>
              )}
            </div>

            {/* Delivery Assignment & History */}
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
                    ] || selectedOrder.latestDelivery.status}
                  </span>
                )}
              </div>

              {/* Assign active delivery staff when eligible & no active delivery exists */}
              {!selectedOrder.activeDelivery &&
                ['confirmed', 'processing', 'ready_for_dispatch'].includes(
                  selectedOrder.status
                ) && (
                  <div className="bg-beige rounded-xl p-4 space-y-3">
                    {deliveryStaff.length === 0 ? (
                      <p className="text-xs text-secondary-green">
                        No active delivery staff accounts are available to
                        assign.
                      </p>
                    ) : (
                      <div className="flex flex-wrap gap-3 items-end">
                        <div className="flex-1 min-w-[200px]">
                          <label className="block text-xs font-semibold mb-1">
                            Assign Active Delivery Staff
                          </label>
                          <select
                            value={selectedStaffId}
                            onChange={(e) => setSelectedStaffId(e.target.value)}
                            className={inputStyle}
                          >
                            {deliveryStaff.map((staff) => (
                              <option key={staff.id} value={staff.id}>
                                {staff.full_name}
                                {staff.phone ? ` (${staff.phone})` : ''}
                              </option>
                            ))}
                          </select>
                        </div>

                        <button
                          type="button"
                          disabled={assigningDelivery || !selectedStaffId}
                          onClick={handleAssignDelivery}
                          className="bg-primary-green text-cream px-5 py-2.5 rounded-lg text-sm font-semibold hover:bg-secondary-green cursor-pointer disabled:opacity-50"
                        >
                          {assigningDelivery
                            ? 'Assigning...'
                            : 'Assign Delivery'}
                        </button>
                      </div>
                    )}
                  </div>
                )}

              {!selectedOrder.activeDelivery &&
                selectedOrder.status === 'pending' && (
                  <p className="text-xs text-secondary-green">
                    Confirm this order first before assigning delivery staff.
                  </p>
                )}

              {/* Delivery history & timestamps */}
              {selectedOrder.deliveries?.length > 0 ? (
                <div className="space-y-2.5">
                  {selectedOrder.deliveries.map((del) => (
                    <div
                      key={del.id}
                      className="rounded-xl border border-light-green p-3.5 text-xs space-y-1.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-primary-green">
                          {del.staff?.full_name || 'Delivery Staff'}
                          {del.staff?.phone ? ` • ${del.staff.phone}` : ''}
                        </span>
                        <span className="rounded-full bg-beige border border-light-green px-2.5 py-0.5 font-semibold">
                          {DELIVERY_STATUS_LABELS[del.status] || del.status}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-x-4 gap-y-1 text-secondary-green">
                        <span>Assigned: {formatDateTime(del.assigned_at)}</span>
                        {del.accepted_at && (
                          <span>Accepted: {formatDateTime(del.accepted_at)}</span>
                        )}
                        {del.started_at && (
                          <span>Started: {formatDateTime(del.started_at)}</span>
                        )}
                        {del.delivered_at && (
                          <span>
                            Delivered: {formatDateTime(del.delivered_at)}
                          </span>
                        )}
                        {del.rejected_at && (
                          <span>Rejected: {formatDateTime(del.rejected_at)}</span>
                        )}
                      </div>
                      {del.rejection_reason && (
                        <p className="text-red-700">
                          Rejection Reason: {del.rejection_reason}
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
                  No delivery assignments recorded for this order yet.
                </p>
              )}
            </div>

            {/* Manual Payment Recording */}
            {selectedOrder.latestPayment && (
              <div className="border-t border-light-green pt-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-bold flex items-center gap-2">
                    <CreditCard size={18} />
                    Manual Payment Recording
                  </h3>
                  <PaymentStatusBadge
                    status={selectedOrder.latestPayment.payment_status}
                  />
                </div>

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
                      {formatMoney(selectedOrder.latestPayment.amount)}
                    </strong>
                  </span>
                  {selectedOrder.latestPayment.paid_at && (
                    <span>
                      Paid At:{' '}
                      <strong className="text-primary-green">
                        {formatDateTime(selectedOrder.latestPayment.paid_at)}
                      </strong>
                    </span>
                  )}
                </div>

                {selectedOrder.latestPayment.payment_status === 'pending' && (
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
                          onChange={(e) => setPaymentRef(e.target.value)}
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
                          onChange={(e) => setPaymentNotes(e.target.value)}
                          placeholder="e.g. Verified in bank statement"
                          className={inputStyle}
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2.5">
                      <button
                        type="button"
                        disabled={recordingPayment}
                        onClick={() => handleRecordPayment('paid')}
                        className="bg-primary-green text-cream px-4 py-2.5 rounded-lg text-sm font-semibold hover:bg-secondary-green cursor-pointer disabled:opacity-50"
                      >
                        {recordingPayment
                          ? 'Recording...'
                          : 'Mark Payment Received'}
                      </button>

                      <button
                        type="button"
                        disabled={recordingPayment}
                        onClick={() => handleRecordPayment('failed')}
                        className="border border-red-300 bg-red-50 text-red-700 px-4 py-2.5 rounded-lg text-sm font-semibold hover:bg-red-100 cursor-pointer disabled:opacity-50"
                      >
                        Mark Payment Failed
                      </button>
                    </div>
                  </div>
                )}

                {selectedOrder.latestPayment.payment_status === 'paid' && (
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
                          Notes: {selectedOrder.latestPayment.notes}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      disabled={recordingPayment}
                      onClick={() => handleRecordPayment('refunded')}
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
