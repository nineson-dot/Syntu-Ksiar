import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useWishlist } from '../../context/WishlistContext.js'
import { useCart } from '../../context/CartContext.js'

import {
  Sprout,
  Search,
  ShoppingCart,
  Heart,
  PackageOpen,
  AlertCircle,
  CheckCircle2,
  X,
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

function hasDiscount(product) {
  return (
    product.discounted_price != null &&
    product.discounted_price !== '' &&
    Number(product.discounted_price) >= 0 &&
    Number(product.discounted_price) < Number(product.price)
  )
}

function getProductPrice(product) {
  return hasDiscount(product)
    ? Number(product.discounted_price)
    : Number(product.price)
}

function Shop() {
  const { addToCart, getCartQuantity, cartReady, isItemBusy } = useCart()
  const { isWishlisted, toggleWishlist, wishlistReady } = useWishlist()
  const [products, setProducts] = useState([])
  const [categories, setCategories] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [cartFeedback, setCartFeedback] = useState(null)
  const [sortBy, setSortBy] = useState('latest')

  const [searchParams, setSearchParams] = useSearchParams()

  const search = searchParams.get('q') || ''
  const selectedCategory = searchParams.get('category') || ''

  // Load products and categories
  useEffect(() => {
    let cancelled = false

    async function loadShop() {
      try {
        setLoading(true)
        setError('')

        const [productData, categoryData] = await Promise.all([
          productService.listProducts(),
          categoryService.listCategories(),
        ])

        if (cancelled) return

        setProducts(
          productData.filter((product) => product.is_active === true)
        )

        setCategories(
          categoryData.filter((category) => category.is_active === true)
        )
      } catch (err) {
        if (!cancelled) {
          setError(err.message || 'Unable to load products.')
        }
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }

    loadShop()

    return () => {
      cancelled = true
    }
  }, [])

  // Get category name
  const getCategoryName = (categoryId) => {
    return (
      categories.find(
        (category) => String(category.id) === String(categoryId)
      )?.name || 'Plants & Flowers'
    )
  }

  // Update category filter
  const handleCategoryChange = (categoryId) => {
    const params = new URLSearchParams(searchParams)

    if (categoryId) {
      params.set('category', String(categoryId))
    } else {
      params.delete('category')
    }

    setSearchParams(params)
  }

  // Update search
  const handleSearchChange = (value) => {
    const params = new URLSearchParams(searchParams)

    if (value) {
      params.set('q', value)
    } else {
      params.delete('q')
    }

    setSearchParams(params, { replace: true })
  }

  // Filter and sort products
  const filteredProducts = useMemo(() => {
    let result = [...products]

    const activeCategoryIds = new Set(
      categories.map((category) => String(category.id))
    )

    result = result.filter(
      (product) =>
        !product.category_id ||
        activeCategoryIds.has(String(product.category_id))
    )

    if (selectedCategory) {
      result = result.filter(
        (product) =>
          String(product.category_id) === selectedCategory
      )
    }

    if (search.trim()) {
      const query = search.toLowerCase().trim()

      result = result.filter((product) =>
        [
          product.name,
          product.short_description,
          product.description,
        ].some((value) =>
          String(value || '').toLowerCase().includes(query)
        )
      )
    }

    if (sortBy === 'price-low') {
      result.sort(
        (a, b) => getProductPrice(a) - getProductPrice(b)
      )
    }

    if (sortBy === 'price-high') {
      result.sort(
        (a, b) => getProductPrice(b) - getProductPrice(a)
      )
    }

    if (sortBy === 'name') {
      result.sort((a, b) => a.name.localeCompare(b.name))
    }

    if (sortBy === 'latest') {
      result.sort(
        (a, b) =>
          new Date(b.created_at || 0) -
          new Date(a.created_at || 0)
      )
    }

    return result
  }, [products, categories, selectedCategory, search, sortBy])

  const clearFilters = () => {
    setSearchParams({})
    setSortBy('latest')
  }

  const handleAddToCart = async (product) => {
    setCartFeedback(null)
    try {
      await addToCart(product, 1)
      setCartFeedback({
        type: 'success',
        message: `Added "${product.name}" to your cart.`,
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
    <div className="max-w-screen-2xl mx-auto text-primary-green">

      {/* Page heading */}
      <div className="mb-8">
        <h1 className="text-3xl md:text-4xl font-bold">
          Explore Our Plants & Flowers
        </h1>

        <p className="mt-2 text-secondary-green">
          Discover beautiful plants and flowers for your home.
        </p>
      </div>

      {/* Category filters */}
      <div className="flex flex-wrap gap-3 mb-8">

        <button
          onClick={() => handleCategoryChange('')}
          className={`px-5 py-2.5 rounded-full border transition cursor-pointer ${
            !selectedCategory
              ? 'bg-primary-green text-white border-primary-green'
              : 'bg-cream border-light-green hover:bg-light-green'
          }`}
        >
          All Products
        </button>

        {categories.map((category) => (
          <button
            key={category.id}
            onClick={() => handleCategoryChange(category.id)}
            className={`px-5 py-2.5 rounded-full border transition cursor-pointer ${
              selectedCategory === String(category.id)
                ? 'bg-primary-green text-white border-primary-green'
                : 'bg-cream border-light-green hover:bg-light-green'
            }`}
          >
            {category.name}
          </button>
        ))}

      </div>

      {/* Search and sorting */}
      <div className="flex flex-col md:flex-row gap-4 mb-6">

        <div className="relative flex-1">
          <Search
            size={20}
            className="absolute left-4 top-1/2 -translate-y-1/2 text-secondary-green"
          />

          <input
            type="search"
            value={search}
            onChange={(event) =>
              handleSearchChange(event.target.value)
            }
            placeholder="Search plants and flowers..."
            className="w-full bg-cream border border-light-green rounded-lg pl-12 pr-4 py-3 outline-none focus:border-primary-green"
          />
        </div>

        <select
          value={sortBy}
          onChange={(event) => setSortBy(event.target.value)}
          className="bg-cream border border-light-green rounded-lg px-4 py-3 outline-none"
        >
          <option value="latest">Latest Products</option>
          <option value="price-low">Price: Low to High</option>
          <option value="price-high">Price: High to Low</option>
          <option value="name">Name: A to Z</option>
        </select>

        <button
          onClick={clearFilters}
          className="bg-cream border border-light-green px-5 py-3 rounded-lg hover:bg-light-green transition cursor-pointer"
        >
          Clear Filters
        </button>

      </div>

      {/* Loading state */}
      {loading && (
        <div className="py-20 text-center">

          <Sprout
            size={45}
            className="mx-auto animate-pulse mb-4"
          />

          <p className="text-secondary-green">
            Loading plants and flowers...
          </p>

        </div>
      )}

      {/* Error state */}
      {!loading && error && (
        <div className="bg-cream border border-light-green rounded-xl p-8 text-center">

          <AlertCircle
            size={35}
            className="mx-auto mb-3 text-red-500"
          />

          <p>{error}</p>

        </div>
      )}

      {/* Cart action feedback */}
      {cartFeedback && (
        <div
          role={cartFeedback.type === 'error' ? 'alert' : 'status'}
          className={`mb-5 rounded-xl border p-4 flex flex-wrap items-center justify-between gap-3 text-sm font-medium ${
            cartFeedback.type === 'error'
              ? 'bg-red-50 border-red-200 text-red-700'
              : 'bg-light-green border-light-green text-primary-green'
          }`}
        >
          <span className="flex items-center gap-2">
            {cartFeedback.type === 'error' ? (
              <AlertCircle size={18} />
            ) : (
              <CheckCircle2 size={18} />
            )}
            {cartFeedback.message}
          </span>
          <div className="flex items-center gap-3">
            {cartFeedback.type === 'success' && (
              <Link
                to="/cart"
                className="underline font-semibold text-primary-green"
              >
                View Cart
              </Link>
            )}
            <button
              type="button"
              onClick={() => setCartFeedback(null)}
              aria-label="Dismiss notification"
              className="cursor-pointer"
            >
              <X size={16} />
            </button>
          </div>
        </div>
      )}

      {/* Products */}
      {!loading && !error && (
        <>
          <p className="mb-5 text-sm text-secondary-green">
            Showing {filteredProducts.length} products
          </p>

          {/* Empty state */}
          {filteredProducts.length === 0 && (
            <div className="bg-cream border border-light-green rounded-xl py-20 text-center">

              <PackageOpen
                size={50}
                className="mx-auto mb-4 text-secondary-green"
              />

              <h2 className="text-xl font-bold">
                No products found
              </h2>

              <p className="text-secondary-green mt-2">
                Try selecting another category or changing your search.
              </p>

            </div>
          )}

          {/* Product grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-6">

            {filteredProducts.map((product) => {
              const image =
                product.images?.find((img) => img.is_primary) ||
                product.images?.[0]

              const inStock = Number(product.stock_quantity) > 0
              const discounted = hasDiscount(product)

              const discountPercentage = discounted
                ? Math.round(
                    ((Number(product.price) -
                      Number(product.discounted_price)) /
                      Number(product.price)) *
                      100
                  )
                : 0

              return (
                <div
                  key={product.id}
                  className="group bg-cream border border-light-green rounded-2xl overflow-hidden hover:shadow-lg transition flex flex-col"
                >

                  {/* Product image */}
                  <div className="relative aspect-square bg-light-green overflow-hidden">

                    <div className="absolute inset-0 flex items-center justify-center">
                      <Sprout
                        size={65}
                        className="text-secondary-green"
                      />
                    </div>

                    <Link
  to={`/shop/${encodeURIComponent(product.id)}`}
  aria-label={`View ${product.name}`}
  className="absolute inset-0 block"
>
  {image?.image_url && (
    <img
      key={image.image_url}
      src={image.image_url}
      alt={image.alt_text || product.name}
      loading="lazy"
      onError={(event) => {
        event.currentTarget.style.display = 'none'
      }}
      className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
    />
  )}
</Link>

                    {/* Discount badge */}
                    {discounted && (
                      <span className="absolute top-3 left-3 bg-primary-green text-white text-xs font-semibold px-3 py-1.5 rounded-full">
                        {discountPercentage}% OFF
                      </span>
                    )}

                    {/* Wishlist button - connect later */}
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
                        ? `Remove ${product.name} from wishlist`
                        : `Add ${product.name} to wishlist`
                    }
                    aria-pressed={isWishlisted(product.id)}
                    className="absolute top-3 right-3 bg-cream p-2.5 rounded-full shadow-sm hover:scale-110 transition cursor-pointer disabled:opacity-50"
                    >

                    <Heart
                        size={20}
                        className={
                        isWishlisted(product.id)
                            ? 'fill-red-500 text-red-500'
                            : 'text-primary-green'
                        }
                    />

                    </button>

                  </div>

                  {/* Product information */}
                  <div className="p-5 flex flex-col flex-1">

                    <p className="text-xs text-secondary-green mb-2">
                      {getCategoryName(product.category_id)}
                    </p>

                    <Link
  to={`/shop/${encodeURIComponent(product.id)}`}
  className="block mb-2 hover:text-secondary-green transition"
>
  <h2 className="text-lg font-bold">
    {product.name}
  </h2>
</Link>

                    <p className="text-sm text-secondary-green line-clamp-2 mb-3">
                      {product.short_description ||
                        product.description ||
                        ''}
                    </p>

                    {/* Price */}
                    <div className="flex items-center gap-2 mb-3">

                      <span className="text-xl font-bold">
                        {formatPrice(getProductPrice(product))}
                      </span>

                      {discounted && (
                        <span className="text-sm text-secondary-green line-through">
                          {formatPrice(product.price)}
                        </span>
                      )}

                    </div>

                    {/* Stock status */}
                    <div className="mb-4">

                      {inStock ? (
                        <span className="text-xs bg-green-100 text-green-700 px-3 py-1 rounded-full">
                          In Stock
                        </span>
                      ) : (
                        <span className="text-xs bg-red-100 text-red-700 px-3 py-1 rounded-full">
                          Out of Stock
                        </span>
                      )}

                    </div>

                    {/* Add to cart */}
                   <button
  type="button"
  disabled={
    !cartReady ||
    !inStock ||
    isItemBusy(product.id) ||
    getCartQuantity(product.id) >=
      Number(product.stock_quantity)
  }
  onClick={() => handleAddToCart(product)}
  className="mt-auto w-full flex items-center justify-center gap-2 py-3 rounded-lg font-semibold bg-primary-green text-white hover:bg-secondary-green transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
>

  <ShoppingCart size={18} />

  {isItemBusy(product.id)
    ? 'Adding...'
    : !inStock
      ? 'Out of Stock'
      : getCartQuantity(product.id) >=
          Number(product.stock_quantity)
        ? 'Stock Limit Reached'
        : getCartQuantity(product.id) > 0
          ? `Add More (${getCartQuantity(product.id)} in cart)`
          : 'Add to Cart'}

</button>

                  </div>

                </div>
              )
            })}

          </div>
        </>
      )}

    </div>
  )
}

export default Shop