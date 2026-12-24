import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'

import {
  ArrowLeft,
  MapPin,
  Plus,
  Pencil,
  ShoppingBag,
  Sprout,
  AlertCircle,
  CheckCircle2,
  CreditCard,
  X,
} from 'lucide-react'

import { useAuth } from '../../hooks/useAuth.js'
import { useCart } from '../../context/CartContext.js'

import {
  addressService,
  MEGHALAYA_DISTRICTS,
} from '../../services/addressService.js'

import { storeSettingsService } from '../../services/storeSettingsService.js'
import { deliveryAreaService } from '../../services/deliveryAreaService.js'
import { orderService } from '../../services/orderService.js'
import { paymentService } from '../../services/paymentService.js'

// =========================================
// INPUT STYLE
// =========================================

const inputStyle =
  'w-full bg-cream text-primary-green border border-light-green rounded-lg px-4 py-3 outline-none focus:border-primary-green'

// =========================================
// DEFAULT ADDRESS FORM
// =========================================

const emptyAddressForm = {
  label: 'Home',
  recipient_name: '',
  phone: '',
  address_line1: '',
  address_line2: '',
  locality: '',
  city: '',
  district: 'East Khasi Hills',
  state: 'Meghalaya',
  postal_code: '',
  landmark: '',
  is_default: false,
}

// =========================================
// FORMAT CURRENCY
// =========================================

function formatPrice(value) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(Number(value || 0))
}

// =========================================
// CHECKOUT COMPONENT
// =========================================

function Checkout() {

  const navigate = useNavigate()

  const { user } = useAuth()

  const {
    cart,
    cartCount,
    originalTotal,
    subtotal,
    totalSavings,
    hasUnavailableItems,
    cartLoading,
    refreshCart,
  } = useCart()

  // Checkout State

  const [addresses, setAddresses] = useState([])

  const [selectedAddressId, setSelectedAddressId] =
    useState('')

  const [storeSettings, setStoreSettings] =
    useState(null)

  const [deliveryAreas, setDeliveryAreas] =
    useState([])

  const [orderNotes, setOrderNotes] =
    useState('')

  const [loading, setLoading] = useState(true)

  const [error, setError] = useState('')

  const [placingOrder, setPlacingOrder] =
    useState(false)

  // UPI Payment Only

  const paymentMethod = 'upi'

  const [paymentAvailable, setPaymentAvailable] =
    useState(false)

  // Prevent Duplicate Order Submissions

  const placingOrderRef = useRef(false)

  const idempotencyKeyRef =
    useRef(crypto.randomUUID())

  // Address Modal State

  const [showAddressModal, setShowAddressModal] =
    useState(false)

  const [editingAddressId, setEditingAddressId] =
    useState(null)

  const [addrForm, setAddrForm] =
    useState(emptyAddressForm)

  const [addrError, setAddrError] =
    useState('')

  const [savingAddr, setSavingAddr] =
    useState(false)

  // =========================================
  // INITIALIZE CHECKOUT
  // =========================================

  useEffect(() => {

    let active = true

    async function initCheckout() {

      if (!user?.id) return

      setLoading(true)

      setError('')

      setPaymentAvailable(false)

      try {

        const [
          addrList,
          settings,
          areasList,
          paymentAvailability,
        ] = await Promise.all([

          addressService.listAddresses(user.id),

          storeSettingsService.getPublicStoreSettings(),

          deliveryAreaService
            .listDeliveryAreas()
            .catch(() => []),

          paymentService
            .getAvailability()
            .catch(() => ({
              available: false,
            })),

          refreshCart(),
        ])

        if (!active) return

        setAddresses(addrList)

        const defaultAddr =
          addrList.find((a) => a.is_default) ||
          addrList[0]

        setSelectedAddressId(defaultAddr?.id || '')

        setStoreSettings(settings)

        setDeliveryAreas(areasList)

        setPaymentAvailable(
          paymentAvailability.available === true
        )

      } catch (err) {

        if (active) {

          setError(
            err instanceof Error
              ? err.message
              : 'Unable to load checkout.'
          )

        }

      } finally {

        if (active) {
          setLoading(false)
        }

      }
    }

    initCheckout()

    return () => {
      active = false
    }

  }, [user?.id, refreshCart])

  // =========================================
  // DELIVERY AND PAYMENT CALCULATIONS
  // =========================================

  const selectedAddress =
    addresses.find(
      (addr) => addr.id === selectedAddressId
    ) || null

  const deliveryResult =
    storeSettingsService.evaluateDelivery(
      selectedAddress,
      storeSettings,
      subtotal,
      paymentMethod,
      deliveryAreas
    )

  const taxRate =
    Number(storeSettings?.tax_rate || 0)

  const estimatedTax =
    Math.round(
      ((subtotal * taxRate) / 100) * 100
    ) / 100

  const deliveryFee =
    deliveryResult.available
      ? deliveryResult.deliveryFee
      : 0

  const finalPayable =
    subtotal + deliveryFee + estimatedTax

  const upiEnabled =
    storeSettings?.enabled_payment_methods
      ?.includes('upi') === true

  // =========================================
  // ADD NEW ADDRESS
  // =========================================

  const openNewAddressModal = () => {

    setEditingAddressId(null)

    setAddrForm({
      ...emptyAddressForm,
      is_default: addresses.length === 0,
    })

    setAddrError('')

    setShowAddressModal(true)
  }

  // =========================================
  // EDIT EXISTING ADDRESS
  // =========================================

  const openEditAddressModal = (addr) => {

    setEditingAddressId(addr.id)

    setAddrForm({
      label: addr.label || 'Home',
      recipient_name: addr.recipient_name || '',
      phone: addr.phone || '',
      address_line1: addr.address_line1 || '',
      address_line2: addr.address_line2 || '',
      locality: addr.locality || '',
      city: addr.city || '',
      district: addr.district || 'East Khasi Hills',
      state: addr.state || 'Meghalaya',
      postal_code: addr.postal_code || '',
      landmark: addr.landmark || '',
      is_default: Boolean(addr.is_default),
    })

    setAddrError('')

    setShowAddressModal(true)
  }

  // =========================================
  // SAVE ADDRESS
  // =========================================

  const handleSaveAddress = async (event) => {

    event.preventDefault()

    if (savingAddr || !user?.id) return

    setSavingAddr(true)

    setAddrError('')

    try {

      let saved

      if (editingAddressId) {

        saved = await addressService.updateAddress(
          user.id,
          editingAddressId,
          addrForm
        )

      } else {

        saved = await addressService.createAddress(
          user.id,
          addrForm
        )

      }

      const updatedList =
        await addressService.listAddresses(user.id)

      setAddresses(updatedList)

      setSelectedAddressId(saved.id)

      setShowAddressModal(false)

    } catch (err) {

      setAddrError(
        err instanceof Error
          ? err.message
          : 'Unable to save address.'
      )

    } finally {

      setSavingAddr(false)

    }
  }

  // =========================================
  // VALIDATE CHECKOUT
  // =========================================

  const canPlaceOrder =
    !placingOrder &&
    !loading &&
    !cartLoading &&
    storeSettings?.is_store_open === true &&
    cart.length > 0 &&
    !hasUnavailableItems &&
    Boolean(selectedAddress) &&
    deliveryResult.available &&
    upiEnabled &&
    paymentAvailable

  // =========================================
  // PLACE ORDER AND PROCEED TO PAYMENT
  // =========================================

  const handlePlaceOrder = async () => {

    if (!canPlaceOrder || placingOrderRef.current) {
      return
    }

    placingOrderRef.current = true

    setPlacingOrder(true)

    setError('')

    try {

      // Recheck Payment Availability

      const availability =
        await paymentService.getAvailability()

      if (!availability.available) {

        setPaymentAvailable(false)

        throw new Error(
          'Online payments are currently unavailable.'
        )
      }

      // Create Pending Order

      const orderId =
  await orderService.placeUpiOrderFromCart({

    addressId: selectedAddress.id,

    notes: orderNotes,

    idempotencyKey: idempotencyKeyRef.current,

    mode: availability.mode,
  })

      if (!orderId || typeof orderId !== 'string') {
        throw new Error(
          'Unable to confirm order creation.'
        )
      }

      // Proceed to Payment Confirmation Page

      navigate(
        `/order-confirmation/${encodeURIComponent(orderId)}`,
        { replace: true }
      )

      // Refresh Cart Without Blocking Navigation

      void Promise.resolve()
        .then(() => refreshCart())
        .catch(() => {})

    } catch (err) {

      // Preserve Idempotency Key During Retry

      setError(
        `${
          err instanceof Error
            ? err.message
            : 'Unable to place your order.'
        } Check My Orders before trying again.`
      )

    } finally {

      placingOrderRef.current = false

      setPlacingOrder(false)

    }
  }

  // =========================================
  // LOADING STATE
  // =========================================

  if (loading || cartLoading) {

    return (

      <div className="py-24 text-center text-primary-green">

        <Sprout
          size={45}
          className="mx-auto animate-pulse mb-4"
        />

        <p className="text-secondary-green">
          Preparing checkout...
        </p>

      </div>
    )
  }

  // =========================================
  // EMPTY CART
  // =========================================

  if (cart.length === 0) {

    return (

      <div className="max-w-xl mx-auto bg-cream border border-light-green rounded-2xl p-10 text-center space-y-4">

        <ShoppingBag
          size={44}
          className="mx-auto text-secondary-green"
        />

        <h1 className="text-2xl font-bold">
          Your Cart is Empty
        </h1>

        <p className="text-sm text-secondary-green">
          Add plants or flowers to your cart before
          proceeding to checkout.
        </p>

        <Link
          to="/shop"
          className="inline-block bg-primary-green text-cream px-6 py-3 rounded-lg font-semibold hover:bg-secondary-green transition"
        >
          Continue Shopping
        </Link>

      </div>
    )
  }

  // =========================================
  // CHECKOUT PAGE
  // =========================================

  return (

    <div className="max-w-screen-xl mx-auto text-primary-green space-y-6">

      {/* Back to Cart */}

      <Link
        to="/cart"
        className="inline-flex items-center gap-2 text-secondary-green hover:text-primary-green transition"
      >

        <ArrowLeft size={19} />

        Back to Shopping Cart

      </Link>

      {/* Page Heading */}

      <div>

        <h1 className="text-3xl font-bold">
          Checkout
        </h1>

        <p className="text-secondary-green mt-1">

          Select your delivery address and complete
          your payment using UPI.

        </p>

      </div>

      {/* Website Closed Notice */}

      {storeSettings && !storeSettings.is_store_open && (

        <div
          role="alert"
          className="bg-amber-50 border border-amber-200 text-amber-800 rounded-xl p-4 flex items-center gap-2 text-sm font-medium"
        >

          <AlertCircle size={18} />

          The store is currently closed and not
          accepting new orders.

        </div>

      )}

      {/* Error Message */}

      {error && (

        <div
          role="alert"
          className="bg-red-50 border border-red-200 text-red-700 rounded-xl p-4 flex items-center justify-between gap-3 text-sm font-medium"
        >

          <span className="flex items-center gap-2">

            <AlertCircle
              size={18}
              className="shrink-0"
            />

            {error}

          </span>

          <button
            type="button"
            onClick={() => setError('')}
            aria-label="Dismiss error"
            className="cursor-pointer"
          >

            <X size={16} />

          </button>

        </div>

      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

        {/* Left Column */}

        <div className="lg:col-span-2 space-y-6">

          {/* =========================================
              DELIVERY ADDRESS
          ========================================= */}

          <section className="bg-cream border border-light-green rounded-2xl p-6 space-y-4">

            <div className="flex flex-wrap items-center justify-between gap-3">

              <h2 className="text-xl font-bold flex items-center gap-2">

                <MapPin size={22} />

                1. Delivery Address

              </h2>

              <button
                type="button"
                onClick={openNewAddressModal}
                className="inline-flex items-center gap-1.5 text-sm font-semibold px-3.5 py-2 rounded-lg bg-light-green text-primary-green hover:opacity-90 cursor-pointer"
              >

                <Plus size={16} />

                Add New Address

              </button>

            </div>

            {addresses.length === 0 ? (

              <div className="rounded-xl bg-beige border border-light-green p-6 text-center space-y-3">

                <p className="text-sm text-secondary-green">

                  No saved delivery addresses found.
                  Add an address to continue.

                </p>

                <button
                  type="button"
                  onClick={openNewAddressModal}
                  className="bg-primary-green text-cream px-5 py-2.5 rounded-lg text-sm font-semibold cursor-pointer"
                >

                  Add Delivery Address

                </button>

              </div>

            ) : (

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">

                {addresses.map((addr) => {

                  const isSelected =
                    addr.id === selectedAddressId

                  return (

                    <div
                      key={addr.id}
                      onClick={() =>
                        setSelectedAddressId(addr.id)
                      }
                      className={`rounded-xl border p-4 cursor-pointer transition space-y-2 ${
                        isSelected
                          ? 'border-primary-green bg-beige ring-1 ring-primary-green'
                          : 'border-light-green bg-cream hover:bg-beige/60'
                      }`}
                    >

                      <div className="flex items-center justify-between gap-2">

                        <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-light-green text-primary-green">

                          {addr.label || 'Home'}

                        </span>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            openEditAddressModal(addr)
                          }}
                          className="inline-flex items-center gap-1 text-xs text-primary-green hover:underline cursor-pointer"
                        >

                          <Pencil size={12} />

                          Edit

                        </button>

                      </div>

                      <p className="font-bold">
                        {addr.recipient_name}
                      </p>

                      <p className="text-xs text-secondary-green">
                        {addr.phone}
                      </p>

                      <p className="text-xs leading-relaxed">

                        {addr.address_line1}

                        {addr.address_line2
                          ? `, ${addr.address_line2}`
                          : ''}

                        {addr.locality
                          ? `, ${addr.locality}`
                          : ''}

                        , {addr.city}

                        {addr.district
                          ? `, ${addr.district}`
                          : ''}

                        , {addr.state} – {addr.postal_code}

                      </p>

                    </div>
                  )
                })}

              </div>

            )}

            {/* Delivery Coverage Feedback */}

            {selectedAddress && (

              <div
                className={`rounded-xl border p-4 flex items-start gap-2.5 text-sm ${
                  deliveryResult.available
                    ? 'bg-green-50 border-green-200 text-green-800'
                    : 'bg-amber-50 border-amber-200 text-amber-800'
                }`}
              >

                {deliveryResult.available ? (

                  <CheckCircle2
                    size={18}
                    className="shrink-0 mt-0.5"
                  />

                ) : (

                  <AlertCircle
                    size={18}
                    className="shrink-0 mt-0.5"
                  />

                )}

                <span>
                  {deliveryResult.message}
                </span>

              </div>

            )}

          </section>

          {/* =========================================
              UPI PAYMENT METHOD
          ========================================= */}

          <section className="bg-cream border border-light-green rounded-2xl p-6 space-y-4">

            <div>

              <h2 className="text-xl font-bold flex items-center gap-2">

                <CreditCard size={22} />

                2. Payment Method

              </h2>

              <p className="text-sm text-secondary-green mt-1">

                Complete your order using UPI.

              </p>

            </div>

            <div className="rounded-xl border border-primary-green bg-beige p-4 flex items-start gap-3">

              <div className="bg-light-green rounded-lg p-3">

                <CreditCard size={24} />

              </div>

              <div className="flex-1">

                <h3 className="font-semibold">

                  UPI Payment

                </h3>

                <p className="text-sm text-secondary-green mt-1">

                  Pay using supported UPI apps through
                  Razorpay.

                </p>

              </div>

              <CheckCircle2
                size={20}
                className="text-primary-green shrink-0"
              />

            </div>

            {/* Payment Availability Notice */}

            {(!paymentAvailable || !upiEnabled) && (

              <div
                role="alert"
                className="rounded-lg bg-amber-50 border border-amber-200 text-amber-800 p-3 flex items-start gap-2 text-sm"
              >

                <AlertCircle
                  size={18}
                  className="shrink-0"
                />

                Online payments are currently unavailable.
                Please try again later.

              </div>

            )}

            {/* Order Notes */}

            <div className="pt-2">

              <label
                htmlFor="checkout-notes"
                className="block text-sm font-semibold mb-1.5"
              >

                Order / Delivery Notes (Optional)

              </label>

              <textarea
                id="checkout-notes"
                rows={2}
                maxLength={300}
                placeholder="Any delivery timing or plant care notes..."
                value={orderNotes}
                onChange={(e) =>
                  setOrderNotes(e.target.value)
                }
                className={inputStyle}
              />

            </div>

          </section>

        </div>

        {/* =========================================
            ORDER SUMMARY
        ========================================= */}

        <div>

          <div className="bg-cream border border-light-green rounded-2xl p-6 lg:sticky lg:top-28 space-y-5">

            <h2 className="text-xl font-bold flex items-center gap-2">

              <ShoppingBag size={20} />

              Order Summary ({cartCount})

            </h2>

            {/* Cart Items */}

            <div className="divide-y divide-light-green max-h-72 overflow-y-auto pr-1">

              {cart.map((item) => {

                const image =
                  item.product?.images?.find(
                    (img) => img.is_primary
                  ) ||
                  item.product?.images?.[0]

                return (

                  <div
                    key={item.productId}
                    className="py-3 flex gap-3"
                  >

                    <div className="w-14 h-14 rounded-lg bg-light-green overflow-hidden shrink-0 flex items-center justify-center">

                      {image?.image_url ? (

                        <img
                          src={image.image_url}
                          alt={item.product?.name}
                          className="w-full h-full object-cover"
                        />

                      ) : (

                        <Sprout
                          size={22}
                          className="text-secondary-green"
                        />

                      )}

                    </div>

                    <div className="flex-1 min-w-0">

                      <p className="font-semibold text-sm truncate">

                        {item.product?.name ||
                          'Unavailable Product'}

                      </p>

                      <p className="text-xs text-secondary-green">

                        Qty: {item.quantity} ×{' '}
                        {formatPrice(item.sellingPrice)}

                        {item.sellingPrice <
                          item.originalPrice && (

                          <span className="ml-1.5 line-through">

                            {formatPrice(
                              item.originalPrice
                            )}

                          </span>

                        )}

                      </p>

                      {(!item.available ||
                        item.quantityExceedsStock) && (

                        <p className="text-xs text-red-600 mt-0.5">

                          Unavailable or exceeds stock

                        </p>

                      )}

                    </div>

                    <p className="font-semibold text-sm whitespace-nowrap">

                      {formatPrice(item.lineTotal)}

                    </p>

                  </div>
                )
              })}

            </div>

            {/* Price Calculations */}

            <div className="border-t border-light-green pt-4 space-y-2.5 text-sm">

              <div className="flex justify-between">

                <span className="text-secondary-green">

                  Original Price

                </span>

                <span>
                  {formatPrice(originalTotal)}
                </span>

              </div>

              {totalSavings > 0 && (

                <div className="flex justify-between text-green-700 font-medium">

                  <span>
                    Product Discount
                  </span>

                  <span>
                    - {formatPrice(totalSavings)}
                  </span>

                </div>

              )}

              <div className="flex justify-between">

                <span className="text-secondary-green">

                  Subtotal

                </span>

                <span className="font-medium">

                  {formatPrice(subtotal)}

                </span>

              </div>

              <div className="flex justify-between">

                <span className="text-secondary-green">

                  Delivery Charges

                </span>

                <span className="font-medium">

                  {deliveryFee === 0
                    ? 'Free'
                    : formatPrice(deliveryFee)}

                </span>

              </div>

              {estimatedTax > 0 && (

                <div className="flex justify-between">

                  <span className="text-secondary-green">

                    Tax ({taxRate}%)

                  </span>

                  <span>
                    {formatPrice(estimatedTax)}
                  </span>

                </div>

              )}

            </div>

            {/* Final Payable Amount */}

            <div className="border-t border-light-green pt-4 flex items-center justify-between">

              <span className="text-lg font-bold">

                Final Payable

              </span>

              <span className="text-2xl font-bold">

                {formatPrice(finalPayable)}

              </span>

            </div>

            {/* Unavailable Product Notice */}

            {hasUnavailableItems && (

              <div className="bg-red-50 border border-red-200 text-red-700 rounded-lg p-3 text-xs">

                Some cart items are unavailable or
                exceed stock. Please return to your{' '}

                <Link
                  to="/cart"
                  className="underline font-semibold"
                >

                  Shopping Cart

                </Link>

                {' '}to update them.

              </div>

            )}

            {/* Proceed to Payment Button */}

            <button
              type="button"
              disabled={!canPlaceOrder}
              onClick={handlePlaceOrder}
              className="w-full flex items-center justify-center gap-2 bg-primary-green text-cream py-3.5 rounded-lg font-semibold hover:bg-secondary-green transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >

              <CreditCard size={19} />

              {placingOrder
                ? 'Preparing Order...'
                : !paymentAvailable || !upiEnabled
                  ? 'Payment Unavailable'
                  : 'Proceed to Payment'}

            </button>

            <p className="text-xs text-secondary-green text-center">

              All totals and stock quantities are verified
              on the server before your order is created.

            </p>

          </div>

        </div>

      </div>

      {/* =========================================
          ADD / EDIT ADDRESS MODAL
      ========================================= */}

      {showAddressModal && (

        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">

          <div
            role="dialog"
            aria-modal="true"
            className="bg-cream w-full max-w-xl rounded-2xl shadow-xl p-6 max-h-[90vh] overflow-y-auto"
          >

            <div className="flex items-center justify-between mb-5">

              <h2 className="text-xl font-bold">

                {editingAddressId
                  ? 'Edit Address'
                  : 'Add Delivery Address'}

              </h2>

              <button
                type="button"
                disabled={savingAddr}
                onClick={() => setShowAddressModal(false)}
                className="cursor-pointer"
                aria-label="Close address dialog"
              >

                <X size={22} />

              </button>

            </div>

            <form
              onSubmit={handleSaveAddress}
              className="space-y-3.5"
            >

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">

                <input
                  type="text"
                  required
                  placeholder="Full Name *"
                  value={addrForm.recipient_name}
                  onChange={(e) =>
                    setAddrForm((p) => ({
                      ...p,
                      recipient_name: e.target.value,
                    }))
                  }
                  className={inputStyle}
                />

                <input
                  type="tel"
                  required
                  placeholder="Phone Number *"
                  value={addrForm.phone}
                  onChange={(e) =>
                    setAddrForm((p) => ({
                      ...p,
                      phone: e.target.value,
                    }))
                  }
                  className={inputStyle}
                />

              </div>

              <input
                type="text"
                required
                placeholder="Address Line 1 *"
                value={addrForm.address_line1}
                onChange={(e) =>
                  setAddrForm((p) => ({
                    ...p,
                    address_line1: e.target.value,
                  }))
                }
                className={inputStyle}
              />

              <input
                type="text"
                placeholder="Address Line 2 (Optional)"
                value={addrForm.address_line2}
                onChange={(e) =>
                  setAddrForm((p) => ({
                    ...p,
                    address_line2: e.target.value,
                  }))
                }
                className={inputStyle}
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">

                <input
                  type="text"
                  required
                  placeholder="Locality / Village *"
                  value={addrForm.locality}
                  onChange={(e) =>
                    setAddrForm((p) => ({
                      ...p,
                      locality: e.target.value,
                    }))
                  }
                  className={inputStyle}
                />

                <input
                  type="text"
                  required
                  placeholder="City / Town *"
                  value={addrForm.city}
                  onChange={(e) =>
                    setAddrForm((p) => ({
                      ...p,
                      city: e.target.value,
                    }))
                  }
                  className={inputStyle}
                />

              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">

                <select
                  required
                  value={addrForm.district}
                  onChange={(e) =>
                    setAddrForm((p) => ({
                      ...p,
                      district: e.target.value,
                    }))
                  }
                  className={inputStyle}
                >

                  <option value="">
                    District *
                  </option>

                  {MEGHALAYA_DISTRICTS.map((dist) => (

                    <option
                      key={dist}
                      value={dist}
                    >

                      {dist}

                    </option>

                  ))}

                </select>

                <input
                  type="text"
                  required
                  placeholder="State *"
                  value={addrForm.state}
                  onChange={(e) =>
                    setAddrForm((p) => ({
                      ...p,
                      state: e.target.value,
                    }))
                  }
                  className={inputStyle}
                />

                <input
                  type="text"
                  required
                  inputMode="numeric"
                  maxLength={6}
                  placeholder="PIN Code *"
                  value={addrForm.postal_code}
                  onChange={(e) =>
                    setAddrForm((p) => ({
                      ...p,
                      postal_code: e.target.value
                        .replace(/\D/g, '')
                        .slice(0, 6),
                    }))
                  }
                  className={inputStyle}
                />

              </div>

              <input
                type="text"
                placeholder="Landmark (Optional)"
                value={addrForm.landmark}
                onChange={(e) =>
                  setAddrForm((p) => ({
                    ...p,
                    landmark: e.target.value,
                  }))
                }
                className={inputStyle}
              />

              {addrError && (

                <p
                  role="alert"
                  className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg p-3"
                >

                  {addrError}

                </p>

              )}

              <div className="flex justify-end gap-3 pt-2">

                <button
                  type="button"
                  disabled={savingAddr}
                  onClick={() =>
                    setShowAddressModal(false)
                  }
                  className="border border-light-green rounded-lg px-4 py-2.5 cursor-pointer"
                >

                  Cancel

                </button>

                <button
                  type="submit"
                  disabled={savingAddr}
                  className="bg-primary-green text-cream px-4 py-2.5 rounded-lg font-semibold cursor-pointer disabled:opacity-50"
                >

                  {savingAddr
                    ? 'Saving...'
                    : 'Save & Select'}

                </button>

              </div>

            </form>

          </div>

        </div>

      )}

    </div>
  )
}

export default Checkout