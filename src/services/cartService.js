import { supabase } from '../lib/supabase.js'

const CART_ITEMS_SELECT = `
  id,
  cart_id,
  product_id,
  quantity,
  created_at,
  updated_at,
  product:products (
    id,
    category_id,
    name,
    slug,
    short_description,
    price,
    discounted_price,
    stock_quantity,
    low_stock_threshold,
    is_active,
    category:categories ( id, name, slug, is_active ),
    images:product_images ( id, image_url, alt_text, sort_order, is_primary )
  )
`

export function getTrustedSellingPrice(product) {
  if (!product) return 0
  const original = Number(product.price)
  const discounted =
    product.discounted_price !== null &&
    product.discounted_price !== undefined &&
    product.discounted_price !== ''
      ? Number(product.discounted_price)
      : null

  if (
    discounted !== null &&
    Number.isFinite(discounted) &&
    discounted > 0 &&
    discounted < original
  ) {
    return discounted
  }

  return Number.isFinite(original) && original > 0 ? original : 0
}

function sortProductImages(images = []) {
  return [...images].sort((a, b) => {
    if (a.is_primary !== b.is_primary) return a.is_primary ? -1 : 1
    return (a.sort_order ?? 0) - (b.sort_order ?? 0)
  })
}

function hydrateCartItem(row) {
  const rawProduct = row.product || null
  const product = rawProduct
    ? {
        ...rawProduct,
        price: Number(rawProduct.price),
        discounted_price:
          rawProduct.discounted_price !== null &&
          rawProduct.discounted_price !== undefined
            ? Number(rawProduct.discounted_price)
            : null,
        stock_quantity: Math.max(
          0,
          Math.floor(Number(rawProduct.stock_quantity) || 0)
        ),
        images: sortProductImages(rawProduct.images || []),
      }
    : null

  const categoryActive =
    !product?.category_id || product?.category?.is_active === true
  const stock = product ? product.stock_quantity : 0
  const available = Boolean(
    product && product.is_active === true && categoryActive && stock > 0
  )
  const quantity = Math.max(1, Math.floor(Number(row.quantity) || 1))
  const originalPrice = product ? product.price : 0
  const sellingPrice = product ? getTrustedSellingPrice(product) : 0
  const quantityExceedsStock = available && quantity > stock

  return {
    id: row.id,
    cartId: row.cart_id,
    productId: String(row.product_id),
    quantity,
    product,
    category: product?.category || null,
    stock,
    available,
    quantityExceedsStock,
    originalPrice,
    sellingPrice,
    lineOriginalTotal: originalPrice * quantity,
    lineTotal: sellingPrice * quantity,
    lineSavings: Math.max(0, (originalPrice - sellingPrice) * quantity),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

export function summarizeCart(items = []) {
  const cartCount = items.reduce((sum, item) => sum + item.quantity, 0)
  const validItems = items.filter(
    (item) => item.available && !item.quantityExceedsStock
  )
  const originalTotal = validItems.reduce(
    (sum, item) => sum + item.lineOriginalTotal,
    0
  )
  const subtotal = validItems.reduce((sum, item) => sum + item.lineTotal, 0)
  const totalSavings = Math.max(0, originalTotal - subtotal)
  const hasUnavailableItems = items.some(
    (item) => !item.available || item.quantityExceedsStock
  )

  return {
    items,
    cartCount,
    validItems,
    originalTotal,
    subtotal,
    totalSavings,
    hasUnavailableItems,
  }
}

async function fetchAuthoritativeProduct(productId) {
  const { data, error } = await supabase
    .from('products')
    .select(
      'id, name, price, discounted_price, stock_quantity, is_active, category_id, category:categories(id, is_active)'
    )
    .eq('id', productId)
    .maybeSingle()

  if (error) {
    throw new Error(`Unable to verify product availability: ${error.message}`)
  }

  if (!data || data.is_active !== true) {
    throw new Error('This product is currently unavailable.')
  }

  if (data.category_id && data.category?.is_active !== true) {
    throw new Error('This product category is currently unavailable.')
  }

  const stock = Math.max(0, Math.floor(Number(data.stock_quantity) || 0))
  if (stock <= 0) {
    throw new Error(`"${data.name}" is currently out of stock.`)
  }

  return { ...data, stock_quantity: stock }
}

export const cartService = {
  /**
   * Retrieves the authenticated customer's cart ID, creating one if absent.
   */
  async getOrCreateCartId(userId) {
    if (!userId) {
      throw new Error('Please sign in to access your shopping cart.')
    }

    const { data: existing, error: fetchError } = await supabase
      .from('carts')
      .select('id')
      .eq('user_id', userId)
      .maybeSingle()

    if (fetchError) {
      throw new Error(`Unable to load shopping cart: ${fetchError.message}`)
    }

    if (existing?.id) {
      return existing.id
    }

    const { data: created, error: createError } = await supabase
      .from('carts')
      .upsert({ user_id: userId }, { onConflict: 'user_id' })
      .select('id')
      .single()

    if (createError || !created?.id) {
      throw new Error(
        `Unable to initialize shopping cart: ${createError?.message || 'Unknown error'}`
      )
    }

    return created.id
  },

  /**
   * Fetches the authenticated customer's cart joined with live product pricing
   * and stock from PostgreSQL.
   */
  async getCart(userId) {
    if (!userId) {
      return summarizeCart([])
    }

    const { data: cartRow, error: cartError } = await supabase
      .from('carts')
      .select('id')
      .eq('user_id', userId)
      .maybeSingle()

    if (cartError) {
      throw new Error(`Unable to load shopping cart: ${cartError.message}`)
    }

    if (!cartRow?.id) {
      return summarizeCart([])
    }

    const { data: rows, error: itemsError } = await supabase
      .from('cart_items')
      .select(CART_ITEMS_SELECT)
      .eq('cart_id', cartRow.id)
      .order('created_at', { ascending: true })

    if (itemsError) {
      throw new Error(`Unable to load cart items: ${itemsError.message}`)
    }

    const hydrated = (rows || []).map(hydrateCartItem)
    return summarizeCart(hydrated)
  },

  /**
   * Adds a product to the customer's cart (or increments existing quantity)
   * after revalidating live product availability and stock in PostgreSQL.
   */
  async addItem(userId, productId, quantityToAdd = 1) {
    const qty = Math.floor(Number(quantityToAdd))
    if (!Number.isSafeInteger(qty) || qty <= 0) {
      throw new Error('Quantity must be a positive whole number.')
    }

    const product = await fetchAuthoritativeProduct(productId)
    const cartId = await this.getOrCreateCartId(userId)

    const { data: existingItem, error: existingErr } = await supabase
      .from('cart_items')
      .select('id, quantity')
      .eq('cart_id', cartId)
      .eq('product_id', product.id)
      .maybeSingle()

    if (existingErr) {
      throw new Error(`Unable to check cart item: ${existingErr.message}`)
    }

    const currentQty = existingItem ? Number(existingItem.quantity) : 0
    const nextQty = currentQty + qty

    if (nextQty > product.stock_quantity) {
      const remaining = Math.max(0, product.stock_quantity - currentQty)
      if (remaining === 0) {
        throw new Error(
          `Stock limit reached for "${product.name}" (${product.stock_quantity} available).`
        )
      }
      throw new Error(
        `Only ${remaining} more "${product.name}" can be added (${product.stock_quantity} in stock).`
      )
    }

    if (existingItem) {
      const { error: updateErr } = await supabase
        .from('cart_items')
        .update({ quantity: nextQty })
        .eq('id', existingItem.id)

      if (updateErr) {
        throw new Error(`Unable to update cart quantity: ${updateErr.message}`)
      }
    } else {
      const { error: insertErr } = await supabase.from('cart_items').insert({
        cart_id: cartId,
        product_id: product.id,
        quantity: nextQty,
      })

      // Handle rare concurrent double-click race on unique (cart_id, product_id)
      if (insertErr) {
        if (insertErr.code === '23505') {
          return this.addItem(userId, productId, qty)
        }
        throw new Error(`Unable to add item to cart: ${insertErr.message}`)
      }
    }

    return this.getCart(userId)
  },

  /**
   * Updates an item's quantity after validating live stock in PostgreSQL.
   */
  async updateItemQuantity(userId, productId, nextQuantity) {
    const qty = Math.floor(Number(nextQuantity))
    if (!Number.isSafeInteger(qty) || qty < 0) {
      throw new Error('Quantity must be a valid positive number.')
    }

    if (qty === 0) {
      return this.removeItem(userId, productId)
    }

    const product = await fetchAuthoritativeProduct(productId)

    if (qty > product.stock_quantity) {
      throw new Error(
        `Only ${product.stock_quantity} unit(s) of "${product.name}" are currently available.`
      )
    }

    const cartId = await this.getOrCreateCartId(userId)

    const { error: updateErr } = await supabase
      .from('cart_items')
      .update({ quantity: qty })
      .eq('cart_id', cartId)
      .eq('product_id', product.id)

    if (updateErr) {
      throw new Error(`Unable to update quantity: ${updateErr.message}`)
    }

    return this.getCart(userId)
  },

  /**
   * Removes a single product from the customer's cart.
   */
  async removeItem(userId, productId) {
    if (!userId) {
      throw new Error('Please sign in to modify your cart.')
    }

    const { data: cartRow, error: cartErr } = await supabase
      .from('carts')
      .select('id')
      .eq('user_id', userId)
      .maybeSingle()

    if (cartErr) {
      throw new Error(`Unable to access cart: ${cartErr.message}`)
    }

    if (cartRow?.id) {
      const { error: delErr } = await supabase
        .from('cart_items')
        .delete()
        .eq('cart_id', cartRow.id)
        .eq('product_id', productId)

      if (delErr) {
        throw new Error(`Unable to remove item from cart: ${delErr.message}`)
      }
    }

    return this.getCart(userId)
  },

  /**
   * Removes all items from the customer's cart.
   */
  async clearCart(userId) {
    if (!userId) {
      throw new Error('Please sign in to clear your cart.')
    }

    const { data: cartRow, error: cartErr } = await supabase
      .from('carts')
      .select('id')
      .eq('user_id', userId)
      .maybeSingle()

    if (cartErr) {
      throw new Error(`Unable to access cart: ${cartErr.message}`)
    }

    if (cartRow?.id) {
      const { error: delErr } = await supabase
        .from('cart_items')
        .delete()
        .eq('cart_id', cartRow.id)

      if (delErr) {
        throw new Error(`Unable to clear cart: ${delErr.message}`)
      }
    }

    return summarizeCart([])
  },
}
