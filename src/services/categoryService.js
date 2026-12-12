import { supabase } from '../lib/supabase.js'
import { generateSlug } from '../lib/imageUtils.js'
import { storageService } from './storageService.js'

const CATEGORY_SELECT =
  'id, name, slug, description, image_url, image_path, is_active, display_order, created_at, updated_at, products(count)'

function mapCategoryRow(row) {
  const productCount = Array.isArray(row.products)
    ? (row.products[0]?.count ?? 0)
    : 0
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    description: row.description || '',
    image_url: row.image_url || '',
    image_path: row.image_path || '',
    is_active: row.is_active,
    display_order: row.display_order ?? 0,
    product_count: productCount,
    created_at: row.created_at,
    updated_at: row.updated_at,
  }
}

function formatCategoryError(error, fallback) {
  if (!error) return new Error(fallback)
  if (error.code === '23505') {
    if (error.message?.includes('slug')) {
      return new Error('A category with this slug already exists.')
    }
    return new Error('A category with this name already exists.')
  }
  if (error.code === '23503') {
    return new Error(
      'This category contains products and cannot be deleted. Reassign or remove its products first.'
    )
  }
  return new Error(error.message || fallback)
}

export const categoryService = {
  async listCategories() {
    const { data, error } = await supabase
      .from('categories')
      .select(CATEGORY_SELECT)
      .order('display_order', { ascending: true })
      .order('name', { ascending: true })

    if (error) {
      throw formatCategoryError(error, 'Unable to load categories.')
    }

    return (data || []).map(mapCategoryRow)
  },

  async createCategory({
    name,
    slug,
    description = '',
    imageFile = null,
    is_active = true,
    display_order = 0,
  }) {
    const cleanName = (name || '').trim()
    const cleanSlug = generateSlug(slug || cleanName)
    const orderNum = Number(display_order)

    if (!cleanName || !cleanSlug) {
      throw new Error('Please enter a valid category name.')
    }
    if (!Number.isInteger(orderNum) || orderNum < 0) {
      throw new Error('Display order must be a non-negative whole number.')
    }

    let uploaded = null
    if (imageFile) {
      uploaded = await storageService.uploadImage(imageFile, 'categories')
    }

    try {
      const { data, error } = await supabase
        .from('categories')
        .insert({
          name: cleanName,
          slug: cleanSlug,
          description: (description || '').trim() || null,
          image_url: uploaded?.publicUrl || null,
          image_path: uploaded?.storagePath || null,
          is_active: Boolean(is_active),
          display_order: orderNum,
        })
        .select(CATEGORY_SELECT)
        .single()

      if (error) {
        throw formatCategoryError(error, 'Unable to create category.')
      }

      return mapCategoryRow(data)
    } catch (err) {
      if (uploaded?.storagePath) {
        await storageService.deleteImage(uploaded.storagePath).catch(() => {})
      }
      throw err
    }
  },

  async updateCategory(
    id,
    {
      name,
      slug,
      description = '',
      imageFile = null,
      removeExistingImage = false,
      existingImagePath = '',
      existingImageUrl = '',
      is_active = true,
      display_order = 0,
    }
  ) {
    const cleanName = (name || '').trim()
    const cleanSlug = generateSlug(slug || cleanName)
    const orderNum = Number(display_order)

    if (!cleanName || !cleanSlug) {
      throw new Error('Please enter a valid category name.')
    }
    if (!Number.isInteger(orderNum) || orderNum < 0) {
      throw new Error('Display order must be a non-negative whole number.')
    }

    let uploaded = null
    if (imageFile) {
      uploaded = await storageService.uploadImage(imageFile, 'categories')
    }

    const nextImageUrl = uploaded
      ? uploaded.publicUrl
      : removeExistingImage
        ? null
        : existingImageUrl || null
    const nextImagePath = uploaded
      ? uploaded.storagePath
      : removeExistingImage
        ? null
        : existingImagePath || null

    try {
      const { data, error } = await supabase
        .from('categories')
        .update({
          name: cleanName,
          slug: cleanSlug,
          description: (description || '').trim() || null,
          image_url: nextImageUrl,
          image_path: nextImagePath,
          is_active: Boolean(is_active),
          display_order: orderNum,
        })
        .eq('id', id)
        .select(CATEGORY_SELECT)
        .single()

      if (error) {
        throw formatCategoryError(error, 'Unable to update category.')
      }

      // Clean up old storage file only after DB update succeeds
      if (existingImagePath && (uploaded || removeExistingImage)) {
        await storageService.deleteImage(existingImagePath).catch(() => {})
      }

      return mapCategoryRow(data)
    } catch (err) {
      if (uploaded?.storagePath) {
        await storageService.deleteImage(uploaded.storagePath).catch(() => {})
      }
      throw err
    }
  },

  async toggleCategoryStatus(id, nextIsActive) {
    const { data, error } = await supabase
      .from('categories')
      .update({ is_active: Boolean(nextIsActive) })
      .eq('id', id)
      .select(CATEGORY_SELECT)
      .single()

    if (error) {
      throw formatCategoryError(error, 'Unable to update category status.')
    }

    return mapCategoryRow(data)
  },

  async deleteCategory(id, imagePath = '') {
    const { error } = await supabase.from('categories').delete().eq('id', id)

    if (error) {
      throw formatCategoryError(error, 'Unable to delete category.')
    }

    if (imagePath) {
      await storageService.deleteImage(imagePath).catch(() => {})
    }
  },
}
