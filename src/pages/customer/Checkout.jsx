import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  ArrowLeft,
  MapPin,
  Plus,
  Pencil,
  ShoppingBag,
  Truck,
  Sprout,
  AlertCircle,
  CheckCircle2,
  CreditCard,
  Banknote,
  Building2,
  Store,
  X,
} from 'lucide-react'
import { useAuth } from '../../hooks/useAuth.js'
import { useCart } from '../../context/CartContext.js'
import {
  addressService,
  MEGHALAYA_DISTRICTS,
} from '../../services/addressService.js'
import {
  PAYMENT_METHODS,
  storeSettingsService,
} from '../../services/storeSettingsService.js'
import { deliveryAreaService } from '../../services/deliveryAreaService.js'
import { orderService } from '../../services/orderService.js'

const inputStyle =
  'w-full bg-cream text-primary-green border border-light-green rounded-lg px-4 py-3 outline-none focus:border-primary-green'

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

const methodIcons = {
  cod: Banknote,
  upi: CreditCard,
  bank_transfer: Building2,
  pay_at_store: Store,
}

function formatPrice(value) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(Number(value || 0))
}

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

  const [addresses, setAddresses] = useState([])
  const [selectedAddressId, setSelectedAddressId] = useState('')
  const [storeSettings, setStoreSettings] = useState(null)
  const [deliveryAreas, setDeliveryAreas] = useState([])
  const [paymentMethod, setPaymentMethod] = useState('cod')
  const [orderNotes, setOrderNotes] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [placingOrder, setPlacingOrder] = useState(false)

  // Stable idempotency key per checkout attempt prevents duplicate orders on retry/double-click
  const idempotencyKeyRef = useRef(crypto.randomUUID())

  // Inline address modal state
  const [showAddressModal, setShowAddressModal] = useState(false)
  const [editingAddressId, setEditingAddressId] = useState(null)
  const [addrForm, setAddrForm] = useState(emptyAddressForm)
  const [addrError, setAddrError] = useState('')
  const [savingAddr, setSavingAddr] = useState(false)

  useEffect(() => {
    let active = true
    async function initCheckout() {
      if (!user?.id) return
      setLoading(true)
      setError('')
      try {
        const [addrList, settings, areasList] = await Promise.all([
          addressService.listAddresses(user.id),
          storeSettingsService.getPublicStoreSettings(),
          deliveryAreaService.listDeliveryAreas().catch(() => []),
          refreshCart(),
        ])
        if (!active) return
        setAddresses(addrList)
        const defaultAddr = addrList.find((a) => a.is_default) || addrList[0]
        setSelectedAddressId(defaultAddr?.id || '')
        setStoreSettings(settings)
        setDeliveryAreas(areasList)
        if (settings.enabled_payment_methods?.length > 0) {
          setPaymentMethod(settings.enabled_payment_methods[0])
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error ? err.message : 'Unable to load checkout.'
          )
        }
      } finally {
        if (active) setLoading(false)
      }
    }
    initCheckout()
    return () => {
      active = false
    }
  }, [user?.id, refreshCart])

  const selectedAddress =
    addresses.find((addr) => addr.id === selectedAddressId) || null

  const deliveryResult = storeSettingsService.evaluateDelivery(
    selectedAddress,
    storeSettings,
    subtotal,
    paymentMethod,
    deliveryAreas
  )

  const taxRate = Number(storeSettings?.tax_rate || 0)
  const estimatedTax = Math.round(((subtotal * taxRate) / 100) * 100) / 100
  const deliveryFee = deliveryResult.available ? deliveryResult.deliveryFee : 0
  const finalPayable = subtotal + deliveryFee + estimatedTax

  const enabledMethods = (
    storeSettings?.enabled_payment_methods || [
      'cod',
      'upi',
      'bank_transfer',
      'pay_at_store',
    ]
  )
    .map((id) => PAYMENT_METHODS[id])
    .filter(Boolean)

  const openNewAddressModal = () => {
    setEditingAddressId(null)
    setAddrForm({ ...emptyAddressForm, is_default: addresses.length === 0 })
    setAddrError('')
    setShowAddressModal(true)
  }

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
        saved = await addressService.createAddress(user.id, addrForm)
      }
      const updatedList = await addressService.listAddresses(user.id)
      setAddresses(updatedList)
      setSelectedAddressId(saved.id)
      setShowAddressModal(false)
    } catch (err) {
      setAddrError(
        err instanceof Error ? err.message : 'Unable to save address.'
      )
    } finally {
      setSavingAddr(false)
    }
  }

  const canPlaceOrder =
    !placingOrder &&
    !loading &&
    !cartLoading &&
    storeSettings?.is_store_open !== false &&
    cart.length > 0 &&
    !hasUnavailableItems &&
    Boolean(selectedAddress) &&
    deliveryResult.available &&
    Boolean(paymentMethod)

  const handlePlaceOrder = async () => {
    if (!canPlaceOrder) return
    setPlacingOrder(true)
    setError('')
    try {
      const orderId = await orderService.placeOrderFromCart({
        addressId: selectedAddress.id,
        paymentMethod,
        notes: orderNotes,
        idempotencyKey: idempotencyKeyRef.current,
      })
      await refreshCart()
      navigate(`/order-confirmation/${encodeURIComponent(orderId)}`, {
        replace: true,
      })
    } catch (err) {
      // Generate a fresh key if the attempt failed validation so user can retry cleanly
      idempotencyKeyRef.current = crypto.randomUUID()
      setError(
        err instanceof Error ? err.message : 'Unable to place your order.'
      )
      await refreshCart()
    } finally {
      setPlacingOrder(false)
    }
  }

  if (loading || cartLoading) {
    return (
      <div className="py-24 text-center text-primary-green">
        <Sprout size={45} className="mx-auto animate-pulse mb-4" />
        <p className="text-secondary-green">Preparing checkout...</p>
      </div>
    )
  }

  if (cart.length === 0) {
    return (
      <div className="max-w-xl mx-auto bg-cream border border-light-green rounded-2xl p-10 text-center space-y-4">
        <ShoppingBag size={44} className="mx-auto text-secondary-green" />
        <h1 className="text-2xl font-bold">Your Cart is Empty</h1>
        <p className="text-sm text-secondary-green">
          Add plants or flowers to your cart before proceeding to checkout.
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

  return (
    <div className="max-w-screen-xl mx-auto text-primary-green space-y-6">
      <Link
        to="/cart"
        className="inline-flex items-center gap-2 text-secondary-green hover:text-primary-green transition"
      >
        <ArrowLeft size={19} />
        Back to Shopping Cart
      </Link>

      <div>
        <h1 className="text-3xl font-bold">Checkout</h1>
        <p className="text-secondary-green mt-1">
          Select your delivery address and payment method to place your order.
        </p>
      </div>

      {storeSettings && !storeSettings.is_store_open && (
        <div
          role="alert"
          className="bg-amber-50 border border-amber-200 text-amber-800 rounded-xl p-4 flex items-center gap-2 text-sm font-medium"
        >
          <AlertCircle size={18} />
          The store is currently closed and not accepting new orders.
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="bg-red-50 border border-red-200 text-red-700 rounded-xl p-4 flex items-center justify-between gap-3 text-sm font-medium"
        >
          <span className="flex items-center gap-2">
            <AlertCircle size={18} className="shrink-0" />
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
        {/* Left Column: Address + Payment Method + Notes */}
        <div className="lg:col-span-2 space-y-6">
          {/* A. Delivery Address */}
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
                  No saved delivery addresses found. Add an address to continue.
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
                  const isSelected = addr.id === selectedAddressId
                  return (
                    <div
                      key={addr.id}
                      onClick={() => setSelectedAddressId(addr.id)}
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

                      <p className="font-bold">{addr.recipient_name}</p>
                      <p className="text-xs text-secondary-green">
                        {addr.phone}
                      </p>
                      <p className="text-xs leading-relaxed">
                        {addr.address_line1}
                        {addr.address_line2 ? `, ${addr.address_line2}` : ''}
                        {addr.locality ? `, ${addr.locality}` : ''}, {addr.city}
                        {addr.district ? `, ${addr.district}` : ''},{' '}
                        {addr.state} – {addr.postal_code}
                      </p>
                    </div>
                  )
                })}
              </div>
            )}

            {/* Delivery coverage feedback */}
            {selectedAddress && (
              <div
                className={`rounded-xl border p-4 flex items-start gap-2.5 text-sm ${
                  deliveryResult.available
                    ? 'bg-green-50 border-green-200 text-green-800'
                    : 'bg-amber-50 border-amber-200 text-amber-800'
                }`}
              >
                {deliveryResult.available ? (
                  <CheckCircle2 size={18} className="shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle size={18} className="shrink-0 mt-0.5" />
                )}
                <span>{deliveryResult.message}</span>
              </div>
            )}
          </section>

          {/* C. Payment Method Selection (Manual / Test — No Gateway) */}
          <section className="bg-cream border border-light-green rounded-2xl p-6 space-y-4">
            <div>
              <h2 className="text-xl font-bold flex items-center gap-2">
                <CreditCard size={22} />
                2. Payment Method
              </h2>
              <p className="text-xs text-secondary-green mt-1">
                Select how you would like to pay. Payments are recorded manually
                by our team once received — no online gateway charge occurs
                here.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {enabledMethods.map((method) => {
                const Icon = methodIcons[method.id] || CreditCard
                const isSelected = paymentMethod === method.id
                return (
                  <label
                    key={method.id}
                    className={`rounded-xl border p-4 cursor-pointer flex items-start gap-3 transition ${
                      isSelected
                        ? 'border-primary-green bg-beige ring-1 ring-primary-green'
                        : 'border-light-green bg-cream hover:bg-beige/60'
                    }`}
                  >
                    <input
                      type="radio"
                      name="payment_method"
                      value={method.id}
                      checked={isSelected}
                      onChange={() => setPaymentMethod(method.id)}
                      className="mt-1 accent-primary-green"
                    />
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 font-semibold text-sm">
                        <Icon size={16} />
                        {method.label}
                      </div>
                      <p className="text-xs text-secondary-green leading-relaxed">
                        {method.description}
                      </p>
                    </div>
                  </label>
                )
              })}
            </div>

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
                onChange={(e) => setOrderNotes(e.target.value)}
                className={inputStyle}
              />
            </div>
          </section>
        </div>

        {/* Right Column: B. Order Summary */}
        <div>
          <div className="bg-cream border border-light-green rounded-2xl p-6 lg:sticky lg:top-28 space-y-5">
            <h2 className="text-xl font-bold flex items-center gap-2">
              <ShoppingBag size={20} />
              Order Summary ({cartCount})
            </h2>

            {/* Item list */}
            <div className="divide-y divide-light-green max-h-72 overflow-y-auto pr-1">
              {cart.map((item) => {
                const image =
                  item.product?.images?.find((img) => img.is_primary) ||
                  item.product?.images?.[0]

                return (
                  <div key={item.productId} className="py-3 flex gap-3">
                    <div className="w-14 h-14 rounded-lg bg-light-green overflow-hidden shrink-0 flex items-center justify-center">
                      {image?.image_url ? (
                        <img
                          src={image.image_url}
                          alt={item.product?.name}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <Sprout size={22} className="text-secondary-green" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-sm truncate">
                        {item.product?.name || 'Unavailable Product'}
                      </p>
                      <p className="text-xs text-secondary-green">
                        Qty: {item.quantity} × {formatPrice(item.sellingPrice)}
                        {item.sellingPrice < item.originalPrice && (
                          <span className="ml-1.5 line-through">
                            {formatPrice(item.originalPrice)}
                          </span>
                        )}
                      </p>
                      {(!item.available || item.quantityExceedsStock) && (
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

            {/* Totals */}
            <div className="border-t border-light-green pt-4 space-y-2.5 text-sm">
              <div className="flex justify-between">
                <span className="text-secondary-green">Original Price</span>
                <span>{formatPrice(originalTotal)}</span>
              </div>

              {totalSavings > 0 && (
                <div className="flex justify-between text-green-700 font-medium">
                  <span>Product Discount</span>
                  <span>- {formatPrice(totalSavings)}</span>
                </div>
              )}

              <div className="flex justify-between">
                <span className="text-secondary-green">Subtotal</span>
                <span className="font-medium">{formatPrice(subtotal)}</span>
              </div>

              <div className="flex justify-between">
                <span className="text-secondary-green">Delivery Charges</span>
                <span className="font-medium">
                  {deliveryFee === 0 ? 'Free' : formatPrice(deliveryFee)}
                </span>
              </div>

              {estimatedTax > 0 && (
                <div className="flex justify-between">
                  <span className="text-secondary-green">
                    Tax ({taxRate}%)
                  </span>
                  <span>{formatPrice(estimatedTax)}</span>
                </div>
              )}
            </div>

            <div className="border-t border-light-green pt-4 flex items-center justify-between">
              <span className="text-lg font-bold">Final Payable</span>
              <span className="text-2xl font-bold">
                {formatPrice(finalPayable)}
              </span>
            </div>

            {hasUnavailableItems && (
              <div className="bg-red-50 border border-red-200 text-red-700 rounded-lg p-3 text-xs">
                Some cart items are unavailable or exceed stock. Please return
                to your{' '}
                <Link to="/cart" className="underline font-semibold">
                  Shopping Cart
                </Link>{' '}
                to update them.
              </div>
            )}

            <button
              type="button"
              disabled={!canPlaceOrder}
              onClick={handlePlaceOrder}
              className="w-full flex items-center justify-center gap-2 bg-primary-green text-cream py-3.5 rounded-lg font-semibold hover:bg-secondary-green transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Truck size={19} />
              {placingOrder ? 'Placing Order...' : 'Place Order'}
            </button>

            <p className="text-xs text-secondary-green text-center">
              All totals and stock quantities are verified securely on the
              server before your order is created.
            </p>
          </div>
        </div>
      </div>

      {/* Inline Add/Edit Address Modal */}
      {showAddressModal && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
          <div
            role="dialog"
            aria-modal="true"
            className="bg-cream w-full max-w-xl rounded-2xl shadow-xl p-6 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-xl font-bold">
                {editingAddressId ? 'Edit Address' : 'Add Delivery Address'}
              </h2>
              <button
                type="button"
                disabled={savingAddr}
                onClick={() => setShowAddressModal(false)}
                className="cursor-pointer"
              >
                <X size={22} />
              </button>
            </div>

            <form onSubmit={handleSaveAddress} className="space-y-3.5">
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
                    setAddrForm((p) => ({ ...p, phone: e.target.value }))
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
                  setAddrForm((p) => ({ ...p, address_line1: e.target.value }))
                }
                className={inputStyle}
              />

              <input
                type="text"
                placeholder="Address Line 2 (Optional)"
                value={addrForm.address_line2}
                onChange={(e) =>
                  setAddrForm((p) => ({ ...p, address_line2: e.target.value }))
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
                    setAddrForm((p) => ({ ...p, locality: e.target.value }))
                  }
                  className={inputStyle}
                />
                <input
                  type="text"
                  required
                  placeholder="City / Town *"
                  value={addrForm.city}
                  onChange={(e) =>
                    setAddrForm((p) => ({ ...p, city: e.target.value }))
                  }
                  className={inputStyle}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <select
                  required
                  value={addrForm.district}
                  onChange={(e) =>
                    setAddrForm((p) => ({ ...p, district: e.target.value }))
                  }
                  className={inputStyle}
                >
                  <option value="">District *</option>
                  {MEGHALAYA_DISTRICTS.map((dist) => (
                    <option key={dist} value={dist}>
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
                    setAddrForm((p) => ({ ...p, state: e.target.value }))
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
                      postal_code: e.target.value.replace(/\D/g, '').slice(0, 6),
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
                  setAddrForm((p) => ({ ...p, landmark: e.target.value }))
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
                  onClick={() => setShowAddressModal(false)}
                  className="border border-light-green rounded-lg px-4 py-2.5 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingAddr}
                  className="bg-primary-green text-cream rounded-lg px-5 py-2.5 font-semibold cursor-pointer disabled:opacity-50"
                >
                  {savingAddr ? 'Saving...' : 'Save & Select'}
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
