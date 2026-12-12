
import { useState } from 'react'
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  Layers,
  CircleCheck,
  CircleMinus,
  Image,
  X,
} from 'lucide-react'

const emptyForm = {
  name: '',
  description: '',
  image: '',
  is_active: true,
}

function Categories() {

  const [categories, setCategories] = useState([])
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('all')
  const [showModal, setShowModal] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [form, setForm] = useState(emptyForm)
  const [error, setError] = useState('')
  const [uploading, setUploading] = useState(false)

  // Generate slug

  const generateSlug = (name) =>
    name
      .trim()
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\s-]/gu, '')
      .replace(/[\s-]+/g, '-')
      .replace(/^-|-$/g, '')

  // Open add form

  const openAddModal = () => {
    setForm({ ...emptyForm })
    setEditingId(null)
    setError('')
    setShowModal(true)
  }

  // Open edit form

  const openEditModal = (category) => {
    setForm({
      name: category.name,
      description: category.description,
      image: category.image,
      is_active: category.is_active,
    })

    setEditingId(category.id)
    setError('')
    setShowModal(true)
  }

  // Image upload and preview

  const handleImage = (event) => {
    const file = event.target.files[0]

    if (!file) return

    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setError('Please select a JPG, PNG or WebP image.')
      return
    }

    if (file.size > 2 * 1024 * 1024) {
      setError('Maximum image size is 2 MB.')
      return
    }

    setUploading(true)
    setError('')

    const reader = new FileReader()

    reader.onload = () => {
      setForm((previous) => ({
        ...previous,
        image: reader.result,
      }))
      setUploading(false)
    }

    reader.onerror = () => {
      setError('Unable to read the image.')
      setUploading(false)
    }

    reader.readAsDataURL(file)
  }

  // Add or update category

  const handleSubmit = (event) => {
    event.preventDefault()

    if (uploading) return

    const name = form.name.trim()
    const slug = generateSlug(name)

    if (!name || !slug) {
      setError('Please enter a valid category name.')
      return
    }

    const exists = categories.some(
      (category) =>
        category.slug === slug &&
        category.id !== editingId
    )

    if (exists) {
      setError('This category already exists.')
      return
    }

    const categoryData = {
      ...form,
      name,
      slug,
      description: form.description.trim(),
    }

    if (editingId !== null) {

      setCategories((previous) =>
        previous.map((category) =>
          category.id === editingId
            ? { ...category, ...categoryData }
            : category
        )
      )

    } else {

      setCategories((previous) => [
        ...previous,
        {
          id: crypto.randomUUID(),
          ...categoryData,
        },
      ])

    }

    setShowModal(false)
    setError('')
  }

  // Delete category

  const handleDelete = (id) => {
  const hasProducts = products.some(
    (product) => product.category_id === id
  )

  if (hasProducts) {
    window.alert(
      'This category contains products and cannot be deleted.'
    )
    return
  }

  if (window.confirm('Delete this category?')) {
    setCategories((previous) =>
      previous.filter((category) => category.id !== id)
    )
  }
}

  // Change category status

  const toggleStatus = (id) => {
    setCategories((previous) =>
      previous.map((category) =>
        category.id === id
          ? {
              ...category,
              is_active: !category.is_active,
            }
          : category
      )
    )
  }

  // Search and filter

  const filteredCategories = categories.filter((category) => {

    const matchesSearch = category.name
      .toLowerCase()
      .includes(search.toLowerCase())

    const matchesFilter =
      filter === 'all' ||
      (filter === 'active' && category.is_active) ||
      (filter === 'inactive' && !category.is_active)

    return matchesSearch && matchesFilter

  })

  // Statistics

  const activeCount = categories.filter(
    (category) => category.is_active
  ).length

  const statistics = [
    {
      title: 'Total Categories',
      value: categories.length,
      Icon: Layers,
    },
    {
      title: 'Active Categories',
      value: activeCount,
      Icon: CircleCheck,
    },
    {
      title: 'Inactive Categories',
      value: categories.length - activeCount,
      Icon: CircleMinus,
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
            Categories
          </h1>

          <p className="mt-2 text-secondary-green">
            Manage your plant and flower categories.
          </p>
        </div>

        <button
          onClick={openAddModal}
          className="flex items-center gap-2 bg-primary-green text-cream px-5 py-3 rounded-lg hover:bg-secondary-green cursor-pointer"
        >
          <Plus size={20} />
          Add Category
        </button>

      </div>

      {/* Statistics cards */}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">

        {statistics.map(({ title, value, Icon }) => (

          <div
            key={title}
            className="bg-cream border border-light-green rounded-xl p-5 flex items-center justify-between"
          >

            <div>
              <p className="text-secondary-green text-sm">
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

      {/* Category table */}

      <div className="bg-cream rounded-xl border border-light-green p-5">

        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">

          {/* Search */}

          <div className="relative w-full sm:w-80">

            <Search
              size={20}
              className="absolute left-3 top-3.5 text-secondary-green"
            />

            <input
              type="text"
              aria-label="Search categories"
              placeholder="Search categories..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className={`${inputStyle} pl-10`}
            />

          </div>

          {/* Status filter */}

          <select
            aria-label="Filter by status"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            className="border border-light-green rounded-lg px-4 py-3 bg-cream"
          >
            <option value="all">All Status</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>

        </div>

        <div className="overflow-x-auto">

          <table className="w-full text-left">

            <thead className="bg-light-green">
              <tr>
                <th className="p-4">No.</th>
                <th className="p-4">Image</th>
                <th className="p-4">Category</th>
                <th className="p-4">Description</th>
                <th className="p-4">Status</th>
                <th className="p-4">Actions</th>
              </tr>
            </thead>

            <tbody>

              {filteredCategories.length === 0 ? (

                <tr>
                  <td
                    colSpan={6}
                    className="text-center py-16 text-secondary-green"
                  >

                    <Layers
                      size={42}
                      className="mx-auto mb-3"
                    />

                    <p className="font-semibold">
                      No categories found
                    </p>

                    <p className="text-sm mt-2">
                      {categories.length === 0
                        ? 'Click Add Category to create your first category.'
                        : 'Try changing your search or filter.'}
                    </p>

                  </td>
                </tr>

              ) : (

                filteredCategories.map((category, index) => (

                  <tr
                    key={category.id}
                    className="border-b border-light-green hover:bg-beige"
                  >

                    <td className="p-4">
                      {index + 1}
                    </td>

                    <td className="p-4">

                      {category.image ? (

                        <img
                          src={category.image}
                          alt={category.name}
                          className="w-14 h-14 rounded-lg object-cover"
                        />

                      ) : (

                        <div className="w-14 h-14 bg-light-green rounded-lg flex items-center justify-center">
                          <Image size={24} />
                        </div>

                      )}

                    </td>

                    <td className="p-4">

                      <p className="font-semibold">
                        {category.name}
                      </p>

                      <p className="text-sm text-secondary-green">
                        {category.slug}
                      </p>

                    </td>

                    <td className="p-4 max-w-xs">
                      {category.description || '—'}
                    </td>

                    <td className="p-4">

                      <button
                        onClick={() => toggleStatus(category.id)}
                        className={`px-3 py-1 rounded-full text-sm cursor-pointer ${
                          category.is_active
                            ? 'bg-light-green text-primary-green'
                            : 'bg-beige text-secondary-green border border-light-green'
                        }`}
                      >

                        {category.is_active
                          ? 'Active'
                          : 'Inactive'}

                      </button>

                    </td>

                    <td className="p-4">

                      <div className="flex gap-3">

                        <button
                          onClick={() => openEditModal(category)}
                          title="Edit category"
                          aria-label="Edit category"
                          className="p-2 bg-light-green rounded-lg cursor-pointer"
                        >
                          <Pencil size={17} />
                        </button>

                        <button
                          onClick={() => handleDelete(category.id)}
                          title="Delete category"
                          aria-label="Delete category"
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
          Showing {filteredCategories.length} of{' '}
          {categories.length} categories
        </p>

      </div>

      {/* Add and Edit Modal */}

      {showModal && (

        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">

          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="modal-title"
            className="bg-cream rounded-2xl shadow-xl p-6 w-full max-w-lg max-h-[90vh] overflow-y-auto"
          >

            <div className="flex justify-between items-center mb-6">

              <h2 id="modal-title" className="text-2xl font-bold">
                {editingId !== null
                  ? 'Edit Category'
                  : 'Add Category'}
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

              {/* Category name */}

              <div>

                <label
                  htmlFor="category-name"
                  className="block font-semibold mb-2"
                >
                  Category Name *
                </label>

                <input
                  id="category-name"
                  type="text"
                  required
                  maxLength={100}
                  placeholder="e.g. Indoor Plants"
                  value={form.name}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      name: e.target.value,
                    })
                  }
                  className={inputStyle}
                />

                <p className="text-sm mt-2 text-secondary-green">
                  Slug: {generateSlug(form.name) || '—'}
                </p>

              </div>

              {/* Description */}

              <div>

                <label
                  htmlFor="category-description"
                  className="block font-semibold mb-2"
                >
                  Description
                </label>

                <textarea
                  id="category-description"
                  rows={3}
                  placeholder="Enter category description"
                  value={form.description}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      description: e.target.value,
                    })
                  }
                  className={inputStyle}
                />

              </div>

              {/* Category image */}

              <div>

                <label
                  htmlFor="category-image"
                  className="block font-semibold mb-2"
                >
                  Category Image
                </label>

                {form.image && (

                  <img
                    src={form.image}
                    alt="Category preview"
                    className="w-28 h-28 object-cover rounded-lg mb-3"
                  />

                )}

                <input
                  id="category-image"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleImage}
                  disabled={uploading}
                  className="file-input w-full bg-cream border-light-green"
                />

                <p className="text-sm text-secondary-green mt-2">
                  JPG, PNG or WebP. Maximum 2 MB.
                </p>

              </div>

              {/* Active status */}

              <div className="flex items-center gap-3">

                <input
                  id="category-active"
                  type="checkbox"
                  checked={form.is_active}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      is_active: e.target.checked,
                    })
                  }
                  className="toggle border-primary-green bg-light-green"
                />

                <label htmlFor="category-active">
                  Active Category
                </label>

              </div>

              {/* Error message */}

              {error && (
                <p role="alert" className="text-sm font-semibold text-primary-green">
                  {error}
                </p>
              )}

              {/* Form buttons */}

              <div className="flex justify-end gap-3 pt-4">

                <button
                  type="button"
                  disabled={uploading}
                  onClick={() => setShowModal(false)}
                  className="border border-light-green rounded-lg px-5 py-3 cursor-pointer"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={uploading}
                  className="bg-primary-green text-cream rounded-lg px-5 py-3 cursor-pointer disabled:opacity-50"
                >
                  {uploading
                    ? 'Reading image...'
                    : editingId !== null
                      ? 'Update Category'
                      : 'Save Category'}
                </button>

              </div>

            </form>

          </div>

        </div>

      )}

    </div>

  )
}

export default Categories
