import { supabase } from '../lib/supabase.js'

export const DEFAULT_CUSTOMER_PREFERENCES = {
  orderUpdates: true,
  paymentUpdates: true,
  promotionalOffers: false,
}

async function requireAuthenticatedUser(expectedUserId = null) {
  const {
    data: { session },
    error,
  } = await supabase.auth.getSession()

  if (error || !session?.user?.id) {
    throw new Error('Please sign in to manage your preferences.')
  }

  if (expectedUserId && session.user.id !== expectedUserId) {
    throw new Error('Access denied. You can only access your own preferences.')
  }

  return session.user.id
}

function normalizePreferences(row) {
  if (!row) {
    return { ...DEFAULT_CUSTOMER_PREFERENCES }
  }

  return {
    orderUpdates:
      typeof row.order_updates === 'boolean'
        ? row.order_updates
        : typeof row.orderUpdates === 'boolean'
          ? row.orderUpdates
          : DEFAULT_CUSTOMER_PREFERENCES.orderUpdates,
    paymentUpdates:
      typeof row.payment_updates === 'boolean'
        ? row.payment_updates
        : typeof row.paymentUpdates === 'boolean'
          ? row.paymentUpdates
          : DEFAULT_CUSTOMER_PREFERENCES.paymentUpdates,
    promotionalOffers:
      typeof row.promotional_offers === 'boolean'
        ? row.promotional_offers
        : typeof row.promotionalOffers === 'boolean'
          ? row.promotionalOffers
          : DEFAULT_CUSTOMER_PREFERENCES.promotionalOffers,
  }
}

export const customerPreferencesService = {
  /**
   * Loads the authenticated customer's persisted preferences from Supabase.
   * Returns sensible defaults if the customer has not saved preferences yet.
   */
  async getMyPreferences(userId = null) {
    const callerId = await requireAuthenticatedUser(userId)

    const { data, error } = await supabase
      .from('customer_preferences')
      .select('user_id, order_updates, payment_updates, promotional_offers, updated_at')
      .eq('user_id', callerId)
      .maybeSingle()

    if (error) {
      throw new Error(`Unable to load preferences: ${error.message}`)
    }

    return normalizePreferences(data)
  },

  /**
   * Saves the authenticated customer's preferences to Supabase.
   */
  async updateMyPreferences(userId = null, preferences = {}) {
    const callerId = await requireAuthenticatedUser(userId)
    const normalized = normalizePreferences(preferences)

    const { data, error } = await supabase
      .from('customer_preferences')
      .upsert(
        {
          user_id: callerId,
          order_updates: normalized.orderUpdates,
          payment_updates: normalized.paymentUpdates,
          promotional_offers: normalized.promotionalOffers,
        },
        { onConflict: 'user_id' }
      )
      .select('user_id, order_updates, payment_updates, promotional_offers, updated_at')
      .single()

    if (error) {
      throw new Error(`Unable to save preferences: ${error.message}`)
    }

    return normalizePreferences(data)
  },
}
