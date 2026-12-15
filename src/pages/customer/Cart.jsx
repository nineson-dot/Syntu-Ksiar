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
} from 'lucide-react'

import { useCart } from '../../context/CartContext.js'
import { productService } from '../../services/productService.js'
import { categoryService } from '../../services/categoryService.js'

function formatPrice(price) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(Number(price))
}

function getSellingPrice(product) {
  const originalPrice = Number(product.price)
  const discountedPrice = Number(product.discounted_price)

  if (
    product.discounted_price != null &&
    product.discounted_price !== '' &&
    discountedPrice >= 0 &&
    discountedPrice < originalPrice
  ) {
    return discountedPrice
  }

  return originalPrice
}

function Cart() {
  const {
    cart,
    cartCount,
    cartReady,
    updateQuantity,
    removeFromCart,
    clearCart,
  } = useCart()

  const [products, setProducts] = useState([])
  const [categories, setCategories] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  // Load latest product information
  useEffect(() => {
    let cancelled = false

    async function loadProducts() {
      try {
        setLoading(true)
        setError('')

        const [productData, categoryData] = await Promise.all([
          productService.listProducts(),
          categoryService.listCategories(),
        ])

        if (cancelled) return

        setProducts(
          productData.filter(
            (product) => product.is_active === true
          )
        )

        setCategories(
          categoryData.filter(
            (category) => category.is_active === true
          )
        )
      } catch (err) {
        if (!cancelled) {
          setError(err.message || 'Unable to load your cart.')
        }
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }

    loadProducts()

    return () => {
      cancelled = true
    }
  }, [])

  // Match saved cart items with current products
  const cartItems = cart.map((item) => {
    const product = products.find(
      (product) =>
        String(product.id) === String(item.productId)
    )

    const category = categories.find(
      (category) =>
        String(category.id) === String(product?.category_id)
    )

    const categoryAvailable =
      !product?.category_id || Boolean(category)

    const stock = Math.max(
      0,
      Math.floor(Number(product?.stock_quantity) || 0)
    )

    return {
      ...item,
      product,
      category,
      stock,
      available:
        Boolean(product) &&
        categoryAvailable &&
        stock > 0,
    }
  })

  // Calculate totals for available quantities only
  const validItems = cartItems.filter(
    (item) =>
      item.available && item.quantity <= item.stock
  )

  const subtotal = validItems.reduce(
    (total, item) =>
      total + getSellingPrice(item.product) * item.quantity,
    0
  )

  const originalTotal = validItems.reduce(
    (total, item) =>
      total + Number(item.product.price) * item.quantity,
    0
  )

  const totalSavings = originalTotal - subtotal

  const hasUnavailableItems = cartItems.some(
    (item) =>
      !item.available || item.quantity > item.stock
  )

  const handleClearCart = () => {
    if (window.confirm('Remove all products from your cart?')) {
      clearCart()
    }
  }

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
      <div className="flex items-center justify-between gap-4 mb-8">

        <div>

          <div className="flex items-center gap-3">

            <ShoppingCart size={32} />

            <h1 className="text-3xl font-bold">
              Shopping Cart
            </h1>

          </div>

          <p className="text-secondary-green mt-2">
            {cartCount} items in your cart
          </p>

        </div>

        {cart.length > 0 && (
          <button
            type="button"
            onClick={handleClearCart}
            className="text-sm text-red-600 border border-red-200 px-4 py-2.5 rounded-lg hover:bg-red-100 transition cursor-pointer"
          >
            Clear Cart
          </button>
        )}

      </div>

      {/* Account unavailable */}
      {!cartReady && (
        <div className="bg-cream border border-light-green rounded-xl p-6">
          Unable to identify your customer account.
          Please sign in again.
        </div>
      )}

      {/* Empty cart */}
      {cartReady && cart.length === 0 && (
        <div className="bg-cream border border-light-green rounded-2xl py-20 text-center px-6">

          <div className="w-24 h-24 bg-light-green rounded-full mx-auto flex items-center justify-center mb-6">

            <ShoppingCart
              size={45}
              className="text-secondary-green"
            />

          </div>

          <h2 className="text-2xl font-bold">
            Your Cart is Empty
          </h2>

          <p className="mt-3 text-secondary-green">
            Explore our plants and flowers and add
            your favourites to your cart.
          </p>

          <Link
            to="/shop"
            className="inline-block mt-6 bg-primary-green text-white px-6 py-3 rounded-lg hover:bg-secondary-green transition"
          >
            Start Shopping
          </Link>

        </div>
      )}

      {/* Loading state */}
      {cartReady && cart.length > 0 && loading && (
        <div className="text-center py-20">

          <Sprout
            size={45}
            className="mx-auto animate-pulse mb-4"
          />

          <p className="text-secondary-green">
            Loading your shopping cart...
          </p>

        </div>
      )}

      {/* Error state */}
      {cartReady && cart.length > 0 && !loading && error && (
        <div className="bg-cream border border-light-green rounded-xl p-8 text-center">

          <AlertCircle
            size={35}
            className="mx-auto text-red-500 mb-3"
          />

          <p>{error}</p>

        </div>
      )}

      {/* Main cart */}
      {cartReady &&
        cart.length > 0 &&
        !loading &&
        !error && (

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

            {/* Product list */}
            <div className="lg:col-span-2 space-y-4">

              {cartItems.map((item) => {

                const product = item.product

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
                          This item is currently unavailable.
                          Remove it before checkout.
                        </p>

                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          removeFromCart(item.productId)
                        }
                        aria-label="Remove unavailable product"
                        className="bg-red-100 text-red-600 p-3 rounded-lg cursor-pointer"
                      >

                        <Trash2 size={20} />

                      </button>

                    </div>
                  )
                }

                const image =
                  product.images?.find((img) => img.is_primary) ||
                  product.images?.[0]

                const sellingPrice = getSellingPrice(product)
                const originalPrice = Number(product.price)

                const quantityInvalid =
                  item.quantity > item.stock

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

                        <Sprout
                          size={40}
                          className="text-secondary-green"
                        />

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

                      <Link
                        to={`/shop/${encodeURIComponent(product.id)}`}
                      >

                        <h2 className="text-lg font-bold hover:text-secondary-green">
                          {product.name}
                        </h2>

                      </Link>

                      {/* Unit price */}
                      <div className="flex items-center gap-2 mt-2">

                        <span className="font-semibold">
                          {formatPrice(sellingPrice)}
                        </span>

                        {sellingPrice < originalPrice && (
                          <span className="text-sm line-through text-secondary-green">
                            {formatPrice(originalPrice)}
                          </span>
                        )}

                      </div>

                      {/* Quantity controls */}
                      <div className="flex items-center gap-3 mt-4">

                        <div className="flex items-center border border-light-green rounded-lg overflow-hidden">

                          <button
                            type="button"
                            disabled={item.quantity <= 1}
                            onClick={() =>
                              updateQuantity(
                                item.productId,
                                item.quantity - 1,
                                item.stock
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
                            disabled={
                              item.quantity >= item.stock
                            }
                            onClick={() =>
                              updateQuantity(
                                item.productId,
                                item.quantity + 1,
                                item.stock
                              )
                            }
                            aria-label="Increase quantity"
                            className="p-2.5 hover:bg-light-green cursor-pointer disabled:opacity-40"
                          >

                            <Plus size={17} />

                          </button>

                        </div>

                        <span className="text-xs text-secondary-green">
                          {item.stock} available
                        </span>

                      </div>

                      {quantityInvalid && (
                        <div className="mt-3 text-sm text-red-600">

                          Available stock has changed.

                          <button
                            type="button"
                            onClick={() =>
                              updateQuantity(
                                item.productId,
                                item.stock,
                                item.stock
                              )
                            }
                            className="block underline mt-1 cursor-pointer"
                          >
                            Adjust quantity
                          </button>

                        </div>
                      )}

                    </div>

                    {/* Item total and remove */}
                    <div className="flex sm:flex-col justify-between sm:items-end gap-4">

                      <button
                        type="button"
                        onClick={() =>
                          removeFromCart(item.productId)
                        }
                        aria-label={`Remove ${product.name}`}
                        className="text-red-600 bg-red-100 hover:bg-red-200 rounded-lg p-3 transition cursor-pointer"
                      >

                        <Trash2 size={20} />

                      </button>

                      <span className="text-lg font-bold">
                        {formatPrice(
                          sellingPrice * item.quantity
                        )}
                      </span>

                    </div>

                  </div>
                )
              })}

            </div>

            {/* Order summary */}
            <div>

              <div className="bg-cream border border-light-green rounded-2xl p-6 lg:sticky lg:top-28">

                <h2 className="text-xl font-bold mb-6">
                  Order Summary
                </h2>

                <div className="space-y-4">

                  <div className="flex justify-between gap-3">

                    <span className="text-secondary-green">
                      Original Price
                    </span>

                    <span>
                      {formatPrice(originalTotal)}
                    </span>

                  </div>

                  <div className="flex justify-between gap-3 text-green-700">

                    <span>Discount</span>

                    <span>
                      - {formatPrice(totalSavings)}
                    </span>

                  </div>

                  <div className="flex justify-between gap-3">

                    <span className="text-secondary-green">
                      Subtotal
                    </span>

                    <span className="font-medium">
                      {formatPrice(subtotal)}
                    </span>

                  </div>

                  <div className="flex justify-between gap-3">

                    <span className="text-secondary-green">
                      Delivery
                    </span>

                    <span className="text-xs text-right text-secondary-green">
                      Calculated at checkout
                    </span>

                  </div>

                </div>

                <div className="border-t border-light-green mt-5 pt-5 flex items-center justify-between">

                  <h3 className="text-lg font-bold">
                    Cart Total
                  </h3>

                  <span className="text-2xl font-bold">
                    {formatPrice(subtotal)}
                  </span>

                </div>

                {totalSavings > 0 && (
                  <div className="bg-green-100 text-green-700 text-sm p-3 rounded-lg mt-5">

                    You save {formatPrice(totalSavings)} on
                    your purchase.

                  </div>
                )}

                {hasUnavailableItems && (
                  <div className="bg-red-100 text-red-700 rounded-lg p-3 text-sm mt-5">
                    Unavailable products or invalid quantities
                    are excluded from the total. Please adjust
                    your cart before checkout.
                  </div>
                )}

                {/* Checkout will be connected later */}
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

                {/* Delivery information */}
                <div className="flex items-start gap-3 mt-6 pt-5 border-t border-light-green">

                  <Truck
                    size={23}
                    className="text-secondary-green shrink-0"
                  />

                  <p className="text-xs text-secondary-green leading-relaxed">
                    Delivery is available within Meghalaya.
                    Charges depend on your delivery address.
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