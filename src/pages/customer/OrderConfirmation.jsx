import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { paymentService } from '../../services/paymentService.js'
import { razorpayCheckoutService } from '../../services/razorpayCheckoutService.js'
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

// =========================================
// LOAD ORDER AND PAYMENT INFORMATION
// =========================================

async function loadConfirmationData(orderId) {

  const order =
    await orderService.getOrderById(orderId)

  let gatewayPayment = null

  if (
    order?.latestPayment?.payment_method === 'upi' &&
    order?.latestPayment?.payment_status === 'pending'
  ) {
    try {

      gatewayPayment =
        await paymentService.getPaymentStatus(orderId)

    } catch {

      // Older orders or disabled payment gateway

      gatewayPayment = null
    }
  }

  return {
    order,
    gatewayPayment,
  }
}

// =========================================
// ORDER CONFIRMATION
// =========================================

function OrderConfirmation() {

  const { orderId } = useParams()

  return (
    <OrderConfirmationContent
      key={orderId}
      orderId={orderId}
    />
  )
}

function OrderConfirmationContent({ orderId }) {

  const [order, setOrder] = useState(null)

  const [loading, setLoading] = useState(true)

  const [error, setError] = useState('')

  const [gatewayPayment, setGatewayPayment] =
    useState(null)

  const [paymentAction, setPaymentAction] =
    useState('')

  const [paymentMessage, setPaymentMessage] =
    useState('')

  const paymentLockRef = useRef(false)

  // Load Order

  useEffect(() => {

    let active = true

    async function loadOrder() {

      try {

        const data =
          await loadConfirmationData(orderId)

        if (active) {
          setOrder(data.order)
          setGatewayPayment(data.gatewayPayment)
          setError('')
        }

      } catch (err) {

        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : 'Unable to load order receipt.'
          )
        }

      } finally {

        if (active) {
          setLoading(false)
        }
      }
    }

    loadOrder()

    return () => {
      active = false
    }

  }, [orderId])

  // Payment Information

  const payment = order?.latestPayment

  const isPaid =
    payment?.payment_status === 'paid'

  const showPaymentControls =
    order?.status === 'pending' &&
    payment?.payment_method === 'upi' &&
    payment?.payment_status === 'pending'

  const canPay =
    showPaymentControls &&
    gatewayPayment?.canPay === true &&
    gatewayPayment?.gatewayStatus === 'not_created'

  // Start Payment or Refresh Status

  const handlePaymentAction = async (startPayment) => {

    if (paymentLockRef.current) return

    if (startPayment && !canPay) return

    paymentLockRef.current = true

    setPaymentAction(
      startPayment ? 'paying' : 'checking'
    )

    setPaymentMessage('')

    try {

     if (startPayment) {

  const result =
    await razorpayCheckoutService.startUpiPayment(
      orderId
    )

  setPaymentMessage(result.message || '')

} else if (
  ['created', 'paid', 'needs_review'].includes(
    gatewayPayment?.gatewayStatus
  )
) {

  const result =
    await paymentService.reconcilePayment(
      orderId
    )

  setPaymentMessage(result.message || '')

}

    } catch (err) {

      setPaymentMessage(
        err instanceof Error
          ? err.message
          : 'Unable to complete payment.'
      )

    } finally {

      try {

        // Always reload the actual database status

        const data =
          await loadConfirmationData(orderId)

        setOrder(data.order)

        setGatewayPayment(data.gatewayPayment)

      } catch {

        setGatewayPayment(null)

        setPaymentMessage(
          'Unable to refresh payment status. Please check again before making another payment.'
        )

      } finally {

        paymentLockRef.current = false

        setPaymentAction('')
      }
    }
  }

  // Loading State

  if (loading) {
    return (
      <div className="py-24 text-center text-primary-green">

        <Sprout
          size={45}
          className="mx-auto animate-pulse mb-4"
        />

        <p className="text-secondary-green">
          Loading order receipt...
        </p>

      </div>
    )
  }

  // Error State

  if (error || !order) {
    return (
      <div className="max-w-xl mx-auto bg-cream border border-light-green rounded-2xl p-10 text-center space-y-4">

        <AlertCircle
          size={48}
          className="mx-auto text-secondary-green"
        />

        <h1 className="text-2xl font-bold">
          Order Not Found
        </h1>

        <p className="text-sm text-secondary-green">

          {error ||
            'We could not locate this order under your account.'}

        </p>

        <Link
          to="/my-orders"
          className="inline-block bg-primary-green text-cream px-6 py-3 rounded-lg font-semibold"
        >
          View My Orders
        </Link>

      </div>
    )
  }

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
        {/* Online UPI Payment */}

{showPaymentControls && (

  <section className="rounded-xl border border-light-green bg-beige p-5 space-y-4 print:hidden">

    <div className="flex items-center gap-2">

      <CreditCard size={22} />

      <h2 className="text-lg font-bold">
        Complete Your Payment
      </h2>

    </div>

    <p className="text-sm text-secondary-green">

      {canPay
        ? 'Complete your order securely using UPI.'
        : gatewayPayment?.gatewayStatus === 'created' ||
            gatewayPayment?.gatewayStatus === 'creating' ||
            gatewayPayment?.gatewayStatus === 'needs_review'
          ? 'An existing payment attempt requires verification. Please check its status before paying again.'
          : 'Online payment is currently unavailable for this order.'}

    </p>

    {paymentMessage && (

      <div
        role="status"
        className="rounded-lg border border-light-green bg-cream p-3 text-sm"
      >

        {paymentMessage}

      </div>

    )}

    <div className="flex flex-wrap gap-3">

      <button
        type="button"
        disabled={!canPay || Boolean(paymentAction)}
        onClick={() => handlePaymentAction(true)}
        className="flex items-center justify-center gap-2 bg-primary-green text-cream px-5 py-3 rounded-lg font-semibold hover:bg-secondary-green transition disabled:opacity-50 disabled:cursor-not-allowed"
      >

        <CreditCard size={18} />

        {paymentAction === 'paying'
          ? 'Processing Payment...'
          : `Pay ${formatMoney(
              gatewayPayment?.amount ?? order.total_amount
            )} via UPI`}

      </button>

      <button
        type="button"
        disabled={Boolean(paymentAction)}
        onClick={() => handlePaymentAction(false)}
        className="flex items-center justify-center gap-2 border border-light-green bg-cream px-5 py-3 rounded-lg font-semibold disabled:opacity-50"
      >

        <Clock size={18} />

        {paymentAction === 'checking'
          ? 'Checking Status...'
          : 'Check Payment Status'}

      </button>

    </div>

  </section>

)}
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
