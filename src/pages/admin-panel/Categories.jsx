import { useEffect, useState } from 'react'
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
  CheckCircle2,
} from 'lucide-react'
import { categoryService } from '../../services/categoryService.js'
import { generateSlug, validateImageFile } from '../../lib/imageUtils.js'

const emptyForm = {
  name: '',
  slug: '',
  slugManuallyEdited: false,
  description: '',
  display_order: 0,
  is_active: true,
  existingImageUrl: '',
  existingImagePath: '',
  removeExistingImage: false,
  imageFile: null,
  imagePreview: '',
}

const inputStyle =
  'w-full border border-light-green rounded-lg px-4 py-3 bg-cream outline-none focus:border-primary-green'

function Categories() {
  const [categories, setCategories] = useState([])
  const [loading, setLoading] = useState(true)
  const [pageError, setPageError] = useState('')
  const [pageSuccess, setPageSuccess] = useState('')

  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('all')
  const [sortBy, setSortBy] = useState('order')

  const [showModal, setShowModal] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [form, setForm] = useState(emptyForm)
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)
  const [busyId, setBusyId] = useState(null)

  useEffect(() => {
    let active = true
    async function fetchCategories() {
      try {
        const data = await categoryService.listCategories()
        if (active) {
          setCategories(data)
          setPageError('')
        }
      } catch (err) {
        if (active) {
          setPageError(
            err instanceof Error ? err.message : 'Unable to load categories.'
          )
        }
      } finally {
        if (active) setLoading(false)
      }
    }
    fetchCategories()
    return () => {
      active = false
    }
  }, [])

  const revokePreview = (url) => {
    if (url && url.startsWith('blob:')) {
      URL.revokeObjectURL(url)
    }
  }

  const closeModal = () => {
    if (saving) return
    revokePreview(form.imagePreview)
    setShowModal(false)
    setForm(emptyForm)
    setFormError('')
  }

  const openAddModal = () => {
    setPageSuccess('')
    setEditingId(null)
    setForm({
      ...emptyForm,
      display_order: categories.length,
    })
    setFormError('')
    setShowModal(true)
  }

  const openEditModal = (category) => {
    setPageSuccess('')
    setEditingId(category.id)
    setForm({
      name: category.name,
      slug: category.slug,
      slugManuallyEdited: false,
      description: category.description || '',
      display_order: category.display_order ?? 0,
      is_active: category.is_active,
      existingImageUrl: category.image_url || '',
      existingImagePath: category.image_path || '',
      removeExistingImage: false,
      imageFile: null,
      imagePreview: category.image_url || '',
    })
    setFormError('')
    setShowModal(true)
  }

  const handleImageChange = (event) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return

    const validationError = validateImageFile(file)
    if (validationError) {
      setFormError(validationError)
      return
    }

    revokePreview(form.imagePreview)
    setFormError('')
    setForm((prev) => ({
      ...prev,
      imageFile: file,
      imagePreview: URL.createObjectURL(file),
      removeExistingImage: false,
    }))
  }

  const handleRemoveImage = () => {
    revokePreview(form.imagePreview)
    setForm((prev) => ({
      ...prev,
      imageFile: null,
      imagePreview: '',
      removeExistingImage: true,
    }))
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (saving) return

    const name = form.name.trim()
    const slug = generateSlug(form.slugManuallyEdited ? form.slug : name)
    const displayOrder = Number(form.display_order)

    if (!name || !slug) {
      setFormError('Please enter a valid category name.')
      return
    }

    if (!Number.isInteger(displayOrder) || displayOrder < 0) {
      setFormError('Display order must be a non-negative whole number.')
      return
    }

    const duplicateName = categories.some(
      (cat) =>
        cat.name.trim().toLowerCase() === name.toLowerCase() &&
        cat.id !== editingId
    )
    if (duplicateName) {
      setFormError('A category with this name already exists.')
      return
    }

    const duplicateSlug = categories.some(
      (cat) => cat.slug === slug && cat.id !== editingId
    )
    if (duplicateSlug) {
      setFormError('A category with this slug already exists.')
      return
    }

    setSaving(true)
    setFormError('')
    setPageSuccess('')

    try {
      if (editingId) {
        const updated = await categoryService.updateCategory(editingId, {
          name,
          slug,
          description: form.description,
          display_order: displayOrder,
          is_active: form.is_active,
          imageFile: form.imageFile,
          removeExistingImage: form.removeExistingImage,
          existingImagePath: form.existingImagePath,
          existingImageUrl: form.existingImageUrl,
        })

        setCategories((prev) =>
          prev.map((cat) => (cat.id === editingId ? updated : cat))
        )
        setPageSuccess(`Category "${updated.name}" updated successfully.`)
      } else {
        const created = await categoryService.createCategory({
          name,
          slug,
          description: form.description,
          display_order: displayOrder,
          is_active: form.is_active,
          imageFile: form.imageFile,
        })

        setCategories((prev) => [...prev, created])
        setPageSuccess(`Category "${created.name}" created successfully.`)
      }

      revokePreview(form.imagePreview)
      setShowModal(false)
      setForm(emptyForm)
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Unable to save category.'
      )
    } finally {
      setSaving(false)
    }
  }

  const handleToggleStatus = async (category) => {
    setBusyId(category.id)
    setPageError('')
    setPageSuccess('')
    try {
      const updated = await categoryService.toggleCategoryStatus(
        category.id,
        !category.is_active
      )
      setCategories((prev) =>
        prev.map((cat) => (cat.id === category.id ? updated : cat))
      )
    } catch (err) {
      setPageError(
        err instanceof Error ? err.message : 'Unable to update status.'
      )
    } finally {
      setBusyId(null)
    }
  }

  const handleDelete = async (category) => {
    if (category.product_count > 0) {
      setPageError(
        `Cannot delete "${category.name}" because it has ${category.product_count} product(s). Reassign or delete those products first.`
      )
      return
    }

    if (
      !window.confirm(
        `Delete category "${category.name}"? This action cannot be undone.`
      )
    ) {
      return
    }

    setBusyId(category.id)
    setPageError('')
    setPageSuccess('')
    try {
      await categoryService.deleteCategory(category.id, category.image_path)
      setCategories((prev) => prev.filter((cat) => cat.id !== category.id))
      setPageSuccess(`Category "${category.name}" deleted successfully.`)
    } catch (err) {
      setPageError(
        err instanceof Error ? err.message : 'Unable to delete category.'
      )
    } finally {
      setBusyId(null)
    }
  }

  const filteredCategories = categories
    .filter((category) => {
      const q = search.trim().toLowerCase()
      const matchesSearch =
        !q ||
        category.name.toLowerCase().includes(q) ||
        category.slug.toLowerCase().includes(q) ||
        (category.description || '').toLowerCase().includes(q)

      const matchesFilter =
        filter === 'all' ||
        (filter === 'active' && category.is_active) ||
        (filter === 'inactive' && !category.is_active)

      return matchesSearch && matchesFilter
    })
    .sort((a, b) => {
      if (sortBy === 'name') return a.name.localeCompare(b.name)
      if (sortBy === 'newest') {
        return new Date(b.created_at) - new Date(a.created_at)
      }
      if ((a.display_order ?? 0) !== (b.display_order ?? 0)) {
        return (a.display_order ?? 0) - (b.display_order ?? 0)
      }
      return a.name.localeCompare(b.name)
    })

  const activeCount = categories.filter((c) => c.is_active).length

  const statistics = [
    { title: 'Total Categories', value: categories.length, Icon: Layers },
    { title: 'Active Categories', value: activeCount, Icon: CircleCheck },
    {
      title: 'Inactive Categories',
      value: categories.length - activeCount,
      Icon: CircleMinus,
    },
  ]

  return (
    <div className="space-y-6">
      {/* Page heading */}
      <div className="flex flex-wrap justify-between items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold text-primary-green">Categories</h1>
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
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
        {statistics.map(({ title, value, Icon }) => (
          <div
            key={title}
            className="bg-cream border border-light-green rounded-xl p-5 flex items-center justify-between"
          >
            <div>
              <p className="text-secondary-green text-sm">{title}</p>
              <h2 className="text-3xl font-bold mt-2">{value}</h2>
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

          <div className="flex flex-wrap gap-3">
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

            <select
              aria-label="Sort categories"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="border border-light-green rounded-lg px-4 py-3 bg-cream"
            >
              <option value="order">Sort: Display Order</option>
              <option value="name">Sort: Name (A–Z)</option>
              <option value="newest">Sort: Newest</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-light-green">
              <tr>
                <th className="p-4">Order</th>
                <th className="p-4">Image</th>
                <th className="p-4">Category</th>
                <th className="p-4">Description</th>
                <th className="p-4">Products</th>
                <th className="p-4">Status</th>
                <th className="p-4">Actions</th>
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td
                    colSpan={7}
                    className="text-center py-16 text-secondary-green"
                  >
                    Loading categories...
                  </td>
                </tr>
              ) : filteredCategories.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="text-center py-16 text-secondary-green"
                  >
                    <Layers size={42} className="mx-auto mb-3" />
                    <p className="font-semibold">No categories found</p>
                    <p className="text-sm mt-2">
                      {categories.length === 0
                        ? 'Click Add Category to create your first category.'
                        : 'Try changing your search or filter.'}
                    </p>
                  </td>
                </tr>
              ) : (
                filteredCategories.map((category) => (
                  <tr
                    key={category.id}
                    className="border-b border-light-green hover:bg-beige"
                  >
                    <td className="p-4 font-semibold">
                      {category.display_order}
                    </td>

                    <td className="p-4">
                      {category.image_url ? (
                        <img
                          src={category.image_url}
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
                      <p className="font-semibold">{category.name}</p>
                      <p className="text-sm text-secondary-green">
                        {category.slug}
                      </p>
                    </td>

                    <td className="p-4 max-w-xs">
                      {category.description || '—'}
                    </td>

                    <td className="p-4 font-medium">
                      {category.product_count}
                    </td>

                    <td className="p-4">
                      <button
                        disabled={busyId === category.id}
                        onClick={() => handleToggleStatus(category)}
                        className={`px-3 py-1 rounded-full text-sm cursor-pointer disabled:opacity-50 ${
                          category.is_active
                            ? 'bg-light-green text-primary-green'
                            : 'bg-beige text-secondary-green border border-light-green'
                        }`}
                      >
                        {category.is_active ? 'Active' : 'Inactive'}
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
                          disabled={busyId === category.id}
                          onClick={() => handleDelete(category)}
                          title="Delete category"
                          aria-label="Delete category"
                          className="p-2 bg-beige border border-light-green rounded-lg cursor-pointer disabled:opacity-50"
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
          Showing {filteredCategories.length} of {categories.length} categories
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
                {editingId !== null ? 'Edit Category' : 'Add Category'}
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

            <form onSubmit={handleSubmit} className="space-y-5">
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

              {/* Slug & Display Order */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2">
                  <label
                    htmlFor="category-slug"
                    className="block font-semibold mb-2"
                  >
                    Slug
                  </label>
                  <input
                    id="category-slug"
                    type="text"
                    maxLength={120}
                    placeholder="indoor-plants"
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

                <div>
                  <label
                    htmlFor="category-order"
                    className="block font-semibold mb-2"
                  >
                    Display Order
                  </label>
                  <input
                    id="category-order"
                    type="number"
                    min="0"
                    step="1"
                    value={form.display_order}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        display_order: e.target.value,
                      }))
                    }
                    disabled={saving}
                    className={inputStyle}
                  />
                </div>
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
                    setForm((prev) => ({
                      ...prev,
                      description: e.target.value,
                    }))
                  }
                  disabled={saving}
                  className={inputStyle}
                />
              </div>

              {/* Category image */}
              <div>
                <label
                  htmlFor="category-image"
                  className="block font-semibold mb-2"
                >
                  Category Image (Optional)
                </label>

                {form.imagePreview && (
                  <div className="relative inline-block mb-3">
                    <img
                      src={form.imagePreview}
                      alt="Category preview"
                      className="w-28 h-28 object-cover rounded-lg border border-light-green"
                    />
                    <button
                      type="button"
                      disabled={saving}
                      onClick={handleRemoveImage}
                      aria-label="Remove category image"
                      className="absolute -top-2 -right-2 bg-primary-green text-cream rounded-full p-1 cursor-pointer"
                    >
                      <X size={14} />
                    </button>
                  </div>
                )}

                <input
                  id="category-image"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleImageChange}
                  disabled={saving}
                  className="file-input w-full bg-cream border-light-green"
                />

                <p className="text-sm text-secondary-green mt-2">
                  JPG, PNG or WebP (max 5 MB). Automatically compressed before
                  upload.
                </p>
              </div>

              {/* Active status */}
              <div className="flex items-center gap-3">
                <input
                  id="category-active"
                  type="checkbox"
                  checked={form.is_active}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      is_active: e.target.checked,
                    }))
                  }
                  disabled={saving}
                  className="toggle border-primary-green bg-light-green"
                />
                <label htmlFor="category-active">Active Category</label>
              </div>

              {formError && (
                <p
                  role="alert"
                  className="bg-beige border border-light-green rounded-lg p-3 text-sm font-semibold text-primary-green"
                >
                  {formError}
                </p>
              )}

              <div className="flex justify-end gap-3 pt-4">
                <button
                  type="button"
                  disabled={saving}
                  onClick={closeModal}
                  className="border border-light-green rounded-lg px-5 py-3 cursor-pointer"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={saving}
                  className="bg-primary-green text-cream rounded-lg px-5 py-3 cursor-pointer disabled:opacity-50"
                >
                  {saving
                    ? 'Saving...'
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
