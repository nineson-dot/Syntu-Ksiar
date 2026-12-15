import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useCart } from '../../context/CartContext.js'

import {
  Heart,
  Trash2,
  ShoppingCart,
  ArrowLeft,
  Sprout,
  AlertCircle,
} from 'lucide-react'

import { useWishlist } from '../../context/WishlistContext.js'
import { productService } from '../../services/productService.js'
import { categoryService } from '../../services/categoryService.js'

function formatPrice(price) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(Number(price))
}

function Wishlist() {const { wishlist, wishlistCount,  wishlistReady,removeFromWishlist,} = useWishlist()
const {addToCart,getCartQuantity,cartReady,} = useCart()
  const [products, setProducts] = useState([])
  const [categories, setCategories] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  // Load current product information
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
          setError(err.message || 'Unable to load wishlist.')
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

  const getCategoryName = (categoryId) => {
    return (
      categories.find(
        (category) =>
          String(category.id) === String(categoryId)
      )?.name || 'Plants & Flowers'
    )
  }

  return (
    <div className="max-w-screen-xl mx-auto text-primary-green">

      {/* Back to shop */}
      <Link
        to="/shop"
        className="inline-flex items-center gap-2 mb-6 text-secondary-green hover:text-primary-green transition"
      >
        <ArrowLeft size={20} />
        Continue Shopping
      </Link>

      {/* Page heading */}
      <div className="mb-8">

        <div className="flex items-center gap-3">

          <Heart size={32} />

          <h1 className="text-3xl font-bold">
            My Wishlist
          </h1>

        </div>

        <p className="mt-2 text-secondary-green">
          {wishlistCount} saved products
        </p>

      </div>

      {/* Account unavailable */}
      {!wishlistReady && (
        <div className="bg-cream border border-light-green rounded-xl p-6">
          Unable to identify your customer account.
          Please sign in again.
        </div>
      )}

      {/* Empty wishlist */}
      {wishlistReady && wishlist.length === 0 && (
        <div className="bg-cream border border-light-green rounded-2xl py-20 px-6 text-center">

          <div className="w-24 h-24 bg-light-green rounded-full flex items-center justify-center mx-auto mb-6">

            <Heart
              size={45}
              className="text-secondary-green"
            />

          </div>

          <h2 className="text-2xl font-bold">
            Your Wishlist is Empty
          </h2>

          <p className="mt-3 text-secondary-green">
            Save your favourite plants and flowers by
            clicking the heart icon.
          </p>

          <Link
            to="/shop"
            className="inline-block bg-primary-green text-white px-6 py-3 rounded-lg mt-6 hover:bg-secondary-green transition"
          >
            Explore Products
          </Link>

        </div>
      )}

      {/* Loading */}
      {wishlistReady && wishlist.length > 0 && loading && (
        <div className="py-20 text-center">

          <Sprout
            size={45}
            className="mx-auto animate-pulse mb-4"
          />

          <p className="text-secondary-green">
            Loading your wishlist...
          </p>

        </div>
      )}

      {/* Error */}
      {wishlistReady && wishlist.length > 0 && !loading && error && (
        <div className="bg-cream border border-light-green rounded-xl p-8 text-center">

          <AlertCircle
            size={35}
            className="mx-auto mb-3 text-red-500"
          />

          <p>{error}</p>

        </div>
      )}

      {/* Wishlist products */}
      {wishlistReady && !loading && !error && wishlist.length > 0 && (
        <div className="space-y-4">

          {wishlist.map((productId) => {

            const product = products.find(
              (item) =>
                String(item.id) === String(productId)
            )

            const categoryAvailable =
              !product?.category_id ||
              categories.some(
                (category) =>
                  String(category.id) === String(product.category_id)
              )

            if (!product || !categoryAvailable) {
              return (
                <div
                  key={productId}
                  className="bg-cream border border-light-green rounded-xl p-5 flex items-center justify-between gap-4"
                >

                  <p className="text-secondary-green">
                    This product is no longer available.
                  </p>

                  <button
                    type="button"
                    onClick={() => removeFromWishlist(productId)}
                    className="bg-red-100 text-red-600 rounded-lg p-3 cursor-pointer"
                    aria-label="Remove unavailable product"
                  >
                    <Trash2 size={20} />
                  </button>

                </div>
              )
            }

            const image =
              product.images?.find((img) => img.is_primary) ||
              product.images?.[0]

            const inStock =
              Number(product.stock_quantity) > 0

            const hasDiscount =
              product.discounted_price != null &&
              product.discounted_price !== '' &&
              Number(product.discounted_price) >= 0 &&
              Number(product.discounted_price) <
                Number(product.price)

            const price = hasDiscount
              ? product.discounted_price
              : product.price

            return (
              <div
                key={productId}
                className="bg-cream border border-light-green rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row gap-5 sm:items-center"
              >

                {/* Product image */}
                <Link
                  to={`/shop/${encodeURIComponent(product.id)}`}
                  className="relative w-28 h-28 sm:w-36 sm:h-36 bg-light-green rounded-xl overflow-hidden shrink-0"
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

                {/* Product details */}
                <div className="flex-1">

                  <p className="text-sm text-secondary-green mb-1">
                    {getCategoryName(product.category_id)}
                  </p>

                  <Link
                    to={`/shop/${encodeURIComponent(product.id)}`}
                    className="hover:text-secondary-green transition"
                  >
                    <h2 className="text-xl font-bold">
                      {product.name}
                    </h2>
                  </Link>

                  <div className="flex items-center gap-3 mt-3">

                    <span className="text-xl font-bold">
                      {formatPrice(price)}
                    </span>

                    {hasDiscount && (
                      <span className="text-sm text-secondary-green line-through">
                        {formatPrice(product.price)}
                      </span>
                    )}

                  </div>

                  <div className="mt-3">

                    {inStock ? (
                      <span className="bg-green-100 text-green-700 text-xs px-3 py-1 rounded-full">
                        In Stock
                      </span>
                    ) : (
                      <span className="bg-red-100 text-red-700 text-xs px-3 py-1 rounded-full">
                        Out of Stock
                      </span>
                    )}

                  </div>

                </div>

                {/* Actions */}
                <div className="flex sm:flex-col gap-3 sm:items-end">

                  <button
                    type="button"
                    onClick={() =>
                      removeFromWishlist(product.id)
                    }
                    title="Remove from wishlist"
                    aria-label={`Remove ${product.name} from wishlist`}
                    className="bg-red-100 text-red-600 hover:bg-red-200 p-3 rounded-lg transition cursor-pointer"
                  >

                    <Trash2 size={20} />

                  </button>

                 <button
  type="button"
  disabled={
    !cartReady ||
    !inStock ||
    getCartQuantity(product.id) >=
      Number(product.stock_quantity)
  }
  onClick={() => addToCart(product, 1)}
  className="flex items-center justify-center gap-2 px-5 py-3 rounded-lg font-medium bg-primary-green text-white hover:bg-secondary-green transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
>

  <ShoppingCart size={18} />

  {!inStock
    ? 'Out of Stock'
    : getCartQuantity(product.id) >=
        Number(product.stock_quantity)
      ? 'Stock Limit Reached'
      : getCartQuantity(product.id) > 0
        ? 'Add More'
        : 'Add to Cart'}

</button>

                </div>

              </div>
            )
          })}

        </div>
      )}

    </div>
  )
}

export default Wishlist