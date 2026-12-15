import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  CheckCircle,
  Circle,
  Clock,
  Package,
  Truck,
  ShoppingBag,
  MapPin,
  CreditCard,
  XCircle,
  AlertCircle,
  Sprout,
  FileText,
} from 'lucide-react'
import {
  orderService,
  ORDER_STATUS_LABELS,
  PAYMENT_STATUS_LABELS,
  DELIVERY_STATUS_LABELS,
} from '../../services/orderService.js'
import { getPaymentMethodLabel } from '../../services/storeSettingsService.js'

const trackingStages = [
  {
    status: 'pending',
    title: 'Order Placed',
    description: 'Your order has been received and is awaiting confirmation.',
    icon: ShoppingBag,
  },
  {
    status: 'confirmed',
    title: 'Order Confirmed',
    description: 'Your order has been confirmed by our team.',
    icon: CheckCircle,
  },
  {
    status: 'processing',
    title: 'Processing',
    description: 'Your plants and flowers are being prepared.',
    icon: Clock,
  },
  {
    status: 'ready_for_dispatch',
    title: 'Ready for Dispatch',
    description: 'Your order is packed and ready for delivery dispatch.',
    icon: Package,
  },
  {
    status: 'out_for_delivery',
    title: 'Out for Delivery',
    description: 'Your order is on its way to your delivery address.',
    icon: Truck,
  },
  {
    status: 'delivered',
    title: 'Delivered',
    description: 'Your order has been delivered successfully.',
    icon: CheckCircle,
  },
]

const statusStyles = {
  pending: 'bg-yellow-100 text-yellow-800',
  confirmed: 'bg-blue-100 text-blue-800',
  processing: 'bg-light-green text-primary-green',
  ready_for_dispatch: 'bg-purple-100 text-purple-800',
  out_for_delivery: 'bg-cyan-100 text-cyan-800',
  delivered: 'bg-green-100 text-green-800',
  cancelled: 'bg-red-100 text-red-800',
}

function formatMoney(value) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(Number(value || 0))
}

function formatDateTime(value) {
  if (!value) return '—'
  return new Date(value).toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  })
}

function TrackOrder() {
  const { orderId } = useParams()

  const [order, setOrder] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    async function loadOrder() {
      try {
        const data = await orderService.getOrderById(orderId)
        if (active) {
          setOrder(data)
          setError('')
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error ? err.message : 'Unable to load order.'
          )
        }
      } finally {
        if (active) setLoading(false)
      }
    }
    loadOrder()
    return () => {
      active = false
    }
  }, [orderId])

  if (loading) {
    return (
      <div className="py-24 text-center text-primary-green">
        <Sprout size={45} className="mx-auto animate-pulse mb-4" />
        <p className="text-secondary-green">Loading order tracking...</p>
      </div>
    )
  }

  if (error || !order) {
    return (
      <div className="max-w-xl mx-auto bg-cream border border-light-green rounded-2xl p-10 text-center">
        <AlertCircle size={50} className="mx-auto mb-4 text-secondary-green" />
        <h1 className="text-2xl font-bold">Order Not Found</h1>
        <p className="text-secondary-green mt-3">
          {error || 'This order is unavailable or does not belong to your account.'}
        </p>
        <Link
          to="/my-orders"
          className="inline-block bg-primary-green text-white px-6 py-3 rounded-lg mt-6"
        >
          Back to My Orders
        </Link>
      </div>
    )
  }

  const currentStage = trackingStages.findIndex(
    (stage) => stage.status === order.status
  )
  const isCancelled = order.status === 'cancelled'
  const payment = order.latestPayment
  const delivery = order.latestDelivery

  return (
    <div className="max-w-6xl mx-auto text-primary-green">
      {/* Back button */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <Link
          to="/my-orders"
          className="inline-flex items-center gap-2 text-secondary-green hover:text-primary-green transition"
        >
          <ArrowLeft size={20} />
          Back to My Orders
        </Link>

        <Link
          to={`/order-confirmation/${encodeURIComponent(order.id)}`}
          className="inline-flex items-center gap-2 border border-light-green bg-cream px-4 py-2 rounded-lg text-sm font-semibold hover:bg-light-green transition"
        >
          <FileText size={16} />
          View / Print Receipt
        </Link>
      </div>

      {/* Page heading */}
      <div className="mb-6">
        <h1 className="text-3xl font-bold">Track Order</h1>
        <p className="text-secondary-green mt-2">
          Live fulfillment and delivery progress for your order.
        </p>
      </div>

      {/* Order header card */}
      <div className="bg-cream border border-light-green rounded-2xl p-6 mb-6">
        <div className="flex flex-wrap justify-between items-center gap-4">
          <div>
            <p className="text-sm text-secondary-green">Order Number</p>
            <h2 className="text-xl font-bold mt-1">{order.order_number}</h2>
            <p className="text-sm text-secondary-green mt-2">
              Placed on {formatDateTime(order.created_at)}
            </p>
          </div>

          <span
            className={`px-4 py-2 rounded-full text-sm font-semibold ${
              statusStyles[order.status] || 'bg-light-green'
            }`}
          >
            {ORDER_STATUS_LABELS[order.status] || order.status}
          </span>
        </div>
      </div>

      {/* Main layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left column */}
        <div className="lg:col-span-2 space-y-6">
          {/* Tracking timeline */}
          <section className="bg-cream border border-light-green rounded-2xl p-6">
            <h2 className="text-xl font-bold mb-6 flex items-center gap-2">
              <Truck size={22} />
              Order Progress
            </h2>

            {isCancelled ? (
              <div className="bg-red-50 border border-red-200 text-red-800 rounded-xl p-5 flex items-start gap-3">
                <XCircle size={24} className="shrink-0 mt-0.5" />
                <div>
                  <h3 className="font-bold">Order Cancelled</h3>
                  <p className="text-sm mt-1">
                    {order.cancelled_reason ||
                      'This order has been cancelled.'}
                  </p>
                </div>
              </div>
            ) : (
              <ol className="space-y-5">
                {trackingStages.map((stage, index) => {
                  const Icon = stage.icon
                  const completed = index <= currentStage
                  const isCurrent = index === currentStage

                  return (
                    <li key={stage.status} className="flex items-start gap-4">
                      <div
                        className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
                          completed
                            ? 'bg-primary-green text-cream'
                            : 'bg-beige border border-light-green text-secondary-green'
                        }`}
                      >
                        {completed ? <Icon size={19} /> : <Circle size={16} />}
                      </div>

                      <div className="pt-1">
                        <h3
                          className={`font-bold ${
                            isCurrent
                              ? 'text-primary-green'
                              : completed
                                ? 'text-primary-green'
                                : 'text-secondary-green'
                          }`}
                        >
                          {stage.title}
                          {isCurrent && (
                            <span className="ml-2 text-xs font-semibold bg-light-green text-primary-green px-2.5 py-0.5 rounded-full">
                              Current
                            </span>
                          )}
                        </h3>
                        <p className="text-sm text-secondary-green mt-0.5">
                          {stage.description}
                        </p>
                      </div>
                    </li>
                  )
                })}
              </ol>
            )}

            {/* Live Delivery Record Timestamps */}
            {delivery && (
              <div className="mt-6 pt-5 border-t border-light-green space-y-2 text-sm">
                <h3 className="font-bold">Delivery Dispatch Details</h3>
                <p>
                  <span className="text-secondary-green">Delivery Status: </span>
                  <span className="font-semibold">
                    {DELIVERY_STATUS_LABELS[delivery.status] || delivery.status}
                  </span>
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-secondary-green">
                  {delivery.assigned_at && (
                    <p>Assigned: {formatDateTime(delivery.assigned_at)}</p>
                  )}
                  {delivery.accepted_at && (
                    <p>Accepted: {formatDateTime(delivery.accepted_at)}</p>
                  )}
                  {delivery.started_at && (
                    <p>Out for Delivery: {formatDateTime(delivery.started_at)}</p>
                  )}
                  {delivery.delivered_at && (
                    <p>Delivered: {formatDateTime(delivery.delivered_at)}</p>
                  )}
                </div>
                {delivery.delivery_notes && (
                  <p className="text-xs text-secondary-green">
                    Notes: {delivery.delivery_notes}
                  </p>
                )}
              </div>
            )}
          </section>

          {/* Ordered items */}
          <section className="bg-cream border border-light-green rounded-2xl p-6">
            <h2 className="text-xl font-bold mb-4 flex items-center gap-2">
              <Package size={20} />
              Items in this Order
            </h2>

            <div className="divide-y divide-light-green">
              {order.items.map((item) => (
                <div
                  key={item.id}
                  className="py-3.5 flex items-center justify-between gap-4"
                >
                  <div>
                    <p className="font-semibold">{item.product_name}</p>
                    <p className="text-xs text-secondary-green">
                      Qty: {item.quantity} × {formatMoney(item.unit_price)}
                    </p>
                  </div>
                  <p className="font-semibold">
                    {formatMoney(item.line_total)}
                  </p>
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* Right column: Delivery Address & Payment Summary */}
        <div className="space-y-6">
          <section className="bg-cream border border-light-green rounded-2xl p-6 space-y-2">
            <h2 className="text-lg font-bold flex items-center gap-2">
              <MapPin size={19} />
              Delivery Address
            </h2>
            <p className="font-semibold text-sm">
              {order.shipping_recipient_name}
            </p>
            <p className="text-xs text-secondary-green">
              {order.shipping_phone}
            </p>
            <p className="text-sm leading-relaxed">
              {order.shipping_address_line1}
              {order.shipping_address_line2
                ? `, ${order.shipping_address_line2}`
                : ''}
              {order.shipping_locality ? `, ${order.shipping_locality}` : ''}
              <br />
              {order.shipping_city}
              {order.shipping_district ? `, ${order.shipping_district}` : ''},{' '}
              {order.shipping_state} – {order.shipping_postal_code}
            </p>
          </section>

          <section className="bg-cream border border-light-green rounded-2xl p-6 space-y-3 text-sm">
            <h2 className="text-lg font-bold flex items-center gap-2">
              <CreditCard size={19} />
              Payment Summary
            </h2>
            <div className="flex justify-between">
              <span className="text-secondary-green">Method</span>
              <span className="font-semibold">
                {getPaymentMethodLabel(payment?.payment_method)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-secondary-green">Status</span>
              <span className="font-semibold">
                {PAYMENT_STATUS_LABELS[payment?.payment_status] ||
                  'Payment Pending'}
              </span>
            </div>
            {payment?.transaction_reference && (
              <div className="flex justify-between">
                <span className="text-secondary-green">Reference</span>
                <span className="font-mono text-xs font-semibold">
                  {payment.transaction_reference}
                </span>
              </div>
            )}
            <div className="border-t border-light-green pt-3 space-y-1.5">
              <div className="flex justify-between">
                <span className="text-secondary-green">Subtotal</span>
                <span>{formatMoney(order.subtotal)}</span>
              </div>
              {order.discount_amount > 0 && (
                <div className="flex justify-between text-green-700">
                  <span>Discount</span>
                  <span>- {formatMoney(order.discount_amount)}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-secondary-green">Delivery</span>
                <span>
                  {order.delivery_fee === 0
                    ? 'Free'
                    : formatMoney(order.delivery_fee)}
                </span>
              </div>
              <div className="flex justify-between font-bold text-base pt-2 border-t border-light-green">
                <span>Total</span>
                <span>{formatMoney(order.total_amount)}</span>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  )
}

export default TrackOrder
