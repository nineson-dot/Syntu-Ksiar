import { supabase } from '../lib/supabase.js'
import { compressImageFile } from '../lib/imageUtils.js'

export const PRODUCT_IMAGES_BUCKET = 'product-images'

function getExtensionFromMime(mimeType) {
  if (mimeType === 'image/webp') return 'webp'
  if (mimeType === 'image/png') return 'png'
  return 'jpg'
}

export const storageService = {
  /**
   * Validates, compresses/resizes, and uploads an image to the `product-images`
   * Supabase Storage bucket using the authenticated admin session.
   */
  async uploadImage(file, folder = 'products') {
    const { file: preparedFile, size, mimeType } = await compressImageFile(file)
    const ext = getExtensionFromMime(mimeType)
    const cleanFolder = String(folder).replace(/^\/+|\/+$/g, '')
    const storagePath = `${cleanFolder}/${crypto.randomUUID()}.${ext}`

    const { error: uploadError } = await supabase.storage
      .from(PRODUCT_IMAGES_BUCKET)
      .upload(storagePath, preparedFile, {
        contentType: mimeType,
        cacheControl: '3600',
        upsert: false,
      })

    if (uploadError) {
      throw new Error(`Image upload failed: ${uploadError.message}`)
    }

    const { data: urlData } = supabase.storage
      .from(PRODUCT_IMAGES_BUCKET)
      .getPublicUrl(storagePath)

    return {
      storagePath,
      publicUrl: urlData.publicUrl,
      fileSize: size,
      mimeType,
    }
  },

  /**
   * Deletes one or more objects from `product-images` bucket.
   */
  async deleteImages(storagePaths = []) {
    const validPaths = storagePaths.filter(
      (path) => typeof path === 'string' && path.trim().length > 0
    )
    if (validPaths.length === 0) return

    const { error } = await supabase.storage
      .from(PRODUCT_IMAGES_BUCKET)
      .remove(validPaths)

    if (error) {
      throw new Error(`Unable to delete stored image(s): ${error.message}`)
    }
  },

  async deleteImage(storagePath) {
    if (!storagePath) return
    await this.deleteImages([storagePath])
  },
}
