import { useEffect, useRef, useState } from 'react'

import {
  Link,
  useLocation,
  useNavigate,
} from 'react-router-dom'

import {
  ArrowLeft,
  Smartphone,
  QrCode,
  ShieldCheck,
  Lock,
  CheckCircle,
  XCircle,
  RefreshCw,
  AlertCircle,
  MapPin,
  Package,
} from 'lucide-react'

import { useAuth } from '../../hooks/useAuth.js'
import { useCart } from '../../context/CartContext.js'

import { productService } from '../../services/productService.js'
import { categoryService } from '../../services/categoryService.js'

import {
  loadCustomerAddresses,
} from '../../data/customerAddresses.js'

import {
  createDemoOrder,
  loadDemoOrders,
} from '../../data/customerDemoOrders.js'

import {
  loadDeliveryAreas,
  checkDeliveryAvailability,
} from '../../data/deliveryAreas.js'

// =========================================
// FORMAT PRICE
// =========================================

function formatPrice(price) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(Number(price))
}

// =========================================
// VALIDATE PAYMENT AMOUNT
// =========================================

function validAmount(value) {
  return (
    typeof value === 'number' &&
    Number.isFinite(value) &&
    value >= 0
  )
}

function sameAmount(first, second) {
  return (
    validAmount(first) &&
    validAmount(second) &&
    Math.abs(first - second) < 0.000001
  )
}

// =========================================
// FORMAT DELIVERY ADDRESS
// =========================================

function addressLabel(address) {
  return [
    address.locality,
    address.townVillage,
    address.district,
    address.state,
    address.pincode,
  ]
    .filter(Boolean)
    .join(', ')
}

// =========================================
// VALIDATE PAYMENT PREVIEW
// =========================================

function validatePaymentPreview(
  accountId,
  cart,
  cartReady,
  preview
) {

  function invalid(message) {
    return {
      valid: false,
      message,
    }
  }

  // Validate Customer and Cart

  if (
    !accountId ||
    !cartReady ||
    !preview ||
    String(preview.accountId) !== String(accountId) ||
    !Array.isArray(cart) ||
    cart.length === 0 ||
    preview.cartSignature !== JSON.stringify(cart) ||
    !Array.isArray(preview.items) ||
    preview.items.length !== cart.length
  ) {

    return invalid(
      'Please review your current cart and delivery address before continuing.'
    )

  }

  // Validate Cart Products and Quantities

  const cartItems = new Map(
    cart.map((item) => [
      String(item.productId),
      item.quantity,
    ])
  )

  const seen = new Set()

  let calculatedSubtotal = 0

  for (const item of preview.items) {

    const id = String(item?.id ?? '')

    if (
      !id ||
      seen.has(id) ||
      !Number.isSafeInteger(item?.quantity) ||
      item.quantity <= 0 ||
      cartItems.get(id) !== item.quantity ||
      !validAmount(item.price)
    ) {

      return invalid(
        'Your order items have changed. Please return to checkout.'
      )

    }

    seen.add(id)

    calculatedSubtotal +=
      item.price * item.quantity

  }

  // Validate Payment Totals

  if (

    !sameAmount(
      preview.subtotal,
      calculatedSubtotal
    ) ||

    !validAmount(preview.deliveryCharge) ||

    !sameAmount(
      preview.totalPayable,
      preview.subtotal + preview.deliveryCharge
    )

  ) {

    return invalid(
      'The payment amount is invalid. Please review your checkout.'
    )

  }

  // Load Latest Customer Address

  const address = loadCustomerAddresses(
    accountId
  ).find(
    (item) =>
      String(item.id) ===
      String(preview.addressId)
  )

  // Check Latest Delivery Availability

  const availability = checkDeliveryAvailability(

    address,

    loadDeliveryAreas()

  )

  // Prevent Payment if Delivery Is Unavailable

  if (!availability.available) {

    return invalid(
      availability.message
    )

  }

  // Check Delivery Area and Delivery Charge

  if (

    !preview.deliveryAreaId ||

    String(preview.deliveryAreaId) !==
      String(availability.area.id) ||

    !sameAmount(
      preview.deliveryCharge,
      availability.deliveryCharge
    ) ||

    preview.addressLabel !== addressLabel(address)

  ) {

    return invalid(
      'Your delivery address or delivery charge has changed. Return to checkout to review the updated amount.'
    )

  }

  return {

    valid: true,

    address,

    availability,

    subtotal: preview.subtotal,

    deliveryCharge: availability.deliveryCharge,

    totalPayable: preview.totalPayable,

  }

}

// =========================================
// GET LATEST PRODUCT PRICE
// =========================================

function getSellingPrice(product) {

  const price = Number(product.price)

  const discount =
    Number(product.discounted_price)

  if (
    product.discounted_price != null &&
    String(product.discounted_price).trim() !== '' &&
    Number.isFinite(discount) &&
    discount >= 0 &&
    discount < price
  ) {

    return discount

  }

  return price

}

// =========================================
// VALIDATE LATEST PRODUCTS
// =========================================

function validateProducts(
  items,
  products,
  categories
) {

  for (const item of items) {

    const product = products.find(
      (record) =>
        String(record.id) === String(item.id)
    )

    if (

      !product ||

      product.is_active !== true ||

      (
        product.category_id &&

        !categories.some(
          (category) =>
            category.is_active === true &&

            String(category.id) ===
              String(product.category_id)
        )
      ) ||

      product.price == null ||

      String(product.price).trim() === '' ||

      !validAmount(Number(product.price)) ||

      item.quantity >
        Math.floor(
          Number(product.stock_quantity) || 0
        )

    ) {

      throw new Error(
        'A product or quantity is no longer available. Please review your cart.'
      )

    }

    if (
      !sameAmount(
        getSellingPrice(product),
        item.price
      )
    ) {

      throw new Error(
        'A product price has changed. Please return to checkout.'
      )

    }

  }

}

// =========================================
// PREVENT DUPLICATE TEST ORDER IDS
// =========================================

function getDemoOrderId(accountId, locationKey) {

  const key =
    `syntu-ksiar-demo-preview-${accountId}-${locationKey}`

  try {

    const saved = sessionStorage.getItem(key)

    if (saved) {
      return saved
    }

    const id = crypto.randomUUID()

    sessionStorage.setItem(key, id)

    return id

  } catch {

    return `${locationKey}-demo`

  }

}

// =========================================
// MAIN UPI PAYMENT PAGE
// =========================================

function UPIPayment() {

  const location = useLocation()

  const navigate = useNavigate()

  const {
    user,
    session,
    profile,
  } = useAuth()

  const {
    cart,
    cartReady,
    clearCart,
  } = useCart()

  const accountId =
    user?.id ||
    session?.user?.id ||
    profile?.user_id ||
    profile?.id

  const preview =
    location.state?.paymentPreview

  // Payment States

  const [paymentStatus, setPaymentStatus] =
    useState('pending')

  const [demoError, setDemoError] =
    useState('')

  const [creatingOrder, setCreatingOrder] =
    useState(false)

  // Prevent Duplicate Button Clicks

  const creatingRef = useRef(false)

  const mountedRef = useRef(false)

  const latestRef = useRef({
    accountId,
    cart,
    cartReady,
    preview,
    clearCart,
  })

  useEffect(() => {

    mountedRef.current = true

    return () => {
      mountedRef.current = false
    }

  }, [])

  useEffect(() => {

    latestRef.current = {
      accountId,
      cart,
      cartReady,
      preview,
      clearCart,
    }

  }, [
    accountId,
    cart,
    cartReady,
    preview,
    clearCart,
  ])

  // Generate Test Order ID

  const [demoOrderId] = useState(
    () => getDemoOrderId(
      accountId,
      location.key
    )
  )

  // Generate Payment Preview Reference

  const previewReference =
    `PREVIEW-${demoOrderId
      .slice(0, 8)
      .toUpperCase()}`

  // =========================================
  // CHECK EXISTING TEST ORDER
  // =========================================

  const existingOrder =

    accountId &&
    preview &&
    String(preview.accountId) === String(accountId)

      ? loadDemoOrders(accountId).find(
          (order) =>
            order.id === demoOrderId
        )

      : null

  // Validate Checkout Preview

  const validation = validatePaymentPreview(

    accountId,

    cart,

    cartReady,

    preview

  )

  // =========================================
  // INVALID OR ALREADY COMPLETED PREVIEW
  // =========================================

  if (existingOrder || !validation.valid) {

    return (

      <div className="max-w-xl mx-auto bg-cream border border-light-green rounded-2xl p-10 text-center text-primary-green">

        {existingOrder ? (

          <CheckCircle
            size={45}
            className="mx-auto text-green-600 mb-4"
          />

        ) : (

          <AlertCircle
            size={45}
            className="mx-auto text-secondary-green mb-4"
          />

        )}

        <h1 className="text-2xl font-bold">

          {existingOrder

            ? 'Test Order Already Created'

            : 'Review Your Checkout'}

        </h1>

        <p className="text-secondary-green mt-3">

          {existingOrder

            ? 'This payment preview has already created a test order.'

            : validation.message}

        </p>

        <Link

          to={
            existingOrder

              ? `/order-confirmation/${existingOrder.id}`

              : '/checkout'
          }

          replace

          className="inline-block bg-primary-green text-white px-6 py-3 rounded-lg mt-6 hover:bg-secondary-green transition"

        >

          {existingOrder

            ? 'View Order'

            : 'Return to Checkout'}

        </Link>

      </div>

    )

  }

  // Validated Payment Information

  const {

    address: selectedAddress,

    subtotal,

    deliveryCharge,

    totalPayable,

  } = validation

  // =========================================
  // RECHECK CURRENT PAYMENT PREVIEW
  // =========================================

  function checkCurrentPreview() {

    const current = latestRef.current

    if (

      String(current.accountId) !==
        String(accountId) ||

      current.preview !== preview

    ) {

      throw new Error(
        'Your checkout session has changed.'
      )

    }

    const result = validatePaymentPreview(

      current.accountId,

      current.cart,

      current.cartReady,

      current.preview

    )

    if (!result.valid) {

      throw new Error(
        result.message
      )

    }

    if (

      JSON.stringify(result.address) !==

      JSON.stringify(selectedAddress)

    ) {

      throw new Error(
        'Your delivery address has changed. Please return to checkout.'
      )

    }

    return result

  }

  // =========================================
  // SIMULATE SUCCESSFUL PAYMENT
  // =========================================

  const simulateSuccess = () => {

    setDemoError('')

    try {

      checkCurrentPreview()

      setPaymentStatus('success')

    } catch (error) {

      setDemoError(error.message)

    }

  }

  // =========================================
  // SIMULATE FAILED PAYMENT
  // =========================================

  const simulateFailure = () => {

    setDemoError('')

    setPaymentStatus('failed')

  }

  // =========================================
  // RETRY PAYMENT
  // =========================================

  const retryPayment = () => {

    if (creatingRef.current) return

    setDemoError('')

    setPaymentStatus('pending')

  }

  // =========================================
  // CREATE FRONTEND TEST ORDER
  // =========================================

  const handleCreateDemoOrder = async () => {

    // Prevent Duplicate Button Clicks

    if (creatingRef.current) return

    creatingRef.current = true

    setCreatingOrder(true)

    setDemoError('')

    try {

      // Require Successful Simulation

      if (paymentStatus !== 'success') {

        throw new Error(
          'Complete the payment simulation first.'
        )

      }

      // Check Whether Order Already Exists

      const savedOrder = loadDemoOrders(
        accountId
      ).find(
        (order) => order.id === demoOrderId
      )

      if (savedOrder) {

        navigate(

          `/order-confirmation/${savedOrder.id}`,

          { replace: true }

        )

        return

      }

      // Validate Current Checkout

      checkCurrentPreview()

      // Check Latest Product Prices and Stock

      const [products, categories] =
        await Promise.all([

          productService.listProducts(),

          categoryService.listCategories(),

        ])

      if (!mountedRef.current) return

      validateProducts(

        preview.items,

        products,

        categories

      )

      // Recheck Latest Delivery Information

      const latest = checkCurrentPreview()

      // Final Duplicate Order Check

      const duplicate = loadDemoOrders(
        accountId
      ).find(
        (order) => order.id === demoOrderId
      )

      if (duplicate) {

        navigate(

          `/order-confirmation/${duplicate.id}`,

          { replace: true }

        )

        return

      }

      // Prepare Validated Order Information

      const orderPreview = {

        ...preview,

        deliveryAreaId:
          latest.availability.area.id,

        deliveryCharge:
          latest.deliveryCharge,

        subtotal:
          latest.subtotal,

        totalPayable:
          latest.totalPayable,

        addressLabel:
          addressLabel(latest.address),

      }

      // Save Test Order

      const order = createDemoOrder(

        accountId,

        demoOrderId,

        orderPreview,

        previewReference

      )

      // Clear Cart After Successful Order Creation

      latestRef.current.clearCart()

      // Navigate to Order Confirmation

      navigate(

        `/order-confirmation/${order.id}`,

        { replace: true }

      )

    } catch (error) {

      if (mountedRef.current) {

        setDemoError(

          error instanceof Error

            ? error.message

            : 'Unable to create the test order.'

        )

      }

    } finally {

      creatingRef.current = false

      if (mountedRef.current) {

        setCreatingOrder(false)

      }

    }

  }

  return (

    <div className="max-w-2xl mx-auto text-primary-green">

      {/* Back to Checkout */}

      <Link
        to="/checkout"
        className="inline-flex items-center gap-2 mb-6 text-secondary-green hover:text-primary-green transition"
      >

        <ArrowLeft size={20} />

        Back to Checkout

      </Link>

      {/* Payment Heading */}

      <div className="mb-6">

        <h1 className="text-3xl font-bold">
          UPI Payment
        </h1>

        <p className="text-secondary-green mt-2">
          Review your payment details.
        </p>

      </div>

      {/* Development Notice */}

      <div className="bg-beige border border-light-green rounded-lg p-4 mb-6 flex items-start gap-3">

        <AlertCircle
          size={22}
          className="shrink-0"
        />

        <div>

          <p className="font-semibold text-sm">
            Payment Preview Mode
          </p>

          <p className="text-sm text-secondary-green mt-1">

            Real UPI payments are not connected.
            No money will be transferred. Only a local
            test order can be created.

          </p>

        </div>

      </div>

      {/* =========================================
          PENDING PAYMENT PREVIEW
          ========================================= */}

      {paymentStatus === 'pending' && (

        <div className="bg-cream border border-light-green rounded-2xl p-6 sm:p-8">

          {/* Payment Amount */}

          <div className="text-center mb-6">

            <div className="w-20 h-20 bg-light-green rounded-full flex items-center justify-center mx-auto mb-4">

              <Smartphone
                size={38}
                className="text-primary-green"
              />

            </div>

            <p className="text-sm text-secondary-green">
              Total Payable
            </p>

            <h2 className="text-4xl font-bold mt-2">

              {formatPrice(totalPayable)}

            </h2>

            <p className="text-xs text-secondary-green mt-3">

              Preview Reference: {previewReference}

            </p>

          </div>

          {/* =========================================
              ORDER AMOUNT BREAKDOWN
              ========================================= */}

          <div className="bg-beige rounded-xl p-5 space-y-3">

            <div className="flex justify-between gap-3 text-sm">

              <span className="text-secondary-green">
                Product Subtotal
              </span>

              <span>

                {formatPrice(subtotal)}

              </span>

            </div>

            <div className="flex justify-between gap-3 text-sm">

              <span className="text-secondary-green">
                Delivery Charge
              </span>

              <span>

                {formatPrice(deliveryCharge)}

              </span>

            </div>

            <div className="flex justify-between gap-3 border-t border-light-green pt-3 font-bold">

              <span>
                Total Payable
              </span>

              <span>

                {formatPrice(totalPayable)}

              </span>

            </div>

          </div>

          {/* =========================================
              QR PAYMENT PLACEHOLDER
              ========================================= */}

          <div className="text-center border-t border-light-green mt-7 pt-7">

            <h3 className="text-xl font-bold">
              Scan and Pay with UPI
            </h3>

            <div className="w-48 h-48 mx-auto mt-5 bg-beige border-2 border-dashed border-secondary-green/40 rounded-xl flex flex-col items-center justify-center gap-3">

              <QrCode
                size={65}
                className="text-secondary-green"
              />

              <span className="text-xs text-secondary-green">

                QR Not Generated

              </span>

            </div>

            <p className="text-sm text-secondary-green mt-4">

              A payment QR code will appear after
              the real UPI gateway is integrated.

            </p>

          </div>

          {/* =========================================
              UPI PAYMENT APPLICATIONS
              ========================================= */}

          <div className="mt-7 border-t border-light-green pt-6">

            <h3 className="font-semibold text-center mb-5">
              UPI Payment Applications
            </h3>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">

              {[

                {
                  name: 'Google Pay',
                  initial: 'G',
                  color: 'text-blue-600',
                },

                {
                  name: 'PhonePe',
                  initial: 'P',
                  color: 'text-purple-700',
                },

                {
                  name: 'Paytm',
                  initial: 'P',
                  color: 'text-sky-600',
                },

                {
                  name: 'Other UPI',
                  initial: 'U',
                  color: 'text-primary-green',
                },

              ].map((app) => (

                <div
                  key={app.name}
                  className="border border-light-green rounded-xl p-3 text-center"
                >

                  <span className={`block text-2xl font-bold mb-2 ${app.color}`}>

                    {app.initial}

                  </span>

                  <p className="text-xs">

                    {app.name}

                  </p>

                </div>

              ))}

            </div>

          </div>

          {/* =========================================
              DELIVERY DESTINATION
              ========================================= */}

          <div className="border-t border-light-green mt-6 pt-5">

            <div className="flex items-start gap-3">

              <MapPin
                size={23}
                className="text-secondary-green shrink-0"
              />

              <div>

                <h3 className="font-semibold">
                  Deliver To
                </h3>

                <p className="text-sm mt-1">

                  {selectedAddress.fullName}

                </p>

                <p className="text-sm text-secondary-green mt-1 whitespace-pre-wrap">

                  {selectedAddress.address}

                </p>

                <p className="text-sm text-secondary-green mt-1">

                  {[

                    selectedAddress.locality,

                    selectedAddress.townVillage,

                    selectedAddress.district,

                    selectedAddress.state,

                  ]
                    .filter(Boolean)
                    .join(', ')}

                  {' - '}

                  {selectedAddress.pincode}

                </p>

              </div>

            </div>

          </div>

          {/* Real Payment Remains Disabled */}

          <button
            type="button"
            disabled
            className="w-full bg-primary-green text-white py-3.5 rounded-lg flex items-center justify-center gap-2 mt-6 opacity-50 cursor-not-allowed"
          >

            <Lock size={18} />

            Pay Now

          </button>

          <div className="flex items-center justify-center gap-2 mt-4 text-xs text-secondary-green">

            <ShieldCheck size={17} />

            Payment gateway not connected

          </div>

          {/* =========================================
              FRONTEND PAYMENT TESTING
              ========================================= */}

          <div className="border-t border-light-green mt-7 pt-6">

            <h3 className="font-bold mb-2">
              Test Payment States
            </h3>

            <p className="text-sm text-secondary-green mb-4">

              These buttons only simulate interface
              responses for development.

            </p>

            {/* Validation Error */}

            {demoError && (

              <div
                role="alert"
                className="bg-red-100 text-red-700 rounded-lg p-3 text-sm mb-4"
              >

                {demoError}

              </div>

            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">

              <button
                type="button"
                onClick={simulateSuccess}
                className="bg-green-100 border border-green-200 text-green-700 rounded-lg py-3 px-4 font-medium hover:bg-green-200 transition cursor-pointer"
              >

                Simulate Success

              </button>

              <button
                type="button"
                onClick={simulateFailure}
                className="bg-red-100 border border-red-200 text-red-700 rounded-lg py-3 px-4 font-medium hover:bg-red-200 transition cursor-pointer"
              >

                Simulate Failure

              </button>

            </div>

          </div>

        </div>

      )}

      {/* =========================================
          SUCCESSFUL PAYMENT SIMULATION
          ========================================= */}

      {paymentStatus === 'success' && (

        <div className="bg-cream border border-light-green rounded-2xl py-12 px-6 text-center">

          <div className="w-24 h-24 rounded-full bg-green-100 flex items-center justify-center mx-auto mb-6">

            <CheckCircle
              size={55}
              className="text-green-600"
            />

          </div>

          <h2 className="text-2xl font-bold text-green-700">

            Payment Success Simulation

          </h2>

          <p className="text-secondary-green mt-3">

            The successful payment interface is working.

          </p>

          <p className="text-sm text-secondary-green mt-3">

            This is a test only. No money has been
            transferred. You can create a test order
            to preview the order confirmation page.

          </p>

          {/* Test Payment Reference */}

          <div className="bg-beige rounded-lg p-4 mt-6">

            <p className="text-sm text-secondary-green">

              Preview Reference

            </p>

            <p className="font-semibold mt-1">

              {previewReference}

            </p>

          </div>

          {/* Test Order Error */}

          {demoError && (

            <div
              role="alert"
              className="bg-red-100 border border-red-200 text-red-700 rounded-lg p-3 text-sm mt-5"
            >

              {demoError}

            </div>

          )}

          {/* Create Test Order Button */}

          <button
            type="button"
            onClick={handleCreateDemoOrder}
            disabled={creatingOrder}
            className="w-full flex items-center justify-center gap-2 bg-primary-green text-white px-6 py-3.5 rounded-lg mt-6 font-semibold hover:bg-secondary-green transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >

            <Package size={20} />

            {creatingOrder

              ? 'Checking and Saving...'

              : 'Create Test Order'}

          </button>

          {/* Other Actions */}

          <div className="flex flex-wrap justify-center gap-3 mt-4">

            <button
              type="button"
              onClick={retryPayment}
              disabled={creatingOrder}
              className="flex items-center justify-center gap-2 border border-light-green rounded-lg px-5 py-3 hover:bg-beige cursor-pointer transition disabled:opacity-50"
            >

              <RefreshCw size={18} />

              Test Again

            </button>

            <Link
              to="/checkout"
              className="border border-light-green px-5 py-3 rounded-lg hover:bg-beige transition"
            >

              Return to Checkout

            </Link>

          </div>

        </div>

      )}

      {/* =========================================
          FAILED PAYMENT SIMULATION
          ========================================= */}

      {paymentStatus === 'failed' && (

        <div className="bg-cream border border-light-green rounded-2xl py-12 px-6 text-center">

          <div className="w-24 h-24 rounded-full bg-red-100 flex items-center justify-center mx-auto mb-6">

            <XCircle
              size={55}
              className="text-red-600"
            />

          </div>

          <h2 className="text-2xl font-bold text-red-700">

            Payment Failure Simulation

          </h2>

          <p className="text-secondary-green mt-3">

            The failed payment interface is working.

          </p>

          <p className="text-sm text-secondary-green mt-2">

            No actual payment was attempted.
            Your shopping cart remains unchanged.

          </p>

          <div className="flex flex-wrap justify-center gap-3 mt-7">

            <button
              type="button"
              onClick={retryPayment}
              className="bg-primary-green text-white px-6 py-3 rounded-lg hover:bg-secondary-green transition cursor-pointer flex items-center justify-center gap-2"
            >

              <RefreshCw size={18} />

              Retry Payment Preview

            </button>

            <Link
              to="/checkout"
              className="border border-light-green rounded-lg px-5 py-3 hover:bg-beige transition"
            >

              Back to Checkout

            </Link>

          </div>

        </div>

      )}

    </div>

  )

}

export default UPIPayment