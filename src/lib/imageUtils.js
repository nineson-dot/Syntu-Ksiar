export const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp']
export const MAX_RAW_IMAGE_SIZE_BYTES = 5 * 1024 * 1024 // 5 MB before compression
export const MAX_IMAGE_DIMENSION = 1200
export const DEFAULT_IMAGE_QUALITY = 0.82

export function generateSlug(value = '') {
  return String(value)
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .replace(/[\s-]+/g, '-')
    .replace(/^-|-$/g, '')
}

export function validateImageFile(file) {
  if (!file) {
    return 'No image file selected.'
  }
  if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
    return 'Please select a JPG, PNG, or WebP image.'
  }
  if (file.size > MAX_RAW_IMAGE_SIZE_BYTES) {
    return 'Each image must be 5 MB or smaller.'
  }
  return null
}

/**
 * Resizes and compresses a browser File using an offscreen Canvas.
 * Outputs WebP (or JPEG fallback) capped at maxDimension px to keep uploads fast.
 */
export async function compressImageFile(
  file,
  { maxDimension = MAX_IMAGE_DIMENSION, quality = DEFAULT_IMAGE_QUALITY } = {}
) {
  const validationError = validateImageFile(file)
  if (validationError) {
    throw new Error(validationError)
  }

  // Non-browser fallback (e.g. Node.js tests)
  if (typeof document === 'undefined' || typeof Image === 'undefined') {
    return {
      file,
      size: file.size,
      mimeType: file.type,
    }
  }

  const objectUrl = URL.createObjectURL(file)
  try {
    const img = await new Promise((resolve, reject) => {
      const element = new Image()
      element.onload = () => resolve(element)
      element.onerror = () => reject(new Error('Unable to decode image file.'))
      element.src = objectUrl
    })

    let targetWidth = img.naturalWidth || img.width
    let targetHeight = img.naturalHeight || img.height

    if (targetWidth > maxDimension || targetHeight > maxDimension) {
      if (targetWidth >= targetHeight) {
        targetHeight = Math.round((targetHeight * maxDimension) / targetWidth)
        targetWidth = maxDimension
      } else {
        targetWidth = Math.round((targetWidth * maxDimension) / targetHeight)
        targetHeight = maxDimension
      }
    }

    const canvas = document.createElement('canvas')
    canvas.width = targetWidth
    canvas.height = targetHeight
    const ctx = canvas.getContext('2d')
    if (!ctx) {
      return { file, size: file.size, mimeType: file.type }
    }

    ctx.drawImage(img, 0, 0, targetWidth, targetHeight)

    const outputType = 'image/webp'
    const blob = await new Promise((resolve) =>
      canvas.toBlob(resolve, outputType, quality)
    )

    if (!blob) {
      return { file, size: file.size, mimeType: file.type }
    }

    // Keep original if compression somehow increased file size and dimensions didn't shrink
    if (
      blob.size >= file.size &&
      targetWidth === (img.naturalWidth || img.width) &&
      targetHeight === (img.naturalHeight || img.height)
    ) {
      return { file, size: file.size, mimeType: file.type }
    }

    const baseName = file.name.replace(/\.[^.]+$/, '') || 'image'
    const compressedFile = new File([blob], `${baseName}.webp`, {
      type: blob.type || outputType,
    })

    return {
      file: compressedFile,
      size: compressedFile.size,
      mimeType: compressedFile.type,
    }
  } finally {
    URL.revokeObjectURL(objectUrl)
  }
}

export function formatCurrencyINR(amount) {
  return Number(amount || 0).toLocaleString('en-IN', {
    style: 'currency',
    currency: 'INR',
  })
}
