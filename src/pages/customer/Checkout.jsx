import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'

import {
  ArrowLeft,
  MapPin,
  Plus,
  ShoppingBag,
  Smartphone,
  Lock,
  Truck,
  Sprout,
  AlertCircle,
  Home,
  Briefcase,
  CheckCircle,
} from 'lucide-react'

import { useAuth } from '../../hooks/useAuth.js'
import { useCart } from '../../context/CartContext.js'
import { productService } from '../../services/productService.js'
import { categoryService } from '../../services/categoryService.js'

import {
  loadCustomerAddresses,
} from '../../data/customerAddresses.js'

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
// GET PRODUCT SELLING PRICE
// =========================================

function getSellingPrice(product) {
  const originalPrice = Number(product.price)

  const discountPrice =
    Number(product.discounted_price)

  if (
    product.discounted_price != null &&
    String(product.discounted_price).trim() !== '' &&
    Number.isFinite(discountPrice) &&
    discountPrice >= 0 &&
    discountPrice < originalPrice
  ) {
    return discountPrice
  }

  return originalPrice
}

// =========================================
// CHECKOUT PAGE
// =========================================

function CheckoutPage({ accountId }) {

  const navigate = useNavigate()

  const {
    cart,
    cartCount,
    cartReady,
  } = useCart()

  // Load Customer Addresses

  const [addresses, setAddresses] = useState(
    () => loadCustomerAddresses(accountId)
  )

  // Select Default Address

  const [selectedAddressId, setSelectedAddressId] =
    useState(
      () =>
        addresses.find(
          (address) => address.isDefault
        )?.id ||
        addresses[0]?.id ||
        ''
    )

  // Load Registered Delivery Areas

  const [deliveryAreas, setDeliveryAreas] =
    useState(() => {

      const areas = loadDeliveryAreas()

      return Array.isArray(areas)
        ? areas
        : []

    })

  const [products, setProducts] = useState([])

  const [categories, setCategories] = useState([])

  const [loading, setLoading] = useState(true)

  const [error, setError] = useState('')

  const [checkoutNotice, setCheckoutNotice] =
    useState('')

  // =========================================
  // LOAD PRODUCTS AND CATEGORIES
  // =========================================

  useEffect(() => {

    let cancelled = false

    async function loadCheckout() {

      try {

        setLoading(true)

        setError('')

        const [productData, categoryData] =
          await Promise.all([

            productService.listProducts(),

            categoryService.listCategories(),

          ])

        if (cancelled) return

        setProducts(
          productData.filter(
            (product) =>
              product.is_active === true
          )
        )

        setCategories(
          categoryData.filter(
            (category) =>
              category.is_active === true
          )
        )

      } catch (err) {

        if (!cancelled) {
          setError(
            err.message || 'Unable to load checkout.'
          )
        }

      } finally {

        if (!cancelled) {
          setLoading(false)
        }

      }
    }

    loadCheckout()

    return () => {
      cancelled = true
    }

  }, [])

  // =========================================
  // SELECTED ADDRESS
  // =========================================

  const selectedAddress = addresses.find(
    (address) => address.id === selectedAddressId
  )

  // =========================================
  // MATCH CART ITEMS WITH PRODUCTS
  // =========================================

  const orderItems = cart.map((item) => {

    const product = products.find(
      (product) =>
        String(product.id) ===
        String(item.productId)
    )

    const stock = Math.max(
      0,
      Math.floor(
        Number(product?.stock_quantity) || 0
      )
    )

    const categoryAvailable =
      !product?.category_id ||

      categories.some(
        (category) =>
          String(category.id) ===
          String(product.category_id)
      )

    const priceValid =
      product?.price != null &&
      String(product.price).trim() !== '' &&
      Number.isFinite(Number(product.price)) &&
      Number(product.price) >= 0

    const available =
      Boolean(product) &&
      categoryAvailable &&
      priceValid &&
      Number.isSafeInteger(item.quantity) &&
      item.quantity > 0 &&
      item.quantity <= stock

    return {
      ...item,
      product,
      stock,
      available,
    }

  })

  const validItems = orderItems.filter(
    (item) => item.available
  )

  const hasUnavailableItems = orderItems.some(
    (item) => !item.available
  )

  // =========================================
  // CALCULATE ORDER TOTAL
  // =========================================

  const originalTotal = validItems.reduce(
    (total, item) =>
      total +
      Number(item.product.price) * item.quantity,
    0
  )

  const subtotal = validItems.reduce(
    (total, item) =>
      total +
      getSellingPrice(item.product) * item.quantity,
    0
  )

  const totalDiscount =
    originalTotal - subtotal

  // =========================================
  // NEW PIN-CODE DELIVERY VALIDATION
  // =========================================

  const deliveryAvailability =
    checkDeliveryAvailability(
      selectedAddress,
      deliveryAreas
    )

  // Automatically Retrieve Delivery Charge

  const deliveryCharge =
    deliveryAvailability.available
      ? deliveryAvailability.deliveryCharge
      : null

  // Calculate Total Payable Amount

  const totalPayable =
    deliveryCharge !== null &&
    !hasUnavailableItems &&
    validItems.length > 0 &&
    Number.isFinite(subtotal + deliveryCharge)

      ? subtotal + deliveryCharge

      : null

  // Check Whether Customer Can Continue

  const canProceed = Boolean(

    cartReady &&

    !loading &&

    !error &&

    selectedAddress &&

    deliveryAvailability.available &&

    !hasUnavailableItems &&

    validItems.length > 0 &&

    totalPayable !== null

  )

  // =========================================
  // PROCEED TO PAYMENT
  // =========================================

  function handleProceedToPayment() {

    if (!canProceed) return

    setCheckoutNotice('')

    // Reload Latest Customer Addresses

    const latestAddresses =
      loadCustomerAddresses(accountId)

    // Reload Latest Delivery Configuration

    const latestAreas =
      loadDeliveryAreas()

    const latestAddress = latestAddresses.find(
      (address) =>
        address.id === selectedAddressId
    )

    const latestAvailability =
      checkDeliveryAvailability(
        latestAddress,
        latestAreas
      )

    setAddresses(latestAddresses)

    setDeliveryAreas(latestAreas)

    // Prevent Payment if Delivery Is Unavailable

    if (!latestAvailability.available) {

      setCheckoutNotice(
        latestAvailability.message
      )

      return
    }

    // Check Whether Address or Delivery Charge Changed

    if (

      JSON.stringify(latestAddress) !==
        JSON.stringify(selectedAddress) ||

      latestAvailability.deliveryCharge !==
        deliveryCharge ||

      latestAvailability.area?.id !==
        deliveryAvailability.area?.id

    ) {

      setCheckoutNotice(
        'Your delivery address or charge has changed. Please review your updated checkout and continue again.'
      )

      return
    }

    // Navigate to UPI Payment Page

    navigate('/checkout/payment', {

      state: {

        paymentPreview: {

          accountId,

          addressId: latestAddress.id,

          deliveryAreaId:
            latestAvailability.area.id,

          subtotal,

          deliveryCharge,

          totalPayable,

          cartCount,

          cartSignature:
            JSON.stringify(cart),

          items: validItems.map((item) => ({

            id: String(item.product.id),

            name: item.product.name,

            price: getSellingPrice(item.product),

            quantity: item.quantity,

          })),

          addressLabel: [

            latestAddress.locality,

            latestAddress.townVillage,

            latestAddress.district,

            latestAddress.state,

            latestAddress.pincode,

          ]
            .filter(Boolean)
            .join(', '),

        },

      },

    })

  }

  // =========================================
  // CART ACCOUNT UNAVAILABLE
  // =========================================

  if (!cartReady) {
    return (

      <div className="bg-cream border border-light-green rounded-xl p-8 text-center text-primary-green">

        Unable to identify your customer cart.
        Please sign in again.

      </div>

    )
  }

  // =========================================
  // EMPTY CART
  // =========================================

  if (cart.length === 0) {

    return (

      <div className="bg-cream rounded-2xl border border-light-green py-20 text-center text-primary-green">

        <ShoppingBag
          size={50}
          className="mx-auto mb-4 text-secondary-green"
        />

        <h1 className="text-2xl font-bold">
          Your Cart is Empty
        </h1>

        <p className="text-secondary-green mt-2">
          Add products to your cart before checkout.
        </p>

        <Link
          to="/shop"
          className="inline-block bg-primary-green text-white px-6 py-3 rounded-lg mt-6"
        >
          Continue Shopping
        </Link>

      </div>

    )
  }

  // =========================================
  // LOADING STATE
  // =========================================

  if (loading) {

    return (

      <div className="text-center py-24 text-primary-green">

        <Sprout
          size={48}
          className="mx-auto animate-pulse mb-4"
        />

        <p className="text-secondary-green">
          Preparing your checkout...
        </p>

      </div>

    )
  }

  // =========================================
  // ERROR STATE
  // =========================================

  if (error) {

    return (

      <div className="bg-cream border border-light-green rounded-xl p-8 text-center">

        <AlertCircle
          size={40}
          className="text-red-500 mx-auto mb-4"
        />

        <p>{error}</p>

        <Link
          to="/cart"
          className="inline-block mt-5 bg-primary-green text-white rounded-lg px-5 py-3"
        >
          Back to Cart
        </Link>

      </div>

    )
  }

  return (

    <div className="max-w-screen-xl mx-auto text-primary-green">

      {/* Back to Cart */}

      <Link
        to="/cart"
        className="inline-flex items-center gap-2 text-secondary-green hover:text-primary-green mb-6 transition"
      >

        <ArrowLeft size={20} />

        Back to Cart

      </Link>

      {/* Checkout Heading */}

      <div className="mb-8">

        <h1 className="text-3xl font-bold">
          Checkout
        </h1>

        <p className="text-secondary-green mt-2">
          Review your address and order details.
        </p>

      </div>

      {/* =========================================
          CHECKOUT PROGRESS
          ========================================= */}

      <div className="flex flex-wrap items-center justify-center gap-4 mb-8 text-sm">

        <div className="flex items-center gap-2">

          <CheckCircle
            size={20}
            className="text-green-700"
          />

          Cart

        </div>

        <span className="text-secondary-green">
          —
        </span>

        <div className="flex items-center gap-2 font-semibold">

          <span className="w-7 h-7 rounded-full bg-primary-green text-white flex items-center justify-center">
            2
          </span>

          Checkout

        </div>

        <span className="text-secondary-green">
          —
        </span>

        <div className="flex items-center gap-2 text-secondary-green">

          <span className="w-7 h-7 rounded-full border border-light-green flex items-center justify-center">
            3
          </span>

          Payment

        </div>

      </div>

      {/* =========================================
          MAIN CHECKOUT LAYOUT
          ========================================= */}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

        {/* LEFT COLUMN */}

        <div className="lg:col-span-2 space-y-6">

          {/* =========================================
              DELIVERY ADDRESS
              ========================================= */}

          <section className="bg-cream border border-light-green rounded-2xl p-6">

            <div className="flex flex-wrap items-center justify-between gap-3 mb-6">

              <div className="flex items-center gap-2">

                <MapPin size={24} />

                <h2 className="text-xl font-bold">
                  Delivery Address
                </h2>

              </div>

              <Link
                to="/addresses?from=checkout"
                className="flex items-center gap-2 text-sm font-semibold text-primary-green hover:underline"
              >

                <Plus size={18} />

                Manage Addresses

              </Link>

            </div>

            {/* No Saved Address */}

            {addresses.length === 0 ? (

              <div className="bg-beige rounded-xl py-10 px-5 text-center">

                <MapPin
                  size={35}
                  className="mx-auto text-secondary-green mb-3"
                />

                <h3 className="font-semibold">
                  No Delivery Address
                </h3>

                <p className="text-sm text-secondary-green mt-2">
                  Please add a delivery address before
                  placing your order.
                </p>

                <Link
                  to="/addresses?from=checkout"
                  className="inline-block bg-primary-green text-white px-5 py-3 rounded-lg mt-5"
                >
                  Add Address
                </Link>

              </div>

            ) : (

              <div className="space-y-4">

                {addresses.map((address) => {

                  // Check Availability for Each Address

                  const availability =
                    checkDeliveryAvailability(
                      address,
                      deliveryAreas
                    )

                  return (

                    <label
                      key={address.id}
                      className={`block border rounded-xl p-5 transition cursor-pointer ${
                        address.id === selectedAddressId
                          ? 'border-primary-green bg-light-green/20'
                          : 'border-light-green hover:bg-beige'
                      }`}
                    >

                      <div className="flex items-start gap-3">

                        <input
                          type="radio"
                          name="deliveryAddress"
                          value={address.id}
                          checked={
                            address.id === selectedAddressId
                          }
                          onChange={() => {

                            setSelectedAddressId(address.id)

                            setCheckoutNotice('')

                          }}
                          className="w-5 h-5 mt-1 accent-primary-green"
                        />

                        <div className="flex-1">

                          <div className="flex flex-wrap items-center gap-2 mb-3">

                            {address.type === 'Home' ? (

                              <Home size={18} />

                            ) : address.type === 'Work' ? (

                              <Briefcase size={18} />

                            ) : (

                              <MapPin size={18} />

                            )}

                            <h3 className="font-semibold">
                              {address.type}
                            </h3>

                            {address.isDefault && (

                              <span className="bg-light-green rounded-full text-xs font-medium px-3 py-1">
                                Default
                              </span>

                            )}

                          </div>

                          <p className="font-bold mb-1">
                            {address.fullName}
                          </p>

                          <div className="text-sm text-secondary-green leading-relaxed">

                            <p className="whitespace-pre-wrap">
                              {address.address}
                            </p>

                            <p>

                              {[
                                ...new Set([

                                  address.locality,

                                  address.townVillage,

                                  address.district,

                                ].filter(Boolean)),
                              ].join(', ')}

                            </p>

                            <p>

                              {address.state} - {address.pincode},
                              India

                            </p>

                            <p className="mt-2 text-primary-green">

                              Phone: +91 {address.phone}

                            </p>

                            {address.landmark && (

                              <p className="mt-2">

                                Landmark: {address.landmark}

                              </p>

                            )}

                            {address.deliveryInstructions && (

                              <p className="mt-2">

                                Instructions: {address.deliveryInstructions}

                              </p>

                            )}

                          </div>

                          {/* DELIVERY AVAILABILITY */}

                          <div
                            className={`mt-4 rounded-lg p-3 text-sm ${
                              availability.available
                                ? 'bg-green-100 text-green-800'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >

                            {availability.available

                              ? `Delivery available · ${formatPrice(
                                  availability.deliveryCharge
                                )}`

                              : availability.message}

                          </div>

                        </div>

                      </div>

                    </label>

                  )
                })}

              </div>

            )}

          </section>

          {/* =========================================
              ORDER ITEMS
              ========================================= */}

          <section className="bg-cream border border-light-green rounded-2xl p-6">

            <div className="flex justify-between items-center mb-6">

              <h2 className="text-xl font-bold">
                Order Items ({cartCount})
              </h2>

              <Link
                to="/cart"
                className="text-sm font-semibold hover:underline"
              >

                Edit Cart

              </Link>

            </div>

            <div className="divide-y divide-light-green">

              {orderItems.map((item) => {

                const product = item.product

                if (!item.available) {

                  return (

                    <div
                      key={item.productId}
                      className="py-4 text-sm text-red-600"
                    >

                      {product?.name || 'Unavailable product'}:
                      please review this item's availability
                      or quantity in your cart.

                    </div>

                  )
                }

                const image =
                  product.images?.find(
                    (img) => img.is_primary
                  ) ||
                  product.images?.[0]

                const sellingPrice =
                  getSellingPrice(product)

                return (

                  <div
                    key={item.productId}
                    className="flex items-center gap-4 py-5"
                  >

                    {/* Product Image */}

                    <Link
                      to={`/shop/${encodeURIComponent(product.id)}`}
                      className="relative w-20 h-20 sm:w-24 sm:h-24 shrink-0 rounded-lg overflow-hidden bg-light-green"
                    >

                      <div className="absolute inset-0 flex items-center justify-center">

                        <Sprout
                          size={30}
                          className="text-secondary-green"
                        />

                      </div>

                      {image?.image_url && (

                        <img
                          src={image.image_url}
                          alt={image.alt_text || product.name}
                          onError={(event) => {

                            event.currentTarget.style.display =
                              'none'

                          }}
                          className="absolute inset-0 w-full h-full object-cover"
                        />

                      )}

                    </Link>

                    {/* Product Details */}

                    <div className="flex-1">

                      <Link
                        to={`/shop/${encodeURIComponent(product.id)}`}
                        className="hover:underline"
                      >

                        <h3 className="font-semibold">
                          {product.name}
                        </h3>

                      </Link>

                      <p className="text-sm text-secondary-green mt-1">

                        Quantity: {item.quantity}

                      </p>

                      <p className="text-sm mt-1">

                        {formatPrice(sellingPrice)} each

                      </p>

                    </div>

                    {/* Item Total */}

                    <span className="font-bold">

                      {formatPrice(
                        sellingPrice * item.quantity
                      )}

                    </span>

                  </div>

                )
              })}

            </div>

          </section>

          {/* =========================================
              PAYMENT METHOD
              ========================================= */}

          <section className="bg-cream border border-light-green rounded-2xl p-6">

            <h2 className="text-xl font-bold mb-5">
              Payment Method
            </h2>

            {/* UPI Payment */}

            <div className="border border-primary-green bg-light-green/20 rounded-xl p-5">

              <div className="flex items-center gap-4">

                <input
                  type="radio"
                  name="paymentMethod"
                  checked
                  readOnly
                  aria-label="UPI Payment"
                  className="w-5 h-5 accent-primary-green"
                />

                <div className="bg-light-green rounded-lg p-3">

                  <Smartphone size={28} />

                </div>

                <div>

                  <h3 className="font-bold">
                    UPI Payment
                  </h3>

                  <p className="text-sm text-secondary-green mt-1">
                    Pay using your preferred UPI application.
                  </p>

                </div>

              </div>

            </div>

          </section>

        </div>

        {/* =========================================
            RIGHT COLUMN - ORDER SUMMARY
            ========================================= */}

        <div>

          <section className="bg-cream border border-light-green rounded-2xl p-6 lg:sticky lg:top-28">

            <h2 className="text-xl font-bold mb-6">
              Order Summary
            </h2>

            <div className="space-y-4">

              {/* Original Price */}

              <div className="flex justify-between gap-3">

                <span className="text-secondary-green">
                  Original Price
                </span>

                <span>
                  {formatPrice(originalTotal)}
                </span>

              </div>

              {/* Discount */}

              <div className="flex justify-between gap-3 text-green-700">

                <span>Discount</span>

                <span>

                  - {formatPrice(totalDiscount)}

                </span>

              </div>

              {/* Subtotal */}

              <div className="flex justify-between gap-3">

                <span className="text-secondary-green">
                  Subtotal
                </span>

                <span className="font-medium">

                  {formatPrice(subtotal)}

                </span>

              </div>

              {/* Automatic Delivery Charge */}

              <div className="flex justify-between gap-3">

                <span className="text-secondary-green">
                  Delivery Charge
                </span>

                <span className="text-right">

                  {deliveryCharge === null

                    ? selectedAddress
                      ? 'Unavailable'
                      : 'Select address'

                    : formatPrice(deliveryCharge)}

                </span>

              </div>

            </div>

            {/* Total Payable */}

            <div className="mt-5 pt-5 border-t border-light-green">

              <div className="flex justify-between items-center gap-3">

                <h3 className="text-lg font-bold">
                  Total Payable
                </h3>

                <span className="text-2xl font-bold">

                  {totalPayable === null

                    ? '—'

                    : formatPrice(totalPayable)}

                </span>

              </div>

            </div>

            {/* Savings */}

            {totalDiscount > 0 && (

              <div className="bg-green-100 text-green-700 rounded-lg p-3 text-sm mt-5">

                You save {formatPrice(totalDiscount)}
                {' '}on this order.

              </div>

            )}

            {/* Delivery Information */}

            {selectedAddress && (

              <div className="bg-beige rounded-lg p-4 mt-5">

                <div className="flex items-start gap-3">

                  <Truck
                    size={23}
                    className="text-secondary-green shrink-0"
                  />

                  <div>

                    <p className="font-medium text-sm">
                      Delivery Information
                    </p>

                    <p className="text-xs text-secondary-green mt-1">

                      {deliveryAvailability.available

                        ? 'Delivery charge is based on the registered PIN code and district.'

                        : deliveryAvailability.message}

                    </p>

                  </div>

                </div>

              </div>

            )}

            {/* Unavailable Products Warning */}

            {hasUnavailableItems && (

              <div className="bg-red-100 text-red-700 rounded-lg p-3 text-sm mt-5">

                Some products or quantities are unavailable.
                These items are excluded from the subtotal.

              </div>

            )}

            {/* Missing Address Warning */}

            {!selectedAddress && (

              <div className="bg-beige rounded-lg p-3 text-sm mt-5">

                Please select or add a delivery address.

              </div>

            )}

            {/* Checkout Update Message */}

            {checkoutNotice && (

              <div
                role="alert"
                className="bg-amber-100 text-amber-800 rounded-lg p-3 text-sm mt-5"
              >

                {checkoutNotice}

              </div>

            )}

            {/* =========================================
                PROCEED TO PAYMENT BUTTON
                ========================================= */}

            <button
              type="button"
              disabled={!canProceed}
              onClick={handleProceedToPayment}
              className="w-full flex items-center justify-center gap-2 bg-primary-green text-white rounded-lg py-3.5 mt-6 font-semibold hover:bg-secondary-green transition disabled:opacity-50 disabled:cursor-not-allowed"
            >

              <Lock size={18} />

              {canProceed

                ? 'Preview UPI Payment'

                : selectedAddress &&
                  !deliveryAvailability.available

                  ? 'Delivery Unavailable'

                  : 'Complete Checkout Details'}

            </button>

            <p className="text-xs text-secondary-green text-center mt-3">

              Payment processing is not connected yet.

            </p>

          </section>

        </div>

      </div>

    </div>

  )
}

// =========================================
// CUSTOMER ACCOUNT
// =========================================

function Checkout() {

  const { user, session, profile } = useAuth()

  const accountId =
    user?.id ||
    session?.user?.id ||
    profile?.user_id ||
    profile?.id

  if (!accountId) {

    return (

      <div className="text-center py-16 text-primary-green">

        Unable to identify your account.
        Please sign in again.

      </div>

    )
  }

  return (

    <CheckoutPage
      key={accountId}
      accountId={accountId}
    />

  )
}

export default Checkout