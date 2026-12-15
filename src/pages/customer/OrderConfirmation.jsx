import { Link, useParams } from 'react-router-dom'

import {
  CheckCircle,
  ShoppingBag,
  Package,
  MapPin,
  CreditCard,
  AlertCircle,
} from 'lucide-react'

import { useAuth } from '../../hooks/useAuth.js'

import {
  loadDemoOrders,
  formatMoney,
} from '../../data/customerDemoOrders.js'

function OrderConfirmation() {
  const { orderId } = useParams()

  const { user, session, profile } = useAuth()

  const accountId =
    user?.id ||
    session?.user?.id ||
    profile?.user_id ||
    profile?.id

  const orders = loadDemoOrders(accountId)

  const order = orders.find(
    (item) => item.id === orderId
  )

  if (!order) {
    return (
      <div className="min-h-screen bg-beige p-6">
        <div className="max-w-xl mx-auto bg-cream border border-light-green rounded-2xl p-10 text-center">

          <AlertCircle
            size={48}
            className="mx-auto mb-4 text-secondary-green"
          />

          <h1 className="text-2xl font-bold">
            Order Not Found
          </h1>

          <Link
            to="/my-orders"
            className="inline-block mt-6 bg-primary-green text-white px-6 py-3 rounded-lg"
          >
            My Orders
          </Link>

        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-beige text-primary-green px-4 py-10">

      <div className="max-w-3xl mx-auto">

        {/* Confirmation Header */}

        <div className="bg-cream border border-light-green rounded-2xl p-8 text-center">

          <div className="w-20 h-20 mx-auto bg-light-green rounded-full flex items-center justify-center mb-5">

            <CheckCircle size={44} />

          </div>

          <h1 className="text-3xl font-bold">
            Test Order Placed!
          </h1>

          <p className="text-secondary-green mt-3">
            Your order confirmation preview is ready.
          </p>

          <p className="font-semibold mt-5">
            Order #{order.orderNumber}
          </p>

          <span className="inline-block mt-3 bg-yellow-100 text-yellow-800 px-4 py-1 rounded-full text-sm">
            Pending
          </span>

          <div className="mt-5 bg-light-green/50 rounded-lg p-3 text-sm">
            This is a test order. No real payment
            has been made.
          </div>

        </div>

        {/* Order Details */}

        <div className="bg-cream border border-light-green rounded-2xl p-6 mt-6">

          <h2 className="font-bold text-xl flex items-center gap-2 mb-5">

            <Package size={22} />
            Order Details

          </h2>

          {order.items.map((item, index) => (
            <div
              key={`${item.id}-${index}`}
              className="flex justify-between items-center border-b border-light-green py-4"
            >

              <div>
                <p className="font-semibold">
                  {item.name}
                </p>

                <p className="text-sm text-secondary-green">
                  Quantity: {item.quantity}
                </p>
              </div>

              <p className="font-semibold">
                {formatMoney(
                  item.price * item.quantity
                )}
              </p>

            </div>
          ))}

          <div className="space-y-3 mt-5">

            <div className="flex justify-between">
              <span>Subtotal</span>
              <span>
                {formatMoney(order.subtotal)}
              </span>
            </div>

            <div className="flex justify-between">
              <span>Delivery Charge</span>
              <span>
                {formatMoney(order.deliveryCharge)}
              </span>
            </div>

            <div className="flex justify-between border-t border-light-green pt-4 font-bold text-xl">

              <span>Total Amount</span>

              <span>
                {formatMoney(order.totalPayable)}
              </span>

            </div>

          </div>

        </div>

        {/* Delivery Address */}

        <div className="bg-cream border border-light-green rounded-2xl p-6 mt-6">

          <h2 className="font-bold text-xl flex items-center gap-2">

            <MapPin size={22} />
            Delivery Address

          </h2>

          <p className="mt-3 text-secondary-green">
            {order.addressLabel || 'Address unavailable'}
          </p>

        </div>

        {/* Payment Details */}

        <div className="bg-cream border border-light-green rounded-2xl p-6 mt-6">

          <h2 className="font-bold text-xl flex items-center gap-2 mb-4">

            <CreditCard size={22} />
            Payment Details

          </h2>

          <div className="space-y-3">

            <div className="flex justify-between">
              <span>Payment Method</span>
              <span className="font-semibold">
                UPI
              </span>
            </div>

            <div className="flex justify-between">
              <span>Payment Status</span>

              <span className="bg-light-green px-3 py-1 rounded-full text-sm">
                Simulated Success
              </span>
            </div>

            <div className="flex flex-wrap justify-between gap-2">
              <span>Test Reference</span>

              <span className="text-sm">
                {order.paymentReference}
              </span>
            </div>

          </div>

        </div>

        {/* Action Buttons */}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-6">

          <Link
            to="/my-orders"
            className="bg-primary-green text-white rounded-lg py-3 flex items-center justify-center gap-2 hover:bg-secondary-green transition"
          >

            <Package size={20} />
            View My Orders

          </Link>

          <Link
            to="/shop"
            className="border border-primary-green rounded-lg py-3 flex items-center justify-center gap-2 hover:bg-light-green transition"
          >

            <ShoppingBag size={20} />
            Continue Shopping

          </Link>

        </div>

      </div>

    </div>
  )
}

export default OrderConfirmation