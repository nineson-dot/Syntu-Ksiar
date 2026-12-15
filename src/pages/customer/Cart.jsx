import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'

import {
  ShoppingCart,
  Sprout,
  ArrowLeft,
  ArrowRight,
  Plus,
  Minus,
  Trash2,
  AlertCircle,
  Truck,
  X,
} from 'lucide-react'

import { useCart } from '../../context/CartContext.js'

function formatPrice(price) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(Number(price || 0))
}

function Cart() {
  const {
    cart,
    cartCount,
    validItems,
    originalTotal,
    subtotal,
    totalSavings,
    hasUnavailableItems,
    cartReady,
    cartLoading,
    cartError,
    clearingCart,
    isItemBusy,
    updateQuantity,
    removeFromCart,
    clearCart,
    refreshCart,
  } = useCart()

  const [actionError, setActionError] = useState('')

  // Always revalidate live product prices, stock, and availability when opening Cart
  useEffect(() => {
    if (cartReady) {
      refreshCart()
    }
  }, [cartReady, refreshCart])

  const handleUpdateQuantity = async (productId, nextQuantity) => {
    setActionError('')
    try {
      await updateQuantity(productId, nextQuantity)
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Unable to update quantity.'
      )
    }
  }

  const handleRemoveItem = async (productId) => {
    setActionError('')
    try {
      await removeFromCart(productId)
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Unable to remove item.'
      )
    }
  }

  const handleClearCart = async () => {
    if (!window.confirm('Remove all products from your cart?')) return
    setActionError('')
    try {
      await clearCart()
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Unable to clear your cart.'
      )
    }
  }

  const displayedError = actionError || cartError

  return (
    <div className="max-w-screen-xl mx-auto text-primary-green">
      {/* Continue shopping */}
      <Link
        to="/shop"
        className="inline-flex items-center gap-2 text-secondary-green hover:text-primary-green mb-6 transition"
      >
        <ArrowLeft size={20} />
        Continue Shopping
      </Link>

      {/* Page heading */}
      <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
        <div>
          <div className="flex items-center gap-3">
            <ShoppingCart size={32} />
            <h1 className="text-3xl font-bold">Shopping Cart</h1>
          </div>

          <p className="text-secondary-green mt-2">
            {cartCount} {cartCount === 1 ? 'item' : 'items'} in your cart
          </p>
        </div>

        {cart.length > 0 && (
          <button
            type="button"
            disabled={clearingCart}
            onClick={handleClearCart}
            className="text-sm text-red-600 border border-red-200 px-4 py-2.5 rounded-lg hover:bg-red-100 transition cursor-pointer disabled:opacity-50"
          >
            {clearingCart ? 'Clearing...' : 'Clear Cart'}
          </button>
        )}
      </div>

      {/* Action / sync error */}
      {displayedError && (
        <div
          role="alert"
          className="mb-6 bg-red-50 border border-red-200 text-red-700 rounded-xl p-4 flex items-center justify-between gap-3 text-sm"
        >
          <span className="flex items-center gap-2">
            <AlertCircle size={18} className="shrink-0" />
            {displayedError}
          </span>
          <button
            type="button"
            onClick={() => setActionError('')}
            aria-label="Dismiss error"
            className="cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {/* Account unavailable */}
      {!cartReady && (
        <div className="bg-cream border border-light-green rounded-xl p-6">
          Unable to identify your customer account. Please sign in again.
        </div>
      )}

      {/* Initial loading state */}
      {cartReady && cartLoading && cart.length === 0 && (
        <div className="text-center py-20">
          <Sprout size={45} className="mx-auto animate-pulse mb-4" />
          <p className="text-secondary-green">Loading your shopping cart...</p>
        </div>
      )}

      {/* Empty cart */}
      {cartReady && !cartLoading && cart.length === 0 && (
        <div className="bg-cream border border-light-green rounded-2xl py-20 text-center px-6">
          <div className="w-24 h-24 bg-light-green rounded-full mx-auto flex items-center justify-center mb-6">
            <ShoppingCart size={45} className="text-secondary-green" />
          </div>

          <h2 className="text-2xl font-bold">Your Cart is Empty</h2>

          <p className="mt-3 text-secondary-green">
            Explore our plants and flowers and add your favourites to your cart.
          </p>

          <Link
            to="/shop"
            className="inline-block mt-6 bg-primary-green text-white px-6 py-3 rounded-lg hover:bg-secondary-green transition"
          >
            Continue Shopping
          </Link>
        </div>
      )}

      {/* Main cart */}
      {cartReady && cart.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Product list */}
          <div className="lg:col-span-2 space-y-4">
            {cart.map((item) => {
              const product = item.product
              const busy = isItemBusy(item.productId) || clearingCart

              if (!item.available) {
                return (
                  <div
                    key={item.productId}
                    className="bg-cream border border-red-200 rounded-xl p-5 flex items-center justify-between gap-4"
                  >
                    <div>
                      <h3 className="font-semibold">
                        {product?.name || 'Unavailable Product'}
                      </h3>

                      <p className="text-sm text-red-600 mt-1">
                        This item is currently out of stock or unavailable.
                        Remove it before checkout.
                      </p>
                    </div>

                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleRemoveItem(item.productId)}
                      aria-label="Remove unavailable product"
                      className="bg-red-100 text-red-600 p-3 rounded-lg cursor-pointer disabled:opacity-50"
                    >
                      <Trash2 size={20} />
                    </button>
                  </div>
                )
              }

              const image =
                product.images?.find((img) => img.is_primary) ||
                product.images?.[0]

              return (
                <div
                  key={item.productId}
                  className="bg-cream border border-light-green rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row gap-5"
                >
                  {/* Product image */}
                  <Link
                    to={`/shop/${encodeURIComponent(product.id)}`}
                    className="relative w-28 h-28 sm:w-36 sm:h-36 bg-light-green rounded-xl shrink-0 overflow-hidden"
                  >
                    <div className="absolute inset-0 flex items-center justify-center">
                      <Sprout size={40} className="text-secondary-green" />
                    </div>

                    {image?.image_url && (
                      <img
                        src={image.image_url}
                        alt={image.alt_text || product.name}
                        onError={(event) => {
                          event.currentTarget.style.display = 'none'
                        }}
                        className="absolute inset-0 w-full h-full object-cover"
                      />
                    )}
                  </Link>

                  {/* Product information */}
                  <div className="flex-1">
                    <p className="text-sm text-secondary-green mb-1">
                      {item.category?.name || 'Plants & Flowers'}
                    </p>

                    <Link to={`/shop/${encodeURIComponent(product.id)}`}>
                      <h2 className="text-lg font-bold hover:text-secondary-green">
                        {product.name}
                      </h2>
                    </Link>

                    {/* Unit price */}
                    <div className="flex items-center gap-2 mt-2">
                      <span className="font-semibold">
                        {formatPrice(item.sellingPrice)}
                      </span>

                      {item.sellingPrice < item.originalPrice && (
                        <span className="text-sm line-through text-secondary-green">
                          {formatPrice(item.originalPrice)}
                        </span>
                      )}
                    </div>

                    {/* Quantity controls */}
                    <div className="flex items-center gap-3 mt-4">
                      <div className="flex items-center border border-light-green rounded-lg overflow-hidden">
                        <button
                          type="button"
                          disabled={busy || item.quantity <= 1}
                          onClick={() =>
                            handleUpdateQuantity(
                              item.productId,
                              item.quantity - 1
                            )
                          }
                          aria-label="Decrease quantity"
                          className="p-2.5 hover:bg-light-green cursor-pointer disabled:opacity-40"
                        >
                          <Minus size={17} />
                        </button>

                        <span className="px-4 font-medium">
                          {item.quantity}
                        </span>

                        <button
                          type="button"
                          disabled={busy || item.quantity >= item.stock}
                          onClick={() =>
                            handleUpdateQuantity(
                              item.productId,
                              item.quantity + 1
                            )
                          }
                          aria-label="Increase quantity"
                          className="p-2.5 hover:bg-light-green cursor-pointer disabled:opacity-40"
                        >
                          <Plus size={17} />
                        </button>
                      </div>

                      <span className="text-xs text-secondary-green">
                        {busy ? 'Updating...' : `${item.stock} available`}
                      </span>
                    </div>

                    {item.quantityExceedsStock && (
                      <div className="mt-3 text-sm text-red-600">
                        Available stock has changed ({item.stock} left).
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            handleUpdateQuantity(item.productId, item.stock)
                          }
                          className="block underline mt-1 cursor-pointer"
                        >
                          Adjust quantity to {item.stock}
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Item total and remove */}
                  <div className="flex sm:flex-col justify-between sm:items-end gap-4">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleRemoveItem(item.productId)}
                      aria-label={`Remove ${product.name}`}
                      className="text-red-600 bg-red-100 hover:bg-red-200 rounded-lg p-3 transition cursor-pointer disabled:opacity-50"
                    >
                      <Trash2 size={20} />
                    </button>

                    <span className="text-lg font-bold">
                      {formatPrice(item.lineTotal)}
                    </span>
                  </div>
                </div>
              )
            })}
          </div>

          {/* Order summary */}
          <div>
            <div className="bg-cream border border-light-green rounded-2xl p-6 lg:sticky lg:top-28">
              <h2 className="text-xl font-bold mb-6">Order Summary</h2>

              <div className="space-y-4">
                <div className="flex justify-between gap-3">
                  <span className="text-secondary-green">Total Items</span>
                  <span className="font-medium">{cartCount}</span>
                </div>

                <div className="flex justify-between gap-3">
                  <span className="text-secondary-green">Original Price</span>
                  <span>{formatPrice(originalTotal)}</span>
                </div>

                {totalSavings > 0 && (
                  <div className="flex justify-between gap-3 text-green-700">
                    <span>Discount</span>
                    <span>- {formatPrice(totalSavings)}</span>
                  </div>
                )}

                <div className="flex justify-between gap-3">
                  <span className="text-secondary-green">Subtotal</span>
                  <span className="font-medium">{formatPrice(subtotal)}</span>
                </div>

                <div className="flex justify-between gap-3">
                  <span className="text-secondary-green">Delivery</span>
                  <span className="text-xs text-right text-secondary-green">
                    Calculated at checkout
                  </span>
                </div>
              </div>

              <div className="border-t border-light-green mt-5 pt-5 flex items-center justify-between">
                <h3 className="text-lg font-bold">Estimated Total</h3>
                <span className="text-2xl font-bold">
                  {formatPrice(subtotal)}
                </span>
              </div>

              {totalSavings > 0 && (
                <div className="bg-green-100 text-green-700 text-sm p-3 rounded-lg mt-5">
                  You save {formatPrice(totalSavings)} on your purchase.
                </div>
              )}

              {hasUnavailableItems && (
                <div className="bg-red-100 text-red-700 rounded-lg p-3 text-sm mt-5">
                  Unavailable products or quantities exceeding stock are
                  excluded from the total. Please adjust your cart before
                  checkout.
                </div>
              )}

              {!hasUnavailableItems && validItems.length > 0 ? (
                <Link
                  to="/checkout"
                  className="w-full flex items-center justify-center gap-2 bg-primary-green text-white rounded-lg py-3.5 mt-6 font-semibold hover:bg-secondary-green transition"
                >
                  Proceed to Checkout
                  <ArrowRight size={18} />
                </Link>
              ) : (
                <button
                  type="button"
                  disabled
                  className="w-full flex items-center justify-center gap-2 bg-primary-green text-white rounded-lg py-3.5 mt-6 font-semibold opacity-50 cursor-not-allowed"
                >
                  Review Cart Before Checkout
                </button>
              )}

              <div className="flex items-start gap-3 mt-6 pt-5 border-t border-light-green">
                <Truck
                  size={23}
                  className="text-secondary-green shrink-0"
                />
                <p className="text-xs text-secondary-green leading-relaxed">
                  Delivery is available within Meghalaya. Delivery charges are
                  calculated at checkout based on your address.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default Cart
