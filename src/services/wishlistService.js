import { supabase } from '../lib/supabase.js'

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

async function requireAuthenticatedUser(expectedUserId = null) {
  const {
    data: { session },
    error,
  } = await supabase.auth.getSession()

  if (error || !session?.user?.id) {
    throw new Error('Please sign in to manage your wishlist.')
  }

  if (expectedUserId && session.user.id !== expectedUserId) {
    throw new Error('Access denied. You can only access your own wishlist.')
  }

  return session.user.id
}

export const wishlistService = {
  /**
   * Retrieves the authenticated customer's wishlist rows (newest first).
   */
  async getMyWishlist(userId = null) {
    const callerId = await requireAuthenticatedUser(userId)

    const { data, error } = await supabase
      .from('wishlist_items')
      .select('id, user_id, product_id, created_at')
      .eq('user_id', callerId)
      .order('created_at', { ascending: false })

    if (error) {
      throw new Error(`Unable to load wishlist: ${error.message}`)
    }

    return data || []
  },

  /**
   * Adds a product to the authenticated customer's wishlist.
   * Handles duplicate entries gracefully via upsert + ignoreDuplicates.
   */
  async addToWishlist(userId = null, productId) {
    const callerId = await requireAuthenticatedUser(userId)
    const cleanProductId = String(productId || '').trim()

    if (!UUID_REGEX.test(cleanProductId)) {
      throw new Error('Invalid product ID.')
    }

    const { error } = await supabase
      .from('wishlist_items')
      .upsert(
        {
          user_id: callerId,
          product_id: cleanProductId,
        },
        {
          onConflict: 'user_id,product_id',
          ignoreDuplicates: true,
        }
      )

    if (error) {
      if (error.code === '23503' || error.code === '42501') {
        throw new Error('This product is no longer available to save.')
      }
      throw new Error(`Unable to save product to wishlist: ${error.message}`)
    }

    return { user_id: callerId, product_id: cleanProductId }
  },

  /**
   * Removes a product from the authenticated customer's wishlist.
   */
  async removeFromWishlist(userId = null, productId) {
    const callerId = await requireAuthenticatedUser(userId)
    const cleanProductId = String(productId || '').trim()

    if (!cleanProductId) {
      throw new Error('Product ID is required.')
    }

    const { error } = await supabase
      .from('wishlist_items')
      .delete()
      .eq('user_id', callerId)
      .eq('product_id', cleanProductId)

    if (error) {
      throw new Error(`Unable to remove product from wishlist: ${error.message}`)
    }

    return true
  },

  /**
   * Checks whether a product is in the authenticated customer's wishlist.
   */
  async isInWishlist(userId = null, productId) {
    const callerId = await requireAuthenticatedUser(userId)
    const cleanProductId = String(productId || '').trim()

    if (!UUID_REGEX.test(cleanProductId)) {
      return false
    }

    const { data, error } = await supabase
      .from('wishlist_items')
      .select('id')
      .eq('user_id', callerId)
      .eq('product_id', cleanProductId)
      .maybeSingle()

    if (error) {
      throw new Error(`Unable to check wishlist status: ${error.message}`)
    }

    return Boolean(data)
  },

  /**
   * Clears all items in the authenticated customer's wishlist.
   */
  async clearWishlist(userId = null) {
    const callerId = await requireAuthenticatedUser(userId)

    const { error } = await supabase
      .from('wishlist_items')
      .delete()
      .eq('user_id', callerId)

    if (error) {
      throw new Error(`Unable to clear wishlist: ${error.message}`)
    }

    return true
  },
}
