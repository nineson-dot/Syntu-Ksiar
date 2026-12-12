import { useEffect, useRef, useState } from 'react'
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  Eye,
  Package,
  CircleCheck,
  AlertTriangle,
  PackageX,
  Image,
  X,
  Star,
  ArrowLeft,
  ArrowRight,
  RefreshCw,
  CheckCircle2,
} from 'lucide-react'
import { productService } from '../../services/productService.js'
import { categoryService } from '../../services/categoryService.js'
import {
  formatCurrencyINR,
  generateSlug,
  validateImageFile,
} from '../../lib/imageUtils.js'

const MAX_IMAGES = 5

const emptyForm = {
  name: '',
  slug: '',
  slugManuallyEdited: false,
  category_id: '',
  short_description: '',
  description: '',
  price: '',
  discounted_price: '',
  sku: '',
  stock_quantity: '0',
  is_active: true,
  is_featured: false,
}

const inputStyle =
  'w-full border border-light-green rounded-lg px-4 py-3 bg-cream outline-none focus:border-primary-green'

function Products() {
  const [products, setProducts] = useState([])
  const [categories, setCategories] = useState([])
  const [loading, setLoading] = useState(true)
  const [pageError, setPageError] = useState('')
  const [pageSuccess, setPageSuccess] = useState('')

  const [search, setSearch] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [availabilityFilter, setAvailabilityFilter] = useState('all')
  const [sortBy, setSortBy] = useState('newest')

  const [showModal, setShowModal] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [form, setForm] = useState(emptyForm)
  const [gallery, setGallery] = useState([])
  const [removedImages, setRemovedImages] = useState([])
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)
  const [busyId, setBusyId] = useState(null)

  const [viewingProduct, setViewingProduct] = useState(null)
  const replaceInputRef = useRef(null)
  const [replaceIndex, setReplaceIndex] = useState(null)

  useEffect(() => {
    let active = true
    async function fetchCatalog() {
      try {
        const [productsData, categoriesData] = await Promise.all([
          productService.listProducts(),
          categoryService.listCategories(),
        ])
        if (active) {
          setProducts(productsData)
          setCategories(categoriesData)
          setPageError('')
        }
      } catch (err) {
        if (active) {
          setPageError(
            err instanceof Error ? err.message : 'Unable to load products.'
          )
        }
      } finally {
        if (active) setLoading(false)
      }
    }
    fetchCatalog()
    return () => {
      active = false
    }
  }, [])

  const revokeGalleryBlobs = (items) => {
    items.forEach((item) => {
      if (item.previewUrl && item.previewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(item.previewUrl)
      }
    })
  }

  const closeModal = () => {
    if (saving) return
    revokeGalleryBlobs(gallery)
    setShowModal(false)
    setForm(emptyForm)
    setGallery([])
    setRemovedImages([])
    setFormError('')
  }

  const updateField = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }))
  }

  const openAddModal = () => {
    setPageSuccess('')
    setEditingId(null)
    setForm({ ...emptyForm })
    setGallery([])
    setRemovedImages([])
    setFormError('')
    setShowModal(true)
  }

  const openEditModal = (product) => {
    setPageSuccess('')
    setEditingId(product.id)
    setForm({
      name: product.name,
      slug: product.slug,
      slugManuallyEdited: false,
      category_id: product.category_id,
      short_description: product.short_description || '',
      description: product.description || '',
      price: String(product.price),
      discounted_price:
        product.discounted_price !== null &&
        product.discounted_price !== undefined
          ? String(product.discounted_price)
          : '',
      sku: product.sku || '',
      stock_quantity: String(product.stock_quantity ?? 0),
      is_active: product.is_active,
      is_featured: product.is_featured,
    })
    setGallery(
      (product.images || []).map((img) => ({
        key: img.id,
        id: img.id,
        image_url: img.image_url,
        storage_path: img.storage_path || '',
        previewUrl: img.image_url,
        alt_text: img.alt_text || product.name,
        is_primary: Boolean(img.is_primary),
        file: null,
      }))
    )
    setRemovedImages([])
    setFormError('')
    setShowModal(true)
  }

  const handleAddImages = (event) => {
    const files = Array.from(event.target.files || [])
    event.target.value = ''
    if (files.length === 0) return

    if (gallery.length + files.length > MAX_IMAGES) {
      setFormError(`You can upload a maximum of ${MAX_IMAGES} images per product.`)
      return
    }

    for (const file of files) {
      const validationError = validateImageFile(file)
      if (validationError) {
        setFormError(validationError)
        return
      }
    }

    setFormError('')
    setGallery((prev) => {
      const hasPrimary = prev.some((item) => item.is_primary)
      const additions = files.map((file, idx) => ({
        key: crypto.randomUUID(),
        id: null,
        image_url: '',
        storage_path: '',
        previewUrl: URL.createObjectURL(file),
        alt_text: form.name || file.name,
        is_primary: !hasPrimary && idx === 0,
        file,
      }))
      return [...prev, ...additions]
    })
  }

  const triggerReplaceImage = (index) => {
    setReplaceIndex(index)
    replaceInputRef.current?.click()
  }

  const handleReplaceImageFile = (event) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file || replaceIndex === null) return

    const validationError = validateImageFile(file)
    if (validationError) {
      setFormError(validationError)
      setReplaceIndex(null)
      return
    }

    const target = gallery[replaceIndex]
    if (!target) {
      setReplaceIndex(null)
      return
    }

    if (target.id) {
      setRemovedImages((prev) => [
        ...prev,
        { id: target.id, storage_path: target.storage_path },
      ])
    } else if (target.previewUrl?.startsWith('blob:')) {
      URL.revokeObjectURL(target.previewUrl)
    }

    setFormError('')
    setGallery((prev) =>
      prev.map((item, idx) =>
        idx === replaceIndex
          ? {
              key: crypto.randomUUID(),
              id: null,
              image_url: '',
              storage_path: '',
              previewUrl: URL.createObjectURL(file),
              alt_text: item.alt_text || form.name,
              is_primary: item.is_primary,
              file,
            }
          : item
      )
    )
    setReplaceIndex(null)
  }

  const handleRemoveImage = (index) => {
    const target = gallery[index]
    if (!target) return

    if (target.id) {
      setRemovedImages((prev) => [
        ...prev,
        { id: target.id, storage_path: target.storage_path },
      ])
    } else if (target.previewUrl?.startsWith('blob:')) {
      URL.revokeObjectURL(target.previewUrl)
    }

    setGallery((prev) => {
      const remaining = prev.filter((_, idx) => idx !== index)
      if (remaining.length > 0 && !remaining.some((item) => item.is_primary)) {
        remaining[0] = { ...remaining[0], is_primary: true }
      }
      return remaining
    })
  }

  const handleSetPrimary = (index) => {
    setGallery((prev) =>
      prev.map((item, idx) => ({
        ...item,
        is_primary: idx === index,
      }))
    )
  }

  const handleMoveImage = (index, direction) => {
    const nextIndex = index + direction
    if (nextIndex < 0 || nextIndex >= gallery.length) return
    setGallery((prev) => {
      const copy = [...prev]
      const [moved] = copy.splice(index, 1)
      copy.splice(nextIndex, 0, moved)
      return copy
    })
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (saving) return

    const name = form.name.trim()
    const slug = generateSlug(form.slugManuallyEdited ? form.slug : name)
    const price = Number(form.price)
    const hasDiscount = form.discounted_price.trim() !== ''
    const discountedPrice = hasDiscount ? Number(form.discounted_price) : null
    const stockQuantity = Number(form.stock_quantity)
    const sku = form.sku.trim()

    if (!name || !slug) {
      setFormError('Please enter a valid product name.')
      return
    }
    if (!form.category_id) {
      setFormError('Please select a category.')
      return
    }
    if (form.price === '' || !Number.isFinite(price) || price <= 0) {
      setFormError('Price must be greater than zero.')
      return
    }
    if (
      discountedPrice !== null &&
      (!Number.isFinite(discountedPrice) ||
        discountedPrice <= 0 ||
        discountedPrice >= price)
    ) {
      setFormError(
        'Discounted price must be greater than zero and lower than the regular price.'
      )
      return
    }
    if (
      form.stock_quantity === '' ||
      !Number.isInteger(stockQuantity) ||
      stockQuantity < 0
    ) {
      setFormError('Stock quantity must be a non-negative whole number.')
      return
    }

    const duplicateSlug = products.some(
      (p) => p.slug === slug && p.id !== editingId
    )
    if (duplicateSlug) {
      setFormError('A product with this slug already exists.')
      return
    }

    if (sku) {
      const duplicateSku = products.some(
        (p) =>
          p.sku &&
          p.sku.trim().toLowerCase() === sku.toLowerCase() &&
          p.id !== editingId
      )
      if (duplicateSku) {
        setFormError('A product with this SKU already exists.')
        return
      }
    }

    setSaving(true)
    setFormError('')
    setPageSuccess('')

    const payload = {
      name,
      slug,
      category_id: form.category_id,
      short_description: form.short_description,
      description: form.description,
      price,
      discounted_price: discountedPrice,
      sku,
      stock_quantity: stockQuantity,
      is_active: form.is_active,
      is_featured: form.is_featured,
    }

    try {
      if (editingId) {
        const updated = await productService.updateProduct(
          editingId,
          payload,
          gallery,
          removedImages
        )
        setProducts((prev) =>
          prev.map((p) => (p.id === editingId ? updated : p))
        )
        setPageSuccess(`Product "${updated.name}" updated successfully.`)
      } else {
        const created = await productService.createProduct(payload, gallery)
        setProducts((prev) => [created, ...prev])
        setPageSuccess(`Product "${created.name}" created successfully.`)
      }

      revokeGalleryBlobs(gallery)
      setShowModal(false)
      setForm(emptyForm)
      setGallery([])
      setRemovedImages([])
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Unable to save product.'
      )
    } finally {
      setSaving(false)
    }
  }

  const handleToggleStatus = async (product) => {
    setBusyId(product.id)
    setPageError('')
    try {
      const updated = await productService.toggleProductStatus(
        product.id,
        !product.is_active
      )
      setProducts((prev) =>
        prev.map((p) => (p.id === product.id ? updated : p))
      )
    } catch (err) {
      setPageError(
        err instanceof Error ? err.message : 'Unable to update status.'
      )
    } finally {
      setBusyId(null)
    }
  }

  const handleToggleFeatured = async (product) => {
    setBusyId(product.id)
    setPageError('')
    try {
      const updated = await productService.toggleProductFeatured(
        product.id,
        !product.is_featured
      )
      setProducts((prev) =>
        prev.map((p) => (p.id === product.id ? updated : p))
      )
    } catch (err) {
      setPageError(
        err instanceof Error ? err.message : 'Unable to update featured status.'
      )
    } finally {
      setBusyId(null)
    }
  }

  const handleDelete = async (product) => {
    if (
      !window.confirm(
        `Delete "${product.name}"? All product images will be permanently removed.`
      )
    ) {
      return
    }

    setBusyId(product.id)
    setPageError('')
    setPageSuccess('')
    try {
      const paths = (product.images || [])
        .map((img) => img.storage_path)
        .filter(Boolean)
      await productService.deleteProduct(product.id, paths)
      setProducts((prev) => prev.filter((p) => p.id !== product.id))
      if (viewingProduct?.id === product.id) {
        setViewingProduct(null)
      }
      setPageSuccess(`Product "${product.name}" deleted successfully.`)
    } catch (err) {
      setPageError(
        err instanceof Error ? err.message : 'Unable to delete product.'
      )
    } finally {
      setBusyId(null)
    }
  }

  const filteredProducts = products
    .filter((product) => {
      const q = search.trim().toLowerCase()
      const categoryName = product.category?.name || ''
      const matchesSearch =
        !q ||
        product.name.toLowerCase().includes(q) ||
        product.slug.toLowerCase().includes(q) ||
        (product.sku || '').toLowerCase().includes(q) ||
        categoryName.toLowerCase().includes(q) ||
        (product.short_description || '').toLowerCase().includes(q)

      const matchesCategory =
        categoryFilter === 'all' || product.category_id === categoryFilter

      const threshold = product.low_stock_threshold ?? 5
      const matchesAvailability =
        availabilityFilter === 'all' ||
        (availabilityFilter === 'active' && product.is_active) ||
        (availabilityFilter === 'inactive' && !product.is_active) ||
        (availabilityFilter === 'in_stock' && product.stock_quantity > 0) ||
        (availabilityFilter === 'low_stock' &&
          product.stock_quantity > 0 &&
          product.stock_quantity <= threshold) ||
        (availabilityFilter === 'out_of_stock' &&
          product.stock_quantity === 0) ||
        (availabilityFilter === 'featured' && product.is_featured)

      return matchesSearch && matchesCategory && matchesAvailability
    })
    .sort((a, b) => {
      if (sortBy === 'name') return a.name.localeCompare(b.name)
      if (sortBy === 'price_asc') {
        return (a.discounted_price ?? a.price) - (b.discounted_price ?? b.price)
      }
      if (sortBy === 'price_desc') {
        return (b.discounted_price ?? b.price) - (a.discounted_price ?? a.price)
      }
      if (sortBy === 'stock_asc') return a.stock_quantity - b.stock_quantity
      return new Date(b.created_at) - new Date(a.created_at)
    })

  const statistics = [
    { title: 'Total Products', value: products.length, Icon: Package },
    {
      title: 'Active Products',
      value: products.filter((p) => p.is_active).length,
      Icon: CircleCheck,
    },
    {
      title: 'Low Stock',
      value: products.filter(
        (p) =>
          p.stock_quantity > 0 &&
          p.stock_quantity <= (p.low_stock_threshold ?? 5)
      ).length,
      Icon: AlertTriangle,
    },
    {
      title: 'Out of Stock',
      value: products.filter((p) => p.stock_quantity === 0).length,
      Icon: PackageX,
    },
  ]

  return (
    <div className="space-y-6">
      {/* Page heading */}
      <div className="flex flex-wrap justify-between items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold text-primary-green">Products</h1>
          <p className="mt-2 text-secondary-green">
            Manage your plants, flowers, pricing, images and inventory.
          </p>
        </div>

        <button
          onClick={openAddModal}
          className="flex items-center gap-2 bg-primary-green text-cream px-5 py-3 rounded-lg hover:bg-secondary-green cursor-pointer"
        >
          <Plus size={20} />
          Add Product
        </button>
      </div>

      {/* Feedback alerts */}
      {pageError && (
        <div
          role="alert"
          className="bg-cream border border-primary-green/40 rounded-xl p-4 flex items-center justify-between gap-3 text-sm font-medium text-primary-green"
        >
          <span>{pageError}</span>
          <button
            type="button"
            onClick={() => setPageError('')}
            aria-label="Dismiss error"
            className="cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>
      )}

      {pageSuccess && (
        <div
          role="status"
          className="bg-light-green rounded-xl p-4 flex items-center justify-between gap-3 text-sm font-medium text-primary-green"
        >
          <span className="flex items-center gap-2">
            <CheckCircle2 size={18} />
            {pageSuccess}
          </span>
          <button
            type="button"
            onClick={() => setPageSuccess('')}
            aria-label="Dismiss message"
            className="cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>
      )}

      {/* Statistics cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
        {statistics.map(({ title, value, Icon }) => (
          <div
            key={title}
            className="bg-cream border border-light-green rounded-xl p-5 flex items-center justify-between"
          >
            <div>
              <p className="text-sm text-secondary-green">{title}</p>
              <h2 className="text-3xl font-bold mt-2">{value}</h2>
            </div>
            <div className="bg-light-green p-4 rounded-xl">
              <Icon size={25} />
            </div>
          </div>
        ))}
      </div>

      {/* Product table */}
      <div className="bg-cream border border-light-green rounded-xl p-5">
        {/* Search, filters & sort */}
        <div className="flex flex-wrap items-center gap-3 mb-6">
          <div className="relative flex-1 min-w-[200px]">
            <Search
              size={20}
              className="absolute left-3 top-3.5 text-secondary-green"
            />
            <input
              type="text"
              aria-label="Search products"
              placeholder="Search name, SKU, category..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className={`${inputStyle} pl-10`}
            />
          </div>

          <select
            aria-label="Filter by category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="border border-light-green rounded-lg px-4 py-3 bg-cream"
          >
            <option value="all">All Categories</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by availability"
            value={availabilityFilter}
            onChange={(e) => setAvailabilityFilter(e.target.value)}
            className="border border-light-green rounded-lg px-4 py-3 bg-cream"
          >
            <option value="all">All Availability</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
            <option value="in_stock">In Stock</option>
            <option value="low_stock">Low Stock</option>
            <option value="out_of_stock">Out of Stock</option>
            <option value="featured">Featured Only</option>
          </select>

          <select
            aria-label="Sort products"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="border border-light-green rounded-lg px-4 py-3 bg-cream"
          >
            <option value="newest">Sort: Newest</option>
            <option value="name">Sort: Name (A–Z)</option>
            <option value="price_asc">Sort: Price (Low–High)</option>
            <option value="price_desc">Sort: Price (High–Low)</option>
            <option value="stock_asc">Sort: Lowest Stock</option>
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-light-green">
              <tr>
                {[
                  'No.',
                  'Image',
                  'Product',
                  'Category',
                  'Price',
                  'Stock',
                  'Featured',
                  'Status',
                  'Actions',
                ].map((heading) => (
                  <th key={heading} className="p-4 whitespace-nowrap">
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td
                    colSpan={9}
                    className="text-center py-16 text-secondary-green"
                  >
                    Loading products...
                  </td>
                </tr>
              ) : filteredProducts.length === 0 ? (
                <tr>
                  <td
                    colSpan={9}
                    className="text-center py-16 text-secondary-green"
                  >
                    <Package size={42} className="mx-auto mb-3" />
                    <p className="font-semibold">No products found</p>
                    <p className="text-sm mt-2">
                      {products.length === 0
                        ? 'Click Add Product to create your first product.'
                        : 'Try changing your search or filters.'}
                    </p>
                  </td>
                </tr>
              ) : (
                filteredProducts.map((product, index) => {
                  const primaryImage = product.images?.[0]
                  const threshold = product.low_stock_threshold ?? 5

                  return (
                    <tr
                      key={product.id}
                      className="border-b border-light-green hover:bg-beige"
                    >
                      <td className="p-4">{index + 1}</td>

                      <td className="p-4">
                        {primaryImage?.image_url ? (
                          <img
                            src={primaryImage.image_url}
                            alt={primaryImage.alt_text || product.name}
                            className="w-16 h-16 rounded-lg object-cover"
                          />
                        ) : (
                          <div className="w-16 h-16 bg-light-green rounded-lg flex items-center justify-center">
                            <Image size={24} />
                          </div>
                        )}
                      </td>

                      <td className="p-4">
                        <p className="font-semibold">{product.name}</p>
                        <p className="text-xs text-secondary-green">
                          {product.slug}
                          {product.sku ? ` • SKU: ${product.sku}` : ''}
                        </p>
                      </td>

                      <td className="p-4">
                        {product.category?.name || 'Uncategorized'}
                      </td>

                      <td className="p-4 whitespace-nowrap">
                        {product.discounted_price ? (
                          <div>
                            <p className="font-semibold">
                              {formatCurrencyINR(product.discounted_price)}
                            </p>
                            <p className="text-xs text-secondary-green line-through">
                              {formatCurrencyINR(product.price)}
                            </p>
                          </div>
                        ) : (
                          <p className="font-semibold">
                            {formatCurrencyINR(product.price)}
                          </p>
                        )}
                      </td>

                      <td className="p-4">
                        <p className="font-semibold">
                          {product.stock_quantity}
                        </p>
                        <p className="text-xs text-secondary-green">
                          {product.stock_quantity === 0
                            ? 'Out of stock'
                            : product.stock_quantity <= threshold
                              ? 'Low stock'
                              : 'In stock'}
                        </p>
                      </td>

                      <td className="p-4">
                        <button
                          disabled={busyId === product.id}
                          onClick={() => handleToggleFeatured(product)}
                          title={
                            product.is_featured
                              ? 'Remove from featured'
                              : 'Mark as featured'
                          }
                          aria-label={
                            product.is_featured
                              ? 'Remove from featured'
                              : 'Mark as featured'
                          }
                          className={`p-2 rounded-lg cursor-pointer disabled:opacity-50 ${
                            product.is_featured
                              ? 'bg-primary-green text-cream'
                              : 'bg-beige border border-light-green text-secondary-green'
                          }`}
                        >
                          <Star
                            size={16}
                            fill={product.is_featured ? 'currentColor' : 'none'}
                          />
                        </button>
                      </td>

                      <td className="p-4">
                        <button
                          disabled={busyId === product.id}
                          onClick={() => handleToggleStatus(product)}
                          className={`px-3 py-1 rounded-full text-sm cursor-pointer disabled:opacity-50 ${
                            product.is_active
                              ? 'bg-light-green text-primary-green'
                              : 'bg-beige border border-light-green text-secondary-green'
                          }`}
                        >
                          {product.is_active ? 'Active' : 'Inactive'}
                        </button>
                      </td>

                      <td className="p-4">
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => setViewingProduct(product)}
                            title="View product details"
                            aria-label="View product details"
                            className="p-2 bg-beige border border-light-green rounded-lg cursor-pointer"
                          >
                            <Eye size={17} />
                          </button>

                          <button
                            onClick={() => openEditModal(product)}
                            title="Edit product"
                            aria-label="Edit product"
                            className="p-2 bg-light-green rounded-lg cursor-pointer"
                          >
                            <Pencil size={17} />
                          </button>

                          <button
                            disabled={busyId === product.id}
                            onClick={() => handleDelete(product)}
                            title="Delete product"
                            aria-label="Delete product"
                            className="p-2 bg-beige border border-light-green rounded-lg cursor-pointer disabled:opacity-50"
                          >
                            <Trash2 size={17} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>

        <p className="text-sm text-secondary-green mt-5">
          Showing {filteredProducts.length} of {products.length} products
        </p>
      </div>

      {/* Product Details Modal */}
      {viewingProduct && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="product-details-title"
            className="bg-cream w-full max-w-2xl rounded-2xl shadow-xl p-6 max-h-[90vh] overflow-y-auto space-y-5"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2
                  id="product-details-title"
                  className="text-2xl font-bold text-primary-green"
                >
                  {viewingProduct.name}
                </h2>
                <p className="text-sm text-secondary-green mt-1">
                  {viewingProduct.category?.name || 'Uncategorized'} • Slug:{' '}
                  {viewingProduct.slug}
                  {viewingProduct.sku ? ` • SKU: ${viewingProduct.sku}` : ''}
                </p>
              </div>
              <button
                onClick={() => setViewingProduct(null)}
                aria-label="Close details"
                className="cursor-pointer"
              >
                <X size={24} />
              </button>
            </div>

            {/* Gallery preview */}
            {viewingProduct.images?.length > 0 ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {viewingProduct.images.map((img) => (
                  <div key={img.id} className="relative">
                    <img
                      src={img.image_url}
                      alt={img.alt_text || viewingProduct.name}
                      className="w-full h-36 object-cover rounded-xl border border-light-green"
                    />
                    {img.is_primary && (
                      <span className="absolute top-2 left-2 bg-primary-green text-cream text-xs px-2 py-0.5 rounded-full">
                        Primary
                      </span>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <div className="h-32 rounded-xl bg-light-green flex items-center justify-center text-secondary-green gap-2">
                <Image size={24} />
                <span>No product images uploaded</span>
              </div>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
              <div className="bg-beige rounded-lg p-3">
                <p className="text-secondary-green">Price</p>
                <p className="font-bold mt-1">
                  {formatCurrencyINR(viewingProduct.price)}
                </p>
              </div>
              <div className="bg-beige rounded-lg p-3">
                <p className="text-secondary-green">Discounted</p>
                <p className="font-bold mt-1">
                  {viewingProduct.discounted_price
                    ? formatCurrencyINR(viewingProduct.discounted_price)
                    : '—'}
                </p>
              </div>
              <div className="bg-beige rounded-lg p-3">
                <p className="text-secondary-green">Stock</p>
                <p className="font-bold mt-1">{viewingProduct.stock_quantity}</p>
              </div>
              <div className="bg-beige rounded-lg p-3">
                <p className="text-secondary-green">Status</p>
                <p className="font-bold mt-1">
                  {viewingProduct.is_active ? 'Active' : 'Inactive'}
                  {viewingProduct.is_featured ? ' • Featured' : ''}
                </p>
              </div>
            </div>

            {viewingProduct.short_description && (
              <div>
                <h3 className="font-semibold text-sm text-secondary-green">
                  Short Description
                </h3>
                <p className="mt-1">{viewingProduct.short_description}</p>
              </div>
            )}

            <div>
              <h3 className="font-semibold text-sm text-secondary-green">
                Full Description
              </h3>
              <p className="mt-1 whitespace-pre-line">
                {viewingProduct.description || '—'}
              </p>
            </div>

            <div className="pt-3 border-t border-light-green text-xs text-secondary-green flex flex-wrap justify-between gap-2">
              <span>
                Created:{' '}
                {new Date(viewingProduct.created_at).toLocaleString('en-IN')}
              </span>
              <span>
                Updated:{' '}
                {new Date(viewingProduct.updated_at).toLocaleString('en-IN')}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Add and Edit Product Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="product-modal-title"
            className="bg-cream w-full max-w-3xl rounded-2xl shadow-xl p-6 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between mb-6">
              <h2 id="product-modal-title" className="text-2xl font-bold">
                {editingId !== null ? 'Edit Product' : 'Add Product'}
              </h2>
              <button
                disabled={saving}
                onClick={closeModal}
                aria-label="Close form"
                className="cursor-pointer"
              >
                <X size={24} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-6">
              {/* Section 1: Basic Details */}
              <div className="space-y-4">
                <h3 className="text-sm font-bold uppercase tracking-wider text-secondary-green">
                  Basic Information
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="product-name"
                      className="block font-semibold mb-2"
                    >
                      Product Name *
                    </label>
                    <input
                      id="product-name"
                      type="text"
                      required
                      maxLength={150}
                      placeholder="e.g. Monstera Deliciosa"
                      value={form.name}
                      onChange={(e) => {
                        const nextName = e.target.value
                        setForm((prev) => ({
                          ...prev,
                          name: nextName,
                          slug: prev.slugManuallyEdited
                            ? prev.slug
                            : generateSlug(nextName),
                        }))
                      }}
                      disabled={saving}
                      className={inputStyle}
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="product-slug"
                      className="block font-semibold mb-2"
                    >
                      Slug
                    </label>
                    <input
                      id="product-slug"
                      type="text"
                      maxLength={160}
                      placeholder="monstera-deliciosa"
                      value={form.slug}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          slug: generateSlug(e.target.value),
                          slugManuallyEdited: true,
                        }))
                      }
                      disabled={saving}
                      className={inputStyle}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="product-category"
                      className="block font-semibold mb-2"
                    >
                      Category *
                    </label>
                    <select
                      id="product-category"
                      required
                      value={form.category_id}
                      onChange={(e) =>
                        updateField('category_id', e.target.value)
                      }
                      disabled={saving}
                      className={inputStyle}
                    >
                      <option value="">Select Category</option>
                      {categories.map((category) => (
                        <option key={category.id} value={category.id}>
                          {category.name}
                          {!category.is_active ? ' (Inactive)' : ''}
                        </option>
                      ))}
                    </select>
                    {categories.length === 0 && (
                      <p className="text-sm text-secondary-green mt-2">
                        Please create a category before adding a product.
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="product-sku"
                      className="block font-semibold mb-2"
                    >
                      SKU (Optional)
                    </label>
                    <input
                      id="product-sku"
                      type="text"
                      maxLength={64}
                      placeholder="e.g. SK-MON-001"
                      value={form.sku}
                      onChange={(e) => updateField('sku', e.target.value)}
                      disabled={saving}
                      className={inputStyle}
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="product-short-desc"
                    className="block font-semibold mb-2"
                  >
                    Short Description
                  </label>
                  <input
                    id="product-short-desc"
                    type="text"
                    maxLength={240}
                    placeholder="Brief one-line highlight for cards and listings"
                    value={form.short_description}
                    onChange={(e) =>
                      updateField('short_description', e.target.value)
                    }
                    disabled={saving}
                    className={inputStyle}
                  />
                </div>

                <div>
                  <label
                    htmlFor="product-description"
                    className="block font-semibold mb-2"
                  >
                    Full Description
                  </label>
                  <textarea
                    id="product-description"
                    rows={4}
                    placeholder="Care instructions, pot size, sunlight needs..."
                    value={form.description}
                    onChange={(e) => updateField('description', e.target.value)}
                    disabled={saving}
                    className={inputStyle}
                  />
                </div>
              </div>

              {/* Section 2: Pricing & Inventory */}
              <div className="space-y-4 pt-4 border-t border-light-green">
                <h3 className="text-sm font-bold uppercase tracking-wider text-secondary-green">
                  Pricing &amp; Inventory
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label
                      htmlFor="product-price"
                      className="block font-semibold mb-2"
                    >
                      Price (₹) *
                    </label>
                    <input
                      id="product-price"
                      type="number"
                      min="0.01"
                      step="0.01"
                      required
                      placeholder="499"
                      value={form.price}
                      onChange={(e) => updateField('price', e.target.value)}
                      disabled={saving}
                      className={inputStyle}
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="product-discount-price"
                      className="block font-semibold mb-2"
                    >
                      Discounted Price (₹)
                    </label>
                    <input
                      id="product-discount-price"
                      type="number"
                      min="0.01"
                      step="0.01"
                      placeholder="Optional"
                      value={form.discounted_price}
                      onChange={(e) =>
                        updateField('discounted_price', e.target.value)
                      }
                      disabled={saving}
                      className={inputStyle}
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="product-stock"
                      className="block font-semibold mb-2"
                    >
                      Stock Quantity *
                    </label>
                    <input
                      id="product-stock"
                      type="number"
                      min="0"
                      step="1"
                      required
                      placeholder="25"
                      value={form.stock_quantity}
                      onChange={(e) =>
                        updateField('stock_quantity', e.target.value)
                      }
                      disabled={saving}
                      className={inputStyle}
                    />
                  </div>
                </div>

                <div className="flex flex-wrap gap-6 pt-1">
                  <label className="flex items-center gap-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.is_active}
                      onChange={(e) =>
                        updateField('is_active', e.target.checked)
                      }
                      disabled={saving}
                      className="toggle border-primary-green bg-light-green"
                    />
                    <span>Active / Available</span>
                  </label>

                  <label className="flex items-center gap-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.is_featured}
                      onChange={(e) =>
                        updateField('is_featured', e.target.checked)
                      }
                      disabled={saving}
                      className="toggle border-primary-green bg-light-green"
                    />
                    <span>Featured Product</span>
                  </label>
                </div>
              </div>

              {/* Section 3: Product Image Gallery */}
              <div className="space-y-4 pt-4 border-t border-light-green">
                <h3 className="text-sm font-bold uppercase tracking-wider text-secondary-green">
                  Product Images ({gallery.length}/{MAX_IMAGES})
                </h3>

                {/* Hidden file input for single-image replacement */}
                <input
                  ref={replaceInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleReplaceImageFile}
                  className="hidden"
                />

                {gallery.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                    {gallery.map((item, index) => (
                      <div
                        key={item.key}
                        className={`rounded-xl border p-2.5 bg-beige space-y-2 ${
                          item.is_primary
                            ? 'border-primary-green ring-1 ring-primary-green'
                            : 'border-light-green'
                        }`}
                      >
                        <div className="relative">
                          <img
                            src={item.previewUrl}
                            alt={item.alt_text || `Product preview ${index + 1}`}
                            className="w-full h-32 object-cover rounded-lg"
                          />
                          {item.is_primary && (
                            <span className="absolute top-1.5 left-1.5 bg-primary-green text-cream text-xs px-2 py-0.5 rounded-full font-semibold">
                              Primary
                            </span>
                          )}
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() => handleRemoveImage(index)}
                            aria-label={`Remove image ${index + 1}`}
                            className="absolute top-1.5 right-1.5 bg-primary-green text-cream rounded-full p-1 cursor-pointer"
                          >
                            <X size={14} />
                          </button>
                        </div>

                        <div className="flex items-center justify-between gap-1">
                          <button
                            type="button"
                            disabled={saving || item.is_primary}
                            onClick={() => handleSetPrimary(index)}
                            title="Set as primary image"
                            className="flex items-center gap-1 text-xs px-2 py-1 rounded bg-light-green text-primary-green cursor-pointer disabled:opacity-50"
                          >
                            <Star
                              size={12}
                              fill={item.is_primary ? 'currentColor' : 'none'}
                            />
                            {item.is_primary ? 'Main' : 'Set Main'}
                          </button>

                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              disabled={saving}
                              onClick={() => triggerReplaceImage(index)}
                              title="Replace image"
                              aria-label={`Replace image ${index + 1}`}
                              className="p-1.5 rounded bg-cream border border-light-green cursor-pointer"
                            >
                              <RefreshCw size={12} />
                            </button>
                            <button
                              type="button"
                              disabled={saving || index === 0}
                              onClick={() => handleMoveImage(index, -1)}
                              title="Move left"
                              aria-label="Move image earlier"
                              className="p-1.5 rounded bg-cream border border-light-green cursor-pointer disabled:opacity-40"
                            >
                              <ArrowLeft size={12} />
                            </button>
                            <button
                              type="button"
                              disabled={saving || index === gallery.length - 1}
                              onClick={() => handleMoveImage(index, 1)}
                              title="Move right"
                              aria-label="Move image later"
                              className="p-1.5 rounded bg-cream border border-light-green cursor-pointer disabled:opacity-40"
                            >
                              <ArrowRight size={12} />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <input
                  id="product-images"
                  type="file"
                  multiple
                  accept="image/jpeg,image/png,image/webp"
                  disabled={saving || gallery.length >= MAX_IMAGES}
                  onChange={handleAddImages}
                  className="file-input w-full bg-cream border-light-green"
                />

                <p className="text-sm text-secondary-green">
                  Upload up to {MAX_IMAGES} JPG, PNG, or WebP images (max 5 MB
                  each). Large images are automatically resized and compressed
                  before upload.
                </p>
              </div>

              {formError && (
                <p
                  role="alert"
                  className="bg-beige border border-primary-green/40 rounded-lg p-3 text-sm font-semibold text-primary-green"
                >
                  {formError}
                </p>
              )}

              <div className="flex justify-end gap-3 pt-4 border-t border-light-green">
                <button
                  type="button"
                  disabled={saving}
                  onClick={closeModal}
                  className="border border-light-green px-5 py-3 rounded-lg cursor-pointer"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={saving || categories.length === 0}
                  className="bg-primary-green text-cream px-5 py-3 rounded-lg cursor-pointer disabled:opacity-50"
                >
                  {saving
                    ? 'Saving & uploading...'
                    : editingId !== null
                      ? 'Update Product'
                      : 'Save Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

export default Products
