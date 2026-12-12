
import { useState } from 'react'

import {
  Plus,
  Search,
  Pencil,
  Trash2,
  Package,
  CircleCheck,
  AlertTriangle,
  PackageX,
  Image,
  X,
} from 'lucide-react'

const emptyForm = {
  name: '',
  category_id: '',
  description: '',
  price: '',
  stock: '',
  images: [],
  is_active: true,
}

const LOW_STOCK = 5

const formatPrice = (price) =>
  Number(price).toLocaleString('en-IN', {
    style: 'currency',
    currency: 'INR',
  })

const generateSlug = (name) =>
  name
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .replace(/[\s-]+/g, '-')
    .replace(/^-|-$/g, '')

function Products({ products, setProducts, categories }) {

  const [search, setSearch] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState('all')

  const [showModal, setShowModal] = useState(false)
  const [editingId, setEditingId] = useState(null)

  const [form, setForm] = useState(emptyForm)
  const [error, setError] = useState('')
  const [uploading, setUploading] = useState(false)

  // Update form field

  const updateField = (field, value) => {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }))
  }

  // Find category name

  const getCategoryName = (id) =>
    categories.find((category) => category.id === id)?.name
    || 'Uncategorized'

  // Open Add Product form

  const openAddModal = () => {
    setEditingId(null)
    setForm({ ...emptyForm, images: [] })
    setError('')
    setShowModal(true)
  }

  // Open Edit Product form

  const openEditModal = (product) => {
    setEditingId(product.id)

    setForm({
      name: product.name,
      category_id: product.category_id,
      description: product.description,
      price: product.price,
      stock: product.stock,
      images: [...product.images],
      is_active: product.is_active,
    })

    setError('')
    setShowModal(true)
  }

  // Upload multiple images

  const handleImages = async (event) => {

    const files = Array.from(event.target.files)

    event.target.value = ''

    if (files.length === 0) return

    if (form.images.length + files.length > 5) {
      setError('You can upload a maximum of 5 images.')
      return
    }

    const validTypes = [
      'image/jpeg',
      'image/png',
      'image/webp',
    ]

    if (files.some((file) => !validTypes.includes(file.type))) {
      setError('Please select JPG, PNG or WebP images.')
      return
    }

    if (files.some((file) => file.size > 2 * 1024 * 1024)) {
      setError('Each image must be smaller than 2 MB.')
      return
    }

    setUploading(true)
    setError('')

    try {

      const images = await Promise.all(
        files.map(
          (file) =>
            new Promise((resolve, reject) => {

              const reader = new FileReader()

              reader.onload = () => resolve(reader.result)
              reader.onerror = reject

              reader.readAsDataURL(file)

            })
        )
      )

      setForm((previous) => ({
        ...previous,
        images: [...previous.images, ...images],
      }))

    } catch {
      setError('Unable to read the selected images.')
    } finally {
      setUploading(false)
    }
  }

  // Remove product image

  const removeImage = (index) => {
    setForm((previous) => ({
      ...previous,
      images: previous.images.filter(
        (_, imageIndex) => imageIndex !== index
      ),
    }))
  }

  // Save or update product

  const handleSubmit = (event) => {

    event.preventDefault()

    if (uploading) return

    const name = form.name.trim()
    const slug = generateSlug(name)
    const price = Number(form.price)
    const stock = Number(form.stock)

    if (!name || !slug) {
      setError('Enter a valid product name.')
      return
    }

    if (!categories.some(
      (category) => category.id === form.category_id
    )) {
      setError('Please select a valid category.')
      return
    }

    if (
      form.price === '' ||
      !Number.isFinite(price) ||
      price <= 0
    ) {
      setError('Price must be greater than zero.')
      return
    }

    if (
      form.stock === '' ||
      !Number.isInteger(stock) ||
      stock < 0
    ) {
      setError('Stock must be a non-negative whole number.')
      return
    }

    const exists = products.some(
      (product) =>
        product.slug === slug &&
        product.id !== editingId
    )

    if (exists) {
      setError('A product with this name already exists.')
      return
    }

    const productData = {
      ...form,
      name,
      slug,
      price,
      stock,
      description: form.description.trim(),
    }

    if (editingId !== null) {

      setProducts((previous) =>
        previous.map((product) =>
          product.id === editingId
            ? { ...product, ...productData }
            : product
        )
      )

    } else {

      setProducts((previous) => [
        ...previous,
        {
          id: crypto.randomUUID(),
          ...productData,
        },
      ])

    }

    setShowModal(false)
    setError('')
  }

  // Delete product

  const handleDelete = (id) => {

    if (window.confirm('Are you sure you want to delete this product?')) {

      setProducts((previous) =>
        previous.filter((product) => product.id !== id)
      )

    }
  }

  // Toggle product status

  const toggleStatus = (id) => {

    setProducts((previous) =>
      previous.map((product) =>
        product.id === id
          ? {
              ...product,
              is_active: !product.is_active,
            }
          : product
      )
    )
  }

  // Search and filter products

  const filteredProducts = products.filter((product) => {

    const matchesSearch =
      product.name.toLowerCase().includes(search.toLowerCase()) ||
      getCategoryName(product.category_id)
        .toLowerCase()
        .includes(search.toLowerCase())

    const matchesCategory =
      categoryFilter === 'all' ||
      product.category_id === categoryFilter

    const matchesStatus =
      statusFilter === 'all' ||
      (statusFilter === 'active' && product.is_active) ||
      (statusFilter === 'inactive' && !product.is_active)

    return matchesSearch && matchesCategory && matchesStatus

  })

  // Product statistics

  const statistics = [
    {
      title: 'Total Products',
      value: products.length,
      Icon: Package,
    },
    {
      title: 'Active Products',
      value: products.filter((p) => p.is_active).length,
      Icon: CircleCheck,
    },
    {
      title: 'Low Stock',
      value: products.filter(
        (p) => p.stock > 0 && p.stock <= LOW_STOCK
      ).length,
      Icon: AlertTriangle,
    },
    {
      title: 'Out of Stock',
      value: products.filter((p) => p.stock === 0).length,
      Icon: PackageX,
    },
  ]

  const inputStyle =
    'w-full border border-light-green rounded-lg px-4 py-3 bg-cream outline-none focus:border-primary-green'

  return (

    <div className="space-y-6">

      {/* Page heading */}

      <div className="flex flex-wrap justify-between items-center gap-4">

        <div>

          <h1 className="text-3xl font-bold text-primary-green">
            Products
          </h1>

          <p className="mt-2 text-secondary-green">
            Manage your plants, flowers, prices and inventory.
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

      {/* Statistics cards */}

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">

        {statistics.map(({ title, value, Icon }) => (

          <div
            key={title}
            className="bg-cream border border-light-green rounded-xl p-5 flex items-center justify-between"
          >

            <div>

              <p className="text-sm text-secondary-green">
                {title}
              </p>

              <h2 className="text-3xl font-bold mt-2">
                {value}
              </h2>

            </div>

            <div className="bg-light-green p-4 rounded-xl">
              <Icon size={25} />
            </div>

          </div>

        ))}

      </div>

      {/* Product table */}

      <div className="bg-cream border border-light-green rounded-xl p-5">

        {/* Search and filters */}

        <div className="flex flex-wrap items-center gap-4 mb-6">

          <div className="relative flex-1 min-w-[200px]">

            <Search
              size={20}
              className="absolute left-3 top-3.5 text-secondary-green"
            />

            <input
              type="text"
              aria-label="Search products"
              placeholder="Search products..."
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
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="border border-light-green rounded-lg px-4 py-3 bg-cream"
          >
            <option value="all">All Status</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>

        </div>

        {/* Table */}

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
                  'Status',
                  'Actions',
                ].map((heading) => (

                  <th key={heading} className="p-4">
                    {heading}
                  </th>

                ))}

              </tr>

            </thead>

            <tbody>

              {filteredProducts.length === 0 ? (

                <tr>

                  <td
                    colSpan={8}
                    className="text-center py-16 text-secondary-green"
                  >

                    <Package
                      size={42}
                      className="mx-auto mb-3"
                    />

                    <p className="font-semibold">
                      No products found
                    </p>

                    <p className="text-sm mt-2">
                      {products.length === 0
                        ? 'Click Add Product to create your first product.'
                        : 'Try changing your search or filters.'}
                    </p>

                  </td>

                </tr>

              ) : (

                filteredProducts.map((product, index) => (

                  <tr
                    key={product.id}
                    className="border-b border-light-green hover:bg-beige"
                  >

                    <td className="p-4">{index + 1}</td>

                    {/* Product image */}

                    <td className="p-4">

                      {product.images.length > 0 ? (

                        <img
                          src={product.images[0]}
                          alt={product.name}
                          className="w-16 h-16 rounded-lg object-cover"
                        />

                      ) : (

                        <div className="w-16 h-16 bg-light-green rounded-lg flex items-center justify-center">
                          <Image size={24} />
                        </div>

                      )}

                    </td>

                    {/* Product name */}

                    <td className="p-4">

                      <p className="font-semibold">
                        {product.name}
                      </p>

                      <p className="text-xs text-secondary-green">
                        {product.slug}
                      </p>

                    </td>

                    <td className="p-4">
                      {getCategoryName(product.category_id)}
                    </td>

                    {/* Price */}

                    <td className="p-4 font-semibold whitespace-nowrap">
                      {formatPrice(product.price)}
                    </td>

                    {/* Stock */}

                    <td className="p-4">

                      <p className="font-semibold">
                        {product.stock}
                      </p>

                      <p className="text-xs text-secondary-green">

                        {product.stock === 0
                          ? 'Out of stock'
                          : product.stock <= LOW_STOCK
                            ? 'Low stock'
                            : 'In stock'}

                      </p>

                    </td>

                    {/* Status */}

                    <td className="p-4">

                      <button
                        onClick={() => toggleStatus(product.id)}
                        className={`px-3 py-1 rounded-full text-sm cursor-pointer ${
                          product.is_active
                            ? 'bg-light-green text-primary-green'
                            : 'bg-beige border border-light-green text-secondary-green'
                        }`}
                      >

                        {product.is_active
                          ? 'Active'
                          : 'Inactive'}

                      </button>

                    </td>

                    {/* Actions */}

                    <td className="p-4">

                      <div className="flex items-center gap-3">

                        <button
                          onClick={() => openEditModal(product)}
                          title="Edit product"
                          aria-label="Edit product"
                          className="p-2 bg-light-green rounded-lg cursor-pointer"
                        >
                          <Pencil size={17} />
                        </button>

                        <button
                          onClick={() => handleDelete(product.id)}
                          title="Delete product"
                          aria-label="Delete product"
                          className="p-2 bg-beige border border-light-green rounded-lg cursor-pointer"
                        >
                          <Trash2 size={17} />
                        </button>

                      </div>

                    </td>

                  </tr>

                ))

              )}

            </tbody>

          </table>

        </div>

        <p className="text-sm text-secondary-green mt-5">
          Showing {filteredProducts.length} of{' '}
          {products.length} products
        </p>

      </div>

      {/* Add and Edit Product Modal */}

      {showModal && (

        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">

          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="product-modal-title"
            className="bg-cream w-full max-w-2xl rounded-2xl shadow-xl p-6 max-h-[90vh] overflow-y-auto"
          >

            <div className="flex items-center justify-between mb-6">

              <h2
                id="product-modal-title"
                className="text-2xl font-bold"
              >
                {editingId !== null
                  ? 'Edit Product'
                  : 'Add Product'}
              </h2>

              <button
                disabled={uploading}
                onClick={() => setShowModal(false)}
                aria-label="Close form"
                className="cursor-pointer"
              >
                <X size={24} />
              </button>

            </div>

            <form
              onSubmit={handleSubmit}
              className="space-y-5"
            >

              {/* Product name */}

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
                  onChange={(e) => updateField('name', e.target.value)}
                  className={inputStyle}
                />

                <p className="text-sm text-secondary-green mt-2">
                  Slug: {generateSlug(form.name) || '—'}
                </p>

              </div>

              {/* Category selection */}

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

                  <p className="text-sm mt-2">
                    Please create a category before adding a product.
                  </p>

                )}

              </div>

              {/* Description */}

              <div>

                <label
                  htmlFor="product-description"
                  className="block font-semibold mb-2"
                >
                  Description
                </label>

                <textarea
                  id="product-description"
                  rows={4}
                  placeholder="Enter product description..."
                  value={form.description}
                  onChange={(e) =>
                    updateField('description', e.target.value)
                  }
                  className={inputStyle}
                />

              </div>

              {/* Price and stock */}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">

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
                    onChange={(e) =>
                      updateField('price', e.target.value)
                    }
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
                    value={form.stock}
                    onChange={(e) =>
                      updateField('stock', e.target.value)
                    }
                    className={inputStyle}
                  />

                </div>

              </div>

              {/* Image upload */}

              <div>

                <label
                  htmlFor="product-images"
                  className="block font-semibold mb-3"
                >
                  Product Images
                </label>

                <div className="flex flex-wrap gap-3 mb-4">

                  {form.images.map((image, index) => (

                    <div key={index} className="relative">

                      <img
                        src={image}
                        alt={`Product preview ${index + 1}`}
                        className="w-24 h-24 rounded-lg object-cover"
                      />

                      <button
                        type="button"
                        disabled={uploading}
                        onClick={() => removeImage(index)}
                        aria-label={`Remove image ${index + 1}`}
                        className="absolute top-1 right-1 bg-primary-green text-cream rounded-full p-1 cursor-pointer"
                      >
                        <X size={14} />
                      </button>

                    </div>

                  ))}

                </div>

                <input
                  id="product-images"
                  type="file"
                  multiple
                  accept="image/jpeg,image/png,image/webp"
                  disabled={uploading || form.images.length >= 5}
                  onChange={handleImages}
                  className="file-input w-full bg-cream border-light-green"
                />

                <p className="text-sm text-secondary-green mt-2">
                  {form.images.length}/5 images.
                  Maximum 2 MB per image.
                  The first image is the main product image.
                </p>

              </div>

              {/* Active status */}

              <div className="flex items-center gap-3">

                <input
                  id="product-active"
                  type="checkbox"
                  checked={form.is_active}
                  onChange={(e) =>
                    updateField('is_active', e.target.checked)
                  }
                  className="toggle border-primary-green bg-light-green"
                />

                <label htmlFor="product-active">
                  Active Product
                </label>

              </div>

              {/* Error message */}

              {error && (

                <p
                  role="alert"
                  className="bg-beige border border-light-green rounded-lg p-3 text-sm"
                >
                  {error}
                </p>

              )}

              {/* Buttons */}

              <div className="flex justify-end gap-3 pt-4">

                <button
                  type="button"
                  disabled={uploading}
                  onClick={() => setShowModal(false)}
                  className="border border-light-green px-5 py-3 rounded-lg cursor-pointer"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={uploading || categories.length === 0}
                  className="bg-primary-green text-cream px-5 py-3 rounded-lg cursor-pointer disabled:opacity-50"
                >
                  {uploading
                    ? 'Reading images...'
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
