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
} from 'lucide-react'

import { useAuth } from '../../hooks/useAuth.js'

import {
  loadDemoOrders,
  formatMoney,
} from '../../data/customerDemoOrders.js'

// Order tracking stages

const trackingStages = [
  {
    status: 'pending',
    title: 'Order Placed',
    description: 'Your order is awaiting confirmation.',
    icon: ShoppingBag,
  },
  {
    status: 'confirmed',
    title: 'Order Confirmed',
    description: 'Your order has been confirmed.',
    icon: CheckCircle,
  },
  {
    status: 'processing',
    title: 'Processing',
    description: 'Your plants and flowers are being prepared.',
    icon: Clock,
  },
  {
    status: 'packed',
    title: 'Packed',
    description: 'Your order has been carefully packed.',
    icon: Package,
  },
  {
    status: 'out_for_delivery',
    title: 'Out for Delivery',
    description: 'Your order is on its way.',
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

  packed: 'bg-purple-100 text-purple-800',

  out_for_delivery: 'bg-blue-100 text-blue-800',

  delivered: 'bg-green-100 text-green-800',

  cancelled: 'bg-red-100 text-red-800',
}

function TrackOrder() {
  const { orderId } = useParams()

  const { user, session, profile } = useAuth()

  const accountId =
    user?.id ||
    session?.user?.id ||
    profile?.user_id ||
    profile?.id

  // Load customer's orders

  const orders = loadDemoOrders(accountId)

  const order = orders.find(
    (item) => item.id === orderId
  )

  // Order not found

  if (!order) {
    return (
      <div className="max-w-xl mx-auto bg-cream border border-light-green rounded-2xl p-10 text-center">

        <AlertCircle
          size={50}
          className="mx-auto mb-4 text-secondary-green"
        />

        <h1 className="text-2xl font-bold">
          Order Not Found
        </h1>

        <p className="text-secondary-green mt-3">
          This order is unavailable or does not
          belong to your account.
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

  // Current order stage

  const currentStage = trackingStages.findIndex(
    (stage) => stage.status === order.status
  )

  const isCancelled = order.status === 'cancelled'

  const isDelivered = order.status === 'delivered'

  const statusLabel =
    order.status === 'out_for_delivery'
      ? 'Out for Delivery'
      : order.status.charAt(0).toUpperCase() +
        order.status.slice(1)

  return (
    <div className="max-w-6xl mx-auto text-primary-green">

      {/* Back button */}

      <Link
        to="/my-orders"
        className="inline-flex items-center gap-2 mb-6 text-secondary-green hover:text-primary-green transition"
      >

        <ArrowLeft size={20} />

        Back to My Orders

      </Link>

      {/* Page heading */}

      <div className="mb-8">

        <h1 className="text-3xl font-bold">
          Track Order
        </h1>

        <p className="text-secondary-green mt-2">
          View the progress of your order.
        </p>

      </div>

      {/* Development notice */}

      <div className="bg-light-green/40 border border-light-green rounded-lg p-4 mb-6 text-sm flex items-start gap-3">

        <AlertCircle
          size={20}
          className="shrink-0"
        />

        <p>
          This is a test order. Live delivery updates
          will be available after backend integration.
        </p>

      </div>

      {/* Order information */}

      <div className="bg-cream border border-light-green rounded-2xl p-6 mb-6">

        <div className="flex flex-wrap justify-between items-center gap-4">

          <div>

            <p className="text-sm text-secondary-green">
              Order Number
            </p>

            <h2 className="text-xl font-bold mt-1">
              #{order.orderNumber}
            </h2>

            <p className="text-sm text-secondary-green mt-2">

              Placed on{' '}

              {new Date(order.createdAt)
                .toLocaleString('en-IN', {
                  dateStyle: 'medium',
                  timeStyle: 'short',
                })}

            </p>

          </div>

          <span
            className={`px-4 py-2 rounded-full text-sm font-medium ${
              statusStyles[order.status] ||
              'bg-light-green'
            }`}
          >

            {statusLabel}

          </span>

        </div>

      </div>

      {/* Main layout */}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

        {/* Left column */}

        <div className="lg:col-span-2 space-y-6">

          {/* Tracking timeline */}

          <section className="bg-cream border border-light-green rounded-2xl p-6">

            <h2 className="text-xl font-bold mb-8 flex items-center gap-2">

              <Truck size={23} />

              Order Tracking

            </h2>

            {isCancelled ? (

              <div className="bg-red-50 border border-red-200 rounded-xl p-6 text-center">

                <XCircle
                  size={50}
                  className="mx-auto text-red-600 mb-4"
                />

                <h3 className="font-bold text-red-700 text-xl">
                  Order Cancelled
                </h3>

                <p className="text-red-600 text-sm mt-3">
                  This order has been cancelled.
                </p>

                {order.cancellationReason && (

                  <p className="text-sm text-red-600 mt-2">
                    Reason: {order.cancellationReason}
                  </p>

                )}

              </div>

            ) : (

              <div>

                {trackingStages.map((stage, index) => {

                  const completed =
                    index < currentStage ||
                    (
                      isDelivered &&
                      index === currentStage
                    )

                  const active =
                    index === currentStage &&
                    !isDelivered

                  const last =
                    index === trackingStages.length - 1

                  const Icon = stage.icon

                  return (
                    <div
                      key={stage.status}
                      className="relative flex gap-5"
                    >

                      {/* Timeline connector */}

                      {!last && (

                        <div
                          className={`absolute left-5 top-10 w-0.5 h-[calc(100%-40px)] ${
                            index < currentStage
                              ? 'bg-primary-green'
                              : 'bg-light-green'
                          }`}
                        />

                      )}

                      {/* Stage icon */}

                      <div
                        className={`relative z-10 w-10 h-10 shrink-0 rounded-full flex items-center justify-center ${
                          completed
                            ? 'bg-primary-green text-white'
                            : active
                            ? 'bg-light-green text-primary-green ring-2 ring-primary-green'
                            : 'bg-beige text-secondary-green border border-light-green'
                        }`}
                      >

                        {completed ? (

                          <CheckCircle size={21} />

                        ) : active ? (

                          <Icon size={21} />

                        ) : (

                          <Circle size={18} />

                        )}

                      </div>

                      {/* Stage details */}

                      <div
                        className={`flex-1 ${
                          last ? 'pb-0' : 'pb-9'
                        }`}
                        aria-current={
                          active ? 'step' : undefined
                        }
                      >

                        <div className="flex flex-wrap items-center gap-2">

                          <h3
                            className={`font-semibold ${
                              completed || active
                                ? 'text-primary-green'
                                : 'text-secondary-green/70'
                            }`}
                          >

                            {stage.title}

                          </h3>

                          {active && (

                            <span className="bg-light-green text-primary-green rounded-full px-3 py-1 text-xs">

                              Current Status

                            </span>

                          )}

                        </div>

                        <p className="text-sm text-secondary-green mt-2">

                          {completed || active
                            ? stage.description
                            : 'Awaiting update'}

                        </p>

                        {index === 0 && currentStage >= 0 && (

                          <p className="text-xs text-secondary-green mt-2">

                            {new Date(
                              order.createdAt
                            ).toLocaleString('en-IN')}

                          </p>

                        )}

                      </div>

                    </div>
                  )
                })}

              </div>

            )}

          </section>

          {/* Order items */}

          <section className="bg-cream border border-light-green rounded-2xl p-6">

            <h2 className="text-xl font-bold mb-5 flex items-center gap-2">

              <Package size={23} />

              Order Items

            </h2>

            {order.items.map((item, index) => (

              <div
                key={`${item.id}-${index}`}
                className="flex items-center justify-between gap-4 border-b border-light-green py-4"
              >

                <div className="flex items-center gap-4">

                  <div className="w-14 h-14 bg-light-green rounded-lg flex items-center justify-center">

                    <Package size={25} />

                  </div>

                  <div>

                    <h3 className="font-semibold">
                      {item.name}
                    </h3>

                    <p className="text-sm text-secondary-green mt-1">
                      Quantity: {item.quantity}
                    </p>

                  </div>

                </div>

                <p className="font-semibold">

                  {formatMoney(
                    item.price * item.quantity
                  )}

                </p>

              </div>

            ))}

          </section>

        </div>

        {/* Right column */}

        <div className="space-y-6">

          {/* Delivery address */}

          <section className="bg-cream border border-light-green rounded-2xl p-6">

            <h2 className="text-lg font-bold flex items-center gap-2 mb-4">

              <MapPin size={22} />

              Delivery Address

            </h2>

            <p className="text-sm text-secondary-green leading-relaxed">

              {order.addressLabel ||
                'Address unavailable'}

            </p>

          </section>

          {/* Payment information */}

          <section className="bg-cream border border-light-green rounded-2xl p-6">

            <h2 className="text-lg font-bold flex items-center gap-2 mb-5">

              <CreditCard size={22} />

              Payment Information

            </h2>

            <div className="space-y-4 text-sm">

              <div className="flex justify-between gap-3">

                <span className="text-secondary-green">
                  Payment Method
                </span>

                <span className="font-semibold">
                  UPI
                </span>

              </div>

              <div className="flex flex-wrap justify-between gap-2">

                <span className="text-secondary-green">
                  Payment Status
                </span>

                <span className="bg-light-green rounded-full px-3 py-1 text-xs">

                  {order.paymentStatus ===
                    'simulated_success'
                    ? 'Simulated Success'
                    : 'Pending'}

                </span>

              </div>

              <div className="flex justify-between gap-3">

                <span className="text-secondary-green">
                  Subtotal
                </span>

                <span>
                  {formatMoney(order.subtotal)}
                </span>

              </div>

              <div className="flex justify-between gap-3">

                <span className="text-secondary-green">
                  Delivery Charge
                </span>

                <span>

                  {formatMoney(
                    order.deliveryCharge
                  )}

                </span>

              </div>

              <div className="border-t border-light-green pt-4 flex justify-between items-center gap-3">

                <span className="font-bold">
                  Total Amount
                </span>

                <span className="text-xl font-bold">

                  {formatMoney(
                    order.totalPayable
                  )}

                </span>

              </div>

            </div>

          </section>

          {/* Order details button */}

          <Link
            to={`/order-confirmation/${order.id}`}
            className="w-full flex justify-center items-center gap-2 bg-primary-green text-white rounded-lg py-3.5 font-semibold hover:bg-secondary-green transition"
          >

            <Package size={19} />

            View Order Details

          </Link>

          {/* Continue shopping */}

          <Link
            to="/shop"
            className="w-full flex justify-center items-center gap-2 border border-primary-green rounded-lg py-3.5 hover:bg-light-green transition"
          >

            <ShoppingBag size={19} />

            Continue Shopping

          </Link>

        </div>

      </div>

    </div>
  )
}

export default TrackOrder