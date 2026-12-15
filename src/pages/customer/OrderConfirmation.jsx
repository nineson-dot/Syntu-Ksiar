import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  CheckCircle2,
  Clock,
  Package,
  MapPin,
  CreditCard,
  AlertCircle,
  Printer,
  Sprout,
  ShoppingBag,
} from 'lucide-react'
import {
  orderService,
  ORDER_STATUS_LABELS,
  PAYMENT_STATUS_LABELS,
} from '../../services/orderService.js'
import { getPaymentMethodLabel } from '../../services/storeSettingsService.js'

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

function OrderConfirmation() {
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
            err instanceof Error ? err.message : 'Unable to load order receipt.'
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
        <p className="text-secondary-green">Loading order receipt...</p>
      </div>
    )
  }

  if (error || !order) {
    return (
      <div className="max-w-xl mx-auto bg-cream border border-light-green rounded-2xl p-10 text-center space-y-4">
        <AlertCircle size={48} className="mx-auto text-secondary-green" />
        <h1 className="text-2xl font-bold">Order Not Found</h1>
        <p className="text-sm text-secondary-green">
          {error || 'We could not locate this order under your account.'}
        </p>
        <Link
          to="/shop"
          className="inline-block bg-primary-green text-cream px-6 py-3 rounded-lg font-semibold"
        >
          Back to Shop
        </Link>
      </div>
    )
  }

  const payment = order.latestPayment
  const isPaid = payment?.payment_status === 'paid'

  return (
    <div className="max-w-3xl mx-auto text-primary-green space-y-6">
      {/* Top Action Bar (hidden in print) */}
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link
          to="/shop"
          className="inline-flex items-center gap-2 text-sm font-semibold text-secondary-green hover:text-primary-green"
        >
          <ShoppingBag size={17} />
          Continue Shopping
        </Link>

        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 bg-primary-green text-cream px-5 py-2.5 rounded-lg text-sm font-semibold hover:bg-secondary-green transition cursor-pointer"
        >
          <Printer size={17} />
          Print / Save PDF Receipt
        </button>
      </div>

      {/* Printable Receipt Container */}
      <article className="bg-cream border border-light-green rounded-2xl p-6 sm:p-8 space-y-6 shadow-sm print:shadow-none print:border-gray-300">
        {/* Branded Header */}
        <div className="flex flex-wrap items-start justify-between gap-4 pb-6 border-b border-light-green">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-primary-green text-cream flex items-center justify-center print:border print:border-primary-green">
              <Sprout size={26} />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-primary-green">
                Syntu Ksiar
              </h1>
              <p className="text-xs text-secondary-green">
                {isPaid ? 'Order & Payment Receipt' : 'Order Confirmation Receipt'}
              </p>
            </div>
          </div>

          <div className="text-left sm:text-right">
            <p className="text-xs uppercase tracking-wider text-secondary-green">
              Order Number
            </p>
            <p className="text-lg font-bold">{order.order_number}</p>
            <p className="text-xs text-secondary-green mt-0.5">
              Placed: {formatDateTime(order.created_at)}
            </p>
          </div>
        </div>

        {/* Order vs Payment Status Distinction */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="rounded-xl bg-beige border border-light-green p-4 flex items-start gap-3">
            <CheckCircle2
              size={22}
              className="text-primary-green shrink-0 mt-0.5"
            />
            <div>
              <p className="text-xs uppercase tracking-wider text-secondary-green">
                Order Status
              </p>
              <p className="font-bold text-base mt-0.5">
                {ORDER_STATUS_LABELS[order.status] || order.status}
              </p>
              <p className="text-xs text-secondary-green mt-1">
                Your order has been received by Syntu Ksiar.
              </p>
            </div>
          </div>

          <div
            className={`rounded-xl border p-4 flex items-start gap-3 ${
              isPaid
                ? 'bg-green-50 border-green-200 text-green-900'
                : 'bg-amber-50 border-amber-200 text-amber-900'
            }`}
          >
            {isPaid ? (
              <CheckCircle2 size={22} className="shrink-0 mt-0.5" />
            ) : (
              <Clock size={22} className="shrink-0 mt-0.5" />
            )}
            <div>
              <p className="text-xs uppercase tracking-wider opacity-80">
                Payment Status
              </p>
              <p className="font-bold text-base mt-0.5">
                {isPaid
                  ? 'PAYMENT RECEIVED'
                  : (PAYMENT_STATUS_LABELS[payment?.payment_status] ||
                      'PAYMENT PENDING'
                    ).toUpperCase()}
              </p>
              <p className="text-xs opacity-90 mt-1">
                {isPaid
                  ? `Received on ${formatDateTime(payment.paid_at)}${
                      payment.transaction_reference
                        ? ` • Ref: ${payment.transaction_reference}`
                        : ''
                    }`
                  : 'Order confirmation is not a payment confirmation. Payment will be updated once verified.'}
              </p>
            </div>
          </div>
        </div>

        {/* Delivery & Payment Method Details */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
          <div className="rounded-xl border border-light-green p-4 space-y-1.5">
            <h2 className="font-bold text-sm flex items-center gap-1.5">
              <MapPin size={16} />
              Delivery Address
            </h2>
            <p className="font-semibold text-sm">
              {order.shipping_recipient_name}
            </p>
            <p className="text-xs text-secondary-green">
              {order.shipping_phone}
            </p>
            <p className="text-xs leading-relaxed">
              {order.shipping_address_line1}
              {order.shipping_address_line2
                ? `, ${order.shipping_address_line2}`
                : ''}
              {order.shipping_locality ? `, ${order.shipping_locality}` : ''}
              <br />
              {order.shipping_city}
              {order.shipping_district ? `, ${order.shipping_district}` : ''},{' '}
              {order.shipping_state} – {order.shipping_postal_code}
              {order.shipping_landmark ? (
                <>
                  <br />
                  Landmark: {order.shipping_landmark}
                </>
              ) : null}
            </p>
          </div>

          <div className="rounded-xl border border-light-green p-4 space-y-1.5">
            <h2 className="font-bold text-sm flex items-center gap-1.5">
              <CreditCard size={16} />
              Payment Details
            </h2>
            <p className="text-sm">
              <span className="text-secondary-green">Method: </span>
              <span className="font-semibold">
                {getPaymentMethodLabel(payment?.payment_method)}
              </span>
            </p>
            <p className="text-sm">
              <span className="text-secondary-green">Status: </span>
              <span className="font-semibold">
                {PAYMENT_STATUS_LABELS[payment?.payment_status] ||
                  'Payment Pending'}
              </span>
            </p>
            {payment?.transaction_reference && (
              <p className="text-xs">
                <span className="text-secondary-green">Reference: </span>
                <span className="font-mono font-semibold">
                  {payment.transaction_reference}
                </span>
              </p>
            )}
            {payment?.paid_at && (
              <p className="text-xs text-secondary-green">
                Recorded: {formatDateTime(payment.paid_at)}
              </p>
            )}
          </div>
        </div>

        {/* Itemized Products */}
        <div className="space-y-3">
          <h2 className="font-bold text-base flex items-center gap-2">
            <Package size={18} />
            Ordered Items
          </h2>

          <div className="overflow-x-auto border border-light-green rounded-xl">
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
                {order.items.map((item) => (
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
        </div>

        {/* Price Summary */}
        <div className="max-w-xs ml-auto space-y-2 text-sm pt-2">
          <div className="flex justify-between">
            <span className="text-secondary-green">Original Subtotal</span>
            <span>{formatMoney(order.subtotal)}</span>
          </div>
          {order.discount_amount > 0 && (
            <div className="flex justify-between text-green-700 font-medium">
              <span>Discount</span>
              <span>- {formatMoney(order.discount_amount)}</span>
            </div>
          )}
          <div className="flex justify-between">
            <span className="text-secondary-green">Delivery Charges</span>
            <span>
              {order.delivery_fee === 0
                ? 'Free'
                : formatMoney(order.delivery_fee)}
            </span>
          </div>
          {order.tax_amount > 0 && (
            <div className="flex justify-between">
              <span className="text-secondary-green">Tax</span>
              <span>{formatMoney(order.tax_amount)}</span>
            </div>
          )}
          <div className="flex justify-between border-t border-light-green pt-2.5 text-lg font-bold">
            <span>Final Amount</span>
            <span>{formatMoney(order.total_amount)}</span>
          </div>
        </div>

        {order.notes && (
          <div className="border-t border-light-green pt-4 text-xs text-secondary-green">
            <span className="font-semibold text-primary-green">Notes: </span>
            {order.notes}
          </div>
        )}

        <div className="border-t border-light-green pt-4 text-center text-xs text-secondary-green">
          Thank you for shopping with Syntu Ksiar. Please keep this receipt for
          your records.
        </div>
      </article>
    </div>
  )
}

export default OrderConfirmation
