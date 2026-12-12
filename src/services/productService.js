import { supabase } from '../lib/supabase.js'
import { generateSlug } from '../lib/imageUtils.js'
import { storageService } from './storageService.js'

const PRODUCT_SELECT = `
  id,
  category_id,
  name,
  slug,
  short_description,
  description,
  price,
  discounted_price,
  sku,
  stock_quantity,
  low_stock_threshold,
  is_active,
  is_featured,
  created_at,
  updated_at,
  category:categories ( id, name, slug, is_active ),
  images:product_images ( id, image_url, storage_path, alt_text, sort_order, is_primary, file_size, mime_type )
`

function sortImages(images = []) {
  return [...images].sort((a, b) => {
    if (a.is_primary !== b.is_primary) return a.is_primary ? -1 : 1
    return (a.sort_order ?? 0) - (b.sort_order ?? 0)
  })
}

function mapProductRow(row) {
  return {
    id: row.id,
    category_id: row.category_id,
    category: row.category || null,
    name: row.name,
    slug: row.slug,
    short_description: row.short_description || '',
    description: row.description || '',
    price: Number(row.price),
    discounted_price:
      row.discounted_price !== null && row.discounted_price !== undefined
        ? Number(row.discounted_price)
        : null,
    sku: row.sku || '',
    stock_quantity: Number(row.stock_quantity ?? 0),
    low_stock_threshold: Number(row.low_stock_threshold ?? 5),
    is_active: Boolean(row.is_active),
    is_featured: Boolean(row.is_featured),
    images: sortImages(row.images || []),
    created_at: row.created_at,
    updated_at: row.updated_at,
  }
}

function formatProductError(error, fallback) {
  if (!error) return new Error(fallback)
  if (error.code === '23505') {
    if (error.message?.toLowerCase().includes('sku')) {
      return new Error('A product with this SKU already exists.')
    }
    if (error.message?.toLowerCase().includes('slug')) {
      return new Error('A product with this name or slug already exists.')
    }
    return new Error('Duplicate product value detected.')
  }
  if (error.code === '23514') {
    if (error.message?.includes('discounted_price')) {
      return new Error(
        'Discounted price must be greater than 0 and less than the regular price.'
      )
    }
  }
  return new Error(error.message || fallback)
}

function validateProductPayload(payload) {
  const name = (payload.name || '').trim()
  const slug = generateSlug(payload.slug || name)
  const price = Number(payload.price)
  const stockQuantity = Number(payload.stock_quantity)
  const hasDiscount =
    payload.discounted_price !== '' &&
    payload.discounted_price !== null &&
    payload.discounted_price !== undefined
  const discountedPrice = hasDiscount ? Number(payload.discounted_price) : null
  const sku = (payload.sku || '').trim() || null

  if (!name || !slug) {
    throw new Error('Please enter a valid product name.')
  }
  if (!payload.category_id) {
    throw new Error('Please select a category.')
  }
  if (!Number.isFinite(price) || price <= 0) {
    throw new Error('Price must be greater than zero.')
  }
  if (
    discountedPrice !== null &&
    (!Number.isFinite(discountedPrice) ||
      discountedPrice <= 0 ||
      discountedPrice >= price)
  ) {
    throw new Error(
      'Discounted price must be greater than 0 and lower than the regular price.'
    )
  }
  if (!Number.isInteger(stockQuantity) || stockQuantity < 0) {
    throw new Error('Stock quantity must be a non-negative whole number.')
  }

  return {
    category_id: payload.category_id,
    name,
    slug,
    short_description: (payload.short_description || '').trim() || null,
    description: (payload.description || '').trim() || null,
    price,
    discounted_price: discountedPrice,
    sku,
    stock_quantity: stockQuantity,
    is_active: Boolean(payload.is_active),
    is_featured: Boolean(payload.is_featured),
  }
}

export const productService = {
  async listProducts() {
    const { data, error } = await supabase
      .from('products')
      .select(PRODUCT_SELECT)
      .order('created_at', { ascending: false })

    if (error) {
      throw formatProductError(error, 'Unable to load products.')
    }

    return (data || []).map(mapProductRow)
  },

  async getProductById(id) {
    const { data, error } = await supabase
      .from('products')
      .select(PRODUCT_SELECT)
      .eq('id', id)
      .single()

    if (error) {
      throw formatProductError(error, 'Unable to load product details.')
    }

    return mapProductRow(data)
  },

  /**
   * galleryItems: Array of { id?, file?, image_url?, storage_path?, alt_text?, is_primary }
   * in the exact desired display order.
   */
  async createProduct(payload, galleryItems = []) {
    const cleanData = validateProductPayload(payload)
    const uploadedPaths = []

    const { data: created, error: createError } = await supabase
      .from('products')
      .insert(cleanData)
      .select('id')
      .single()

    if (createError) {
      throw formatProductError(createError, 'Unable to create product.')
    }

    const productId = created.id

    try {
      if (galleryItems.length > 0) {
        const hasPrimary = galleryItems.some((item) => item.is_primary)
        const rowsToInsert = []

        for (let index = 0; index < galleryItems.length; index += 1) {
          const item = galleryItems[index]
          const uploaded = await storageService.uploadImage(
            item.file,
            `products/${productId}`
          )
          uploadedPaths.push(uploaded.storagePath)

          rowsToInsert.push({
            product_id: productId,
            image_url: uploaded.publicUrl,
            storage_path: uploaded.storagePath,
            alt_text: (item.alt_text || cleanData.name).trim(),
            sort_order: index,
            is_primary: hasPrimary ? Boolean(item.is_primary) : index === 0,
            file_size: uploaded.fileSize,
            mime_type: uploaded.mimeType,
          })
        }

        const { error: imgError } = await supabase
          .from('product_images')
          .insert(rowsToInsert)

        if (imgError) {
          throw formatProductError(imgError, 'Unable to save product images.')
        }
      }

      return await this.getProductById(productId)
    } catch (err) {
      await storageService.deleteImages(uploadedPaths).catch(() => {})
      await supabase.from('products').delete().eq('id', productId)
      throw err
    }
  },

  async updateProduct(
    productId,
    payload,
    galleryItems = [],
    removedImages = []
  ) {
    const cleanData = validateProductPayload(payload)
    const newlyUploadedPaths = []

    // 1. Update core product row
    const { error: updateError } = await supabase
      .from('products')
      .update(cleanData)
      .eq('id', productId)

    if (updateError) {
      throw formatProductError(updateError, 'Unable to update product.')
    }

    try {
      // 2. Delete removed image rows from DB
      const removedIds = removedImages.map((img) => img.id).filter(Boolean)
      if (removedIds.length > 0) {
        const { error: delErr } = await supabase
          .from('product_images')
          .delete()
          .in('id', removedIds)

        if (delErr) {
          throw formatProductError(delErr, 'Unable to remove old product images.')
        }
      }

      // 3. Upload any newly added or replacement files
      const hasPrimary = galleryItems.some((item) => item.is_primary)
      const normalizedGallery = []

      for (let index = 0; index < galleryItems.length; index += 1) {
        const item = galleryItems[index]
        const isPrimary = hasPrimary ? Boolean(item.is_primary) : index === 0

        if (item.file) {
          const uploaded = await storageService.uploadImage(
            item.file,
            `products/${productId}`
          )
          newlyUploadedPaths.push(uploaded.storagePath)
          normalizedGallery.push({
            id: null, // always insert fresh row (old replaced row is in removedImages)
            product_id: productId,
            image_url: uploaded.publicUrl,
            storage_path: uploaded.storagePath,
            alt_text: (item.alt_text || cleanData.name).trim(),
            sort_order: index,
            is_primary: isPrimary,
            file_size: uploaded.fileSize,
            mime_type: uploaded.mimeType,
          })
        } else {
          normalizedGallery.push({
            id: item.id,
            sort_order: index,
            is_primary: isPrimary,
            alt_text: (item.alt_text || cleanData.name).trim(),
          })
        }
      }

      // 4. Clear existing is_primary flags first to avoid unique index conflicts
      const { error: clearPrimaryErr } = await supabase
        .from('product_images')
        .update({ is_primary: false })
        .eq('product_id', productId)
        .eq('is_primary', true)

      if (clearPrimaryErr) {
        throw formatProductError(
          clearPrimaryErr,
          'Unable to update primary product image.'
        )
      }

      // 5. Update retained existing image rows
      for (const item of normalizedGallery.filter((entry) => entry.id)) {
        const { error: rowErr } = await supabase
          .from('product_images')
          .update({
            sort_order: item.sort_order,
            is_primary: item.is_primary,
            alt_text: item.alt_text,
          })
          .eq('id', item.id)

        if (rowErr) {
          throw formatProductError(rowErr, 'Unable to reorder product images.')
        }
      }

      // 6. Insert newly uploaded image rows
      const newRows = normalizedGallery
        .filter((entry) => !entry.id)
        .map((entry) => ({
          product_id: entry.product_id,
          image_url: entry.image_url,
          storage_path: entry.storage_path,
          alt_text: entry.alt_text,
          sort_order: entry.sort_order,
          is_primary: entry.is_primary,
          file_size: entry.file_size,
          mime_type: entry.mime_type,
        }))

      if (newRows.length > 0) {
        const { error: insErr } = await supabase
          .from('product_images')
          .insert(newRows)

        if (insErr) {
          throw formatProductError(insErr, 'Unable to save new product images.')
        }
      }

      // 7. Clean up removed/replaced files from Supabase Storage
      const removedPaths = removedImages
        .map((img) => img.storage_path)
        .filter(Boolean)
      if (removedPaths.length > 0) {
        await storageService.deleteImages(removedPaths).catch(() => {})
      }

      return await this.getProductById(productId)
    } catch (err) {
      await storageService.deleteImages(newlyUploadedPaths).catch(() => {})
      throw err
    }
  },

  async toggleProductStatus(id, nextIsActive) {
    const { data, error } = await supabase
      .from('products')
      .update({ is_active: Boolean(nextIsActive) })
      .eq('id', id)
      .select(PRODUCT_SELECT)
      .single()

    if (error) {
      throw formatProductError(error, 'Unable to update product status.')
    }

    return mapProductRow(data)
  },

  async toggleProductFeatured(id, nextIsFeatured) {
    const { data, error } = await supabase
      .from('products')
      .update({ is_featured: Boolean(nextIsFeatured) })
      .eq('id', id)
      .select(PRODUCT_SELECT)
      .single()

    if (error) {
      throw formatProductError(error, 'Unable to update featured status.')
    }

    return mapProductRow(data)
  },

  async deleteProduct(id, storagePaths = []) {
    const { error } = await supabase.from('products').delete().eq('id', id)

    if (error) {
      throw formatProductError(error, 'Unable to delete product.')
    }

    if (storagePaths.length > 0) {
      await storageService.deleteImages(storagePaths).catch(() => {})
    }
  },
}
