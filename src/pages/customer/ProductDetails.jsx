import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useWishlist } from '../../context/WishlistContext.js'
import { useCart } from '../../context/CartContext.js'

import {
  ArrowLeft,
  Sprout,
  Heart,
  ShoppingCart,
  Minus,
  Plus,
  Truck,
  PackageOpen,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react'

import { productService } from '../../services/productService.js'
import { categoryService } from '../../services/categoryService.js'

function formatPrice(price) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(Number(price))
}

function ProductDetails() {
  const { addToCart, getCartQuantity, cartReady, isItemBusy } = useCart()
  const { isWishlisted, toggleWishlist, wishlistReady } = useWishlist()
  const { productId } = useParams()
  const [product, setProduct] = useState(null)
  const [categoryName, setCategoryName] = useState('')
  const [selectedImage, setSelectedImage] = useState(0)
  const [quantity, setQuantity] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [cartFeedback, setCartFeedback] = useState(null)

  // Load selected product
  useEffect(() => {
    let cancelled = false

    async function loadProduct() {
      try {
        setLoading(true)
        setError('')
        setProduct(null)
        setSelectedImage(0)
        setQuantity(1)

        const [products, categories] = await Promise.all([
          productService.listProducts(),
          categoryService.listCategories(),
        ])

        if (cancelled) return

        const selectedProduct = products.find(
          (item) =>
            String(item.id) === String(productId) &&
            item.is_active === true
        )

        if (!selectedProduct) {
          return
        }

        const category = categories.find(
          (item) =>
            String(item.id) === String(selectedProduct.category_id) &&
            item.is_active === true
        )

        if (selectedProduct.category_id && !category) {
          return
        }

        setProduct(selectedProduct)

        setCategoryName(
          category?.name || 'Plants & Flowers'
        )

        const images = (selectedProduct.images || []).filter(
          (image) => image.image_url
        )

        const primaryImageIndex = images.findIndex(
          (image) => image.is_primary
        )

        setSelectedImage(
          primaryImageIndex >= 0 ? primaryImageIndex : 0
        )
      } catch (err) {
        if (!cancelled) {
          setError(err.message || 'Unable to load product details.')
        }
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }

    loadProduct()

    return () => {
      cancelled = true
    }
  }, [productId])

  // Loading state
  if (loading) {
    return (
      <div className="py-24 text-center text-primary-green">

        <Sprout
          size={48}
          className="mx-auto animate-pulse mb-4"
        />

        <p className="text-secondary-green">
          Loading product details...
        </p>

      </div>
    )
  }

  // Error state
  if (error) {
    return (
      <div className="py-20 text-center text-primary-green">

        <AlertCircle
          size={45}
          className="mx-auto mb-4 text-red-500"
        />

        <p>{error}</p>

        <Link
          to="/shop"
          className="inline-block mt-5 bg-primary-green text-white px-5 py-3 rounded-lg"
        >
          Back to Shop
        </Link>

      </div>
    )
  }

  // Product not found
  if (!product) {
    return (
      <div className="py-20 text-center text-primary-green">

        <PackageOpen
          size={50}
          className="mx-auto mb-4 text-secondary-green"
        />

        <h1 className="text-2xl font-bold">
          Product Not Found
        </h1>

        <p className="mt-2 text-secondary-green">
          This product may no longer be available.
        </p>

        <Link
          to="/shop"
          className="inline-block mt-6 bg-primary-green text-white px-6 py-3 rounded-lg"
        >
          Back to Shop
        </Link>

      </div>
    )
  }

  const images = (product.images || []).filter(
    (image) => image.image_url
  )

  const currentImage = images[selectedImage]

  const stockQuantity = Math.max(
    0,
    Math.floor(Number(product.stock_quantity) || 0)
  )

  const inStock = stockQuantity > 0

  const hasDiscount =
    product.discounted_price != null &&
    product.discounted_price !== '' &&
    Number(product.discounted_price) >= 0 &&
    Number(product.discounted_price) < Number(product.price)

  const sellingPrice = hasDiscount
    ? Number(product.discounted_price)
    : Number(product.price)

  const discountPercentage = hasDiscount
    ? Math.round(
        ((Number(product.price) - sellingPrice) /
          Number(product.price)) *
          100
      )
    : 0

  const increaseQuantity = () => {
    setQuantity((previous) =>
      Math.min(previous + 1, stockQuantity)
    )
  }

  const decreaseQuantity = () => {
    setQuantity((previous) =>
      Math.max(previous - 1, 1)
    )
  }

  const handleAddToCart = async () => {
    setCartFeedback(null)
    try {
      await addToCart(product, quantity)
      setCartFeedback({
        type: 'success',
        message: `Added ${quantity} × "${product.name}" to your cart.`,
      })
    } catch (err) {
      setCartFeedback({
        type: 'error',
        message:
          err instanceof Error ? err.message : 'Unable to add item to cart.',
      })
    }
  }

  return (
    <div className="max-w-screen-xl mx-auto text-primary-green">

      {/* Back to shop */}
      <Link
        to="/shop"
        className="inline-flex items-center gap-2 mb-6 text-secondary-green hover:text-primary-green transition"
      >
        <ArrowLeft size={20} />
        Back to Shop
      </Link>

      {/* Main product section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-12">

        {/* Product images */}
        <div>

          {/* Main image */}
          <div className="relative aspect-square bg-light-green rounded-2xl overflow-hidden border border-light-green">

            <div className="absolute inset-0 flex items-center justify-center">

              <Sprout
                size={90}
                className="text-secondary-green"
              />

            </div>

            {currentImage && (
              <img
                key={currentImage.image_url}
                src={currentImage.image_url}
                alt={currentImage.alt_text || product.name}
                onError={(event) => {
                  event.currentTarget.style.display = 'none'
                }}
                className="absolute inset-0 w-full h-full object-cover"
              />
            )}

            {hasDiscount && (
              <span className="absolute top-4 left-4 bg-primary-green text-white px-4 py-2 rounded-full text-sm font-semibold">
                {discountPercentage}% OFF
              </span>
            )}

          </div>

          {/* Additional product images */}
          {images.length > 1 && (
            <div className="grid grid-cols-5 gap-3 mt-4">

              {images.map((image, index) => (
                <button
                  key={image.id || index}
                  type="button"
                  onClick={() => setSelectedImage(index)}
                  aria-label={`View product image ${index + 1}`}
                  aria-pressed={selectedImage === index}
                  className={`aspect-square rounded-lg overflow-hidden border-2 cursor-pointer transition ${
                    selectedImage === index
                      ? 'border-primary-green'
                      : 'border-light-green hover:border-secondary-green'
                  }`}
                >

                  <img
                    src={image.image_url}
                    alt={image.alt_text || product.name}
                    className="w-full h-full object-cover"
                  />

                </button>
              ))}

            </div>
          )}

        </div>

        {/* Product information */}
        <div className="bg-cream rounded-2xl border border-light-green p-6 lg:p-8">

          <p className="text-sm text-secondary-green mb-2">
            {categoryName}
          </p>

          <h1 className="text-3xl lg:text-4xl font-bold mb-4">
            {product.name}
          </h1>

          {/* Product prices */}
          <div className="flex items-center flex-wrap gap-3 mb-5">

            <span className="text-3xl font-bold">
              {formatPrice(sellingPrice)}
            </span>

            {hasDiscount && (
              <>
                <span className="text-lg text-secondary-green line-through">
                  {formatPrice(product.price)}
                </span>

                <span className="bg-green-100 text-green-700 text-xs px-3 py-1.5 rounded-full font-semibold">
                  Save {discountPercentage}%
                </span>
              </>
            )}

          </div>

          {/* Stock status */}
          <div className="mb-6">

            {inStock ? (
              <span className="bg-green-100 text-green-700 rounded-full px-4 py-1.5 text-sm">
                In Stock
              </span>
            ) : (
              <span className="bg-red-100 text-red-700 rounded-full px-4 py-1.5 text-sm">
                Out of Stock
              </span>
            )}

          </div>

          {/* Short description */}
          {product.short_description && (
            <p className="text-secondary-green leading-relaxed mb-6">
              {product.short_description}
            </p>
          )}

        {getCartQuantity(product.id) > 0 && (
  <p className="text-sm text-secondary-green mb-4">
    {getCartQuantity(product.id)} item(s) already in your cart.

    <Link
      to="/cart"
      className="ml-2 underline font-semibold"
    >
      View Cart
    </Link>
  </p>
)}
          <div className="border-t border-light-green pt-6">

            {/* Quantity */}
            <h3 className="font-semibold mb-3">
              Quantity
            </h3>

            <div className="flex items-center gap-4 mb-5">

              <div className="inline-flex items-center border border-light-green rounded-lg overflow-hidden">

                <button
                  type="button"
                  onClick={decreaseQuantity}
                  disabled={!inStock || quantity <= 1}
                  aria-label="Decrease quantity"
                  className="p-3 hover:bg-light-green cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <Minus size={18} />
                </button>

                <span className="px-5 font-semibold">
                  {inStock ? quantity : 0}
                </span>

                <button
                  type="button"
                  onClick={increaseQuantity}
                  disabled={!inStock || quantity >= stockQuantity}
                  aria-label="Increase quantity"
                  className="p-3 hover:bg-light-green cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <Plus size={18} />
                </button>

              </div>

              {inStock && (
                <span className="text-sm text-secondary-green">
                  {stockQuantity} available
                </span>
              )}

            </div>

            {/* Total price */}
            {inStock && (
              <div className="flex items-center justify-between bg-beige rounded-lg p-4 mb-6">

                <span className="font-medium">
                  Total
                </span>

                <span className="text-xl font-bold">
                  {formatPrice(sellingPrice * quantity)}
                </span>

              </div>
            )}

            {/* Action buttons */}
            <div className="flex gap-3">

              <button
  type="button"
  disabled={
    !cartReady ||
    !inStock ||
    isItemBusy(product.id) ||
    getCartQuantity(product.id) + quantity >
      stockQuantity
  }
  onClick={handleAddToCart}
  className="flex-1 flex items-center justify-center gap-2 py-3.5 rounded-lg font-semibold bg-primary-green text-white hover:bg-secondary-green transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
>

  <ShoppingCart size={20} />

  {isItemBusy(product.id)
    ? 'Adding...'
    : !inStock
      ? 'Out of Stock'
      : getCartQuantity(product.id) + quantity >
          stockQuantity
        ? 'Stock Limit Reached'
        : 'Add to Cart'}

</button>

              <button
  type="button"
  disabled={!wishlistReady}
  onClick={() => toggleWishlist(product.id)}
  title={
    isWishlisted(product.id)
      ? 'Remove from Wishlist'
      : 'Add to Wishlist'
  }
  aria-label={
    isWishlisted(product.id)
      ? 'Remove from wishlist'
      : 'Add to wishlist'
  }
  aria-pressed={isWishlisted(product.id)}
  className="border border-primary-green rounded-lg px-5 hover:bg-light-green transition cursor-pointer disabled:opacity-50"
>

  <Heart
    size={23}
    className={
      isWishlisted(product.id)
        ? 'fill-red-500 text-red-500'
        : 'text-primary-green'
    }
  />

</button>

            </div>

            {cartFeedback && (
              <div
                role={cartFeedback.type === 'error' ? 'alert' : 'status'}
                className={`mt-4 rounded-lg border p-3 text-sm font-medium flex flex-wrap items-center justify-between gap-2 ${
                  cartFeedback.type === 'error'
                    ? 'bg-red-50 border-red-200 text-red-700'
                    : 'bg-light-green border-light-green text-primary-green'
                }`}
              >
                <span className="flex items-center gap-2">
                  {cartFeedback.type === 'error' ? (
                    <AlertCircle size={17} />
                  ) : (
                    <CheckCircle2 size={17} />
                  )}
                  {cartFeedback.message}
                </span>
                {cartFeedback.type === 'success' && (
                  <Link to="/cart" className="underline font-semibold">
                    View Cart
                  </Link>
                )}
              </div>
            )}

          </div>

          {/* Delivery information */}
          <div className="border-t border-light-green mt-7 pt-6">

            <div className="flex items-start gap-3">

              <Truck
                size={26}
                className="text-secondary-green shrink-0"
              />

              <div>

                <h3 className="font-semibold">
                  Delivery within Meghalaya
                </h3>

                <p className="text-sm text-secondary-green mt-1">
                  Delivery availability and charges depend on
                  your selected delivery area.
                </p>

              </div>

            </div>

            {cartFeedback && (
              <div
                role={cartFeedback.type === 'error' ? 'alert' : 'status'}
                className={`mt-4 rounded-lg border p-3 text-sm font-medium flex flex-wrap items-center justify-between gap-2 ${
                  cartFeedback.type === 'error'
                    ? 'bg-red-50 border-red-200 text-red-700'
                    : 'bg-light-green border-light-green text-primary-green'
                }`}
              >
                <span className="flex items-center gap-2">
                  {cartFeedback.type === 'error' ? (
                    <AlertCircle size={17} />
                  ) : (
                    <CheckCircle2 size={17} />
                  )}
                  {cartFeedback.message}
                </span>
                {cartFeedback.type === 'success' && (
                  <Link to="/cart" className="underline font-semibold">
                    View Cart
                  </Link>
                )}
              </div>
            )}

          </div>

        </div>

      </div>

      {/* Full product description */}
      <div className="bg-cream border border-light-green rounded-2xl p-6 lg:p-8 mt-8">

        <h2 className="text-xl font-bold mb-4">
          Product Description
        </h2>

        <p className="text-secondary-green leading-relaxed whitespace-pre-wrap">
          {product.description ||
            product.short_description ||
            'No additional description available.'}
        </p>

      </div>

    </div>
  )
}

export default ProductDetails