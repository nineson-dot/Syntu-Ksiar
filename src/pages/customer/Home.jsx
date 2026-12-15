import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'

import {
  Sprout,
  ArrowRight,
  Truck,
  MapPin,
  CreditCard,
  ShoppingBag,
  Layers,
} from 'lucide-react'

import { productService } from '../../services/productService.js'
import { categoryService } from '../../services/categoryService.js'

// Homepage banner image
// We will add the actual image later.

const heroImage = ''

// Format Price

function formatPrice(price) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
  }).format(Number(price))
}

// Get Product Image

function getProductImage(product) {

  const images = product.images || []

  const primaryImage =
    images.find((image) => image.is_primary) ||
    images[0]

  return primaryImage?.image_url || ''
}

// Get Selling Price

function getSellingPrice(product) {

  const originalPrice = Number(product.price)

  const discountedPrice = Number(
    product.discounted_price
  )

  if (
    product.discounted_price !== null &&
    product.discounted_price !== undefined &&
    product.discounted_price !== '' &&
    Number.isFinite(discountedPrice) &&
    discountedPrice >= 0 &&
    discountedPrice < originalPrice
  ) {
    return discountedPrice
  }

  return originalPrice
}

// Reusable Product Card

function HomeProductCard({ product }) {

  const image = getProductImage(product)

  const originalPrice = Number(product.price)

  const sellingPrice = getSellingPrice(product)

  const hasDiscount =
    sellingPrice < originalPrice

  const discountPercentage =
    hasDiscount && originalPrice > 0
      ? Math.round(
          ((originalPrice - sellingPrice) /
            originalPrice) * 100
        )
      : 0

  const inStock =
    Number(product.stock_quantity) > 0

  return (
    <Link
      to={`/shop/${product.id}`}
      className="group block bg-cream border border-light-green rounded-2xl overflow-hidden hover:shadow-lg transition"
    >

      {/* Product Image */}

      <div className="relative aspect-square bg-light-green overflow-hidden">

        {image ? (

          <img
            src={image}
            alt={product.name}
            loading="lazy"
            className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
          />

        ) : (

          <div className="w-full h-full flex items-center justify-center">

            <Sprout
              size={65}
              className="text-secondary-green"
            />

          </div>

        )}

        {hasDiscount && (

          <span className="absolute top-3 left-3 bg-primary-green text-white text-xs font-semibold px-3 py-1.5 rounded-full">

            {discountPercentage}% OFF

          </span>

        )}

      </div>

      {/* Product Information */}

      <div className="p-5">

        <h3 className="font-semibold text-lg line-clamp-1">

          {product.name}

        </h3>

        {product.short_description && (

          <p className="text-sm text-secondary-green mt-2 line-clamp-2">

            {product.short_description}

          </p>

        )}

        <div className="flex flex-wrap items-center gap-2 mt-4">

          <span className="text-xl font-bold">

            {formatPrice(sellingPrice)}

          </span>

          {hasDiscount && (

            <span className="text-sm text-secondary-green line-through">

              {formatPrice(originalPrice)}

            </span>

          )}

        </div>

        <div className="flex justify-between items-center mt-4">

          <span
            className={`text-sm ${
              inStock
                ? 'text-green-700'
                : 'text-red-600'
            }`}
          >

            {inStock ? 'In Stock' : 'Out of Stock'}

          </span>

          <ArrowRight
            size={20}
            className="text-primary-green group-hover:translate-x-1 transition"
          />

        </div>

      </div>

    </Link>
  )
}

// Main Homepage Component

function Home() {

  const [products, setProducts] = useState([])

  const [categories, setCategories] = useState([])

  const [loading, setLoading] = useState(true)

  const [error, setError] = useState('')

  // Load Products and Categories

  useEffect(() => {

    let active = true

    async function loadHomeData() {

      try {

        const [productList, categoryList] =
          await Promise.all([

            productService.listProducts(),

            categoryService.listCategories(),

          ])

        if (!active) return

        const activeCategories =
          categoryList.filter(
            (category) => category.is_active === true
          )

        const activeCategoryIds = new Set(
          activeCategories.map(
            (category) => String(category.id)
          )
        )

        const activeProducts =
          productList.filter(
            (product) =>
              product.is_active === true &&
              activeCategoryIds.has(
                String(product.category_id)
              )
          )

        setProducts(activeProducts)

        setCategories(activeCategories)

      } catch (error) {

        if (active) {

          setError(
            error instanceof Error
              ? error.message
              : 'Unable to load products.'
          )

        }

      } finally {

        if (active) {

          setLoading(false)

        }

      }

    }

    loadHomeData()

    return () => {

      active = false

    }

  }, [])

  // Featured Products

  const featuredProducts = products
    .filter((product) => product.is_featured)
    .slice(0, 4)

  // Latest Products

  const latestProducts = [...products]
    .sort(
      (a, b) =>
        (Date.parse(b.created_at) || 0) -
        (Date.parse(a.created_at) || 0)
    )
    .slice(0, 8)

  return (

    <div className="space-y-16 pb-8">

      {/* ========================= */}
      {/* HERO SECTION */}
      {/* ========================= */}

      {/* HERO SECTION */}

<section className="rounded-3xl bg-primary-green text-cream">

  <div className="px-8 py-16 sm:px-14 lg:px-20 lg:py-24">

    <p className="flex items-center gap-2 text-light-green font-medium mb-5">

      <Sprout size={22} />

      Welcome to Syntu Ksiar

    </p>

    <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold leading-tight max-w-3xl">

      Bring Nature

      <span className="block text-light-green">

        Into Your Home.

      </span>

    </h1>

    <p className="mt-6 text-cream/80 text-lg leading-relaxed max-w-lg">

      Discover beautiful plants and flowers
      to brighten your home, garden and
      special occasions.

    </p>

    <div className="flex flex-wrap items-center gap-4 mt-9">

      <Link
        to="/shop"
        className="inline-flex items-center gap-3 bg-cream text-primary-green px-7 py-4 rounded-xl font-semibold hover:bg-light-green transition"
      >

        Shop Now

        <ArrowRight size={20} />

      </Link>

      <Link
        to="/shop"
        className="inline-flex items-center gap-2 border border-cream/50 text-cream px-7 py-4 rounded-xl font-semibold hover:bg-white/10 transition"
      >

        Explore Categories

      </Link>

    </div>

    <div className="flex items-center gap-2 mt-8 text-sm text-light-green">

      <MapPin size={18} />

      Delivering within Meghalaya

    </div>

  </div>

</section>
      {/* ========================= */}
      {/* SERVICE INFORMATION */}
      {/* ========================= */}

      <section className="grid grid-cols-1 sm:grid-cols-3 gap-5">

        {[

          {
            icon: Truck,
            title: 'Local Delivery',
            description: 'Delivery within Meghalaya',
          },

          {
            icon: Sprout,
            title: 'Plants & Flowers',
            description: 'Explore our collection',
          },

          {
            icon: CreditCard,
            title: 'UPI Payment',
            description: 'Our online payment method',
          },

        ].map(({ icon: Icon, title, description }) => (

          <div
            key={title}
            className="flex items-center gap-4 bg-cream border border-light-green rounded-2xl p-6"
          >

            <div className="bg-light-green p-4 rounded-xl shrink-0">

              <Icon size={28} />

            </div>

            <div>

              <h3 className="font-bold text-lg">

                {title}

              </h3>

              <p className="text-secondary-green text-sm mt-1">

                {description}

              </p>

            </div>

          </div>

        ))}

      </section>

      {/* Loading State */}

      {loading && (

        <div className="text-center py-12">

          <Sprout
            size={40}
            className="mx-auto animate-pulse text-secondary-green mb-4"
          />

          <p className="text-secondary-green">

            Loading our collection...

          </p>

        </div>

      )}

      {/* Error State */}

      {error && (

        <div
          role="alert"
          className="border border-red-200 bg-red-50 text-red-700 rounded-xl p-5"
        >

          {error}

        </div>

      )}

      {/* ========================= */}
      {/* SHOP BY CATEGORY */}
      {/* ========================= */}

      <section
        id="categories"
        className="scroll-mt-40"
      >

        <div className="flex flex-wrap items-end justify-between gap-4 mb-8">

          <div>

            <h2 className="text-3xl font-bold">

              Shop by Category

            </h2>

            <p className="text-secondary-green mt-2">

              Find the perfect addition to your space.

            </p>

          </div>

          <Link
            to="/shop"
            className="flex items-center gap-2 font-semibold hover:underline"
          >

            View All

            <ArrowRight size={19} />

          </Link>

        </div>

        {!loading && !error && categories.length === 0 && (

          <div className="bg-cream border border-light-green rounded-xl p-10 text-center">

            <Layers
              size={40}
              className="mx-auto text-secondary-green mb-3"
            />

            No categories available yet.

          </div>

        )}

        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-5">

          {categories.map((category) => {

            const categoryProducts =
              products.filter(
                (product) =>
                  String(product.category_id) ===
                  String(category.id)
              )

            const categoryImage =
              categoryProducts
                .map(getProductImage)
                .find(Boolean)

            return (

              <Link
                key={category.id}
                to={`/shop?category=${encodeURIComponent(category.id)}`}
                className="group bg-cream border border-light-green rounded-2xl overflow-hidden hover:shadow-md transition"
              >

                <div className="aspect-square bg-light-green overflow-hidden">

                  {categoryImage ? (

                    <img
                      src={categoryImage}
                      alt={category.name}
                      loading="lazy"
                      className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                    />

                  ) : (

                    <div className="w-full h-full flex items-center justify-center">

                      <Sprout
                        size={55}
                        className="text-secondary-green"
                      />

                    </div>

                  )}

                </div>

                <div className="p-4 text-center">

                  <h3 className="font-semibold">

                    {category.name}

                  </h3>

                  <p className="text-sm text-secondary-green mt-1">

                    {categoryProducts.length} products

                  </p>

                </div>

              </Link>

            )

          })}

        </div>

      </section>

      {/* ========================= */}
      {/* FEATURED PRODUCTS */}
      {/* ========================= */}

      {featuredProducts.length > 0 && (

        <section>

          <div className="flex flex-wrap justify-between items-end gap-4 mb-8">

            <div>

              <h2 className="text-3xl font-bold">

                Featured Products

              </h2>

              <p className="text-secondary-green mt-2">

                Explore our featured plants and flowers.

              </p>

            </div>

            <Link
              to="/shop"
              className="flex items-center gap-2 font-semibold hover:underline"
            >

              Explore More

              <ArrowRight size={19} />

            </Link>

          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">

            {featuredProducts.map((product) => (

              <HomeProductCard
                key={product.id}
                product={product}
              />

            ))}

          </div>

        </section>

      )}

      {/* ========================= */}
      {/* NEW ARRIVALS */}
      {/* ========================= */}

      <section>

        <div className="flex flex-wrap justify-between items-end gap-4 mb-8">

          <div>

            <h2 className="text-3xl font-bold">

              New Arrivals

            </h2>

            <p className="text-secondary-green mt-2">

              Discover the latest additions to our store.

            </p>

          </div>

          <Link
            to="/shop"
            className="flex items-center gap-2 font-semibold hover:underline"
          >

            View All Products

            <ArrowRight size={19} />

          </Link>

        </div>

        {!loading && !error && latestProducts.length === 0 && (

          <div className="bg-cream border border-light-green rounded-2xl text-center py-14">

            <ShoppingBag
              size={48}
              className="mx-auto text-secondary-green mb-4"
            />

            <h3 className="font-semibold text-lg">

              No Products Available

            </h3>

            <p className="text-secondary-green mt-2">

              Please check back later for new products.

            </p>

          </div>

        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">

          {latestProducts.map((product) => (

            <HomeProductCard
              key={product.id}
              product={product}
            />

          ))}

        </div>

      </section>

      {/* ========================= */}
      {/* DELIVERY BANNER */}
      {/* ========================= */}

      <section className="bg-light-green rounded-3xl px-8 py-14 text-center">

        <MapPin
          size={38}
          className="mx-auto mb-5"
        />

        <h2 className="text-3xl font-bold">

          Bringing Nature to Your Doorstep

        </h2>

        <p className="text-secondary-green mt-4 max-w-xl mx-auto">

          Shop plants and flowers from Syntu Ksiar
          with delivery within Meghalaya.

        </p>

        <Link
          to="/shop"
          className="inline-flex items-center gap-2 bg-primary-green text-white px-7 py-3.5 rounded-xl font-semibold mt-7 hover:bg-secondary-green transition"
        >

          Start Shopping

          <ArrowRight size={20} />

        </Link>

      </section>

    </div>

  )
}

export default Home