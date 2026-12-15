import { supabase } from '../lib/supabase.js'

export const PAYMENT_METHODS = {
  cod: {
    id: 'cod',
    label: 'Cash on Delivery',
    description: 'Pay in cash when your plants and flowers are delivered.',
    requiresReference: false,
  },
  upi: {
    id: 'upi',
    label: 'UPI (Manual Payment)',
    description:
      'Place your order now and complete manual UPI transfer; our team will verify receipt.',
    requiresReference: true,
  },
  bank_transfer: {
    id: 'bank_transfer',
    label: 'Bank Transfer (Manual Payment)',
    description:
      'Transfer via NEFT/IMPS/RTGS after ordering; our team will confirm once received.',
    requiresReference: true,
  },
  pay_at_store: {
    id: 'pay_at_store',
    label: 'Pay at Store',
    description:
      'Pay in person when collecting your order from the Syntu Ksiar store (no delivery fee).',
    requiresReference: false,
  },
}

export function getPaymentMethodLabel(method) {
  return PAYMENT_METHODS[method]?.label || String(method || 'Unknown').toUpperCase()
}

export const storeSettingsService = {
  async getPublicStoreSettings() {
    const { data, error } = await supabase.rpc('get_public_store_settings')

    if (error) {
      throw new Error(`Unable to load store settings: ${error.message}`)
    }

    const row = Array.isArray(data) ? data[0] : data
    if (!row) {
      throw new Error('Store settings are not configured.')
    }

    return {
      store_name: row.store_name || 'Syntu Ksiar',
      tagline: row.tagline || '',
      currency_code: row.currency_code || 'INR',
      currency_symbol: row.currency_symbol || '₹',
      delivery_fee: Number(row.delivery_fee ?? 0),
      free_delivery_threshold:
        row.free_delivery_threshold !== null &&
        row.free_delivery_threshold !== undefined
          ? Number(row.free_delivery_threshold)
          : null,
      tax_rate: Number(row.tax_rate ?? 0),
      is_store_open: Boolean(row.is_store_open),
      allowed_delivery_states: Array.isArray(row.allowed_delivery_states)
        ? row.allowed_delivery_states
        : ['Meghalaya'],
      allowed_delivery_districts: Array.isArray(row.allowed_delivery_districts)
        ? row.allowed_delivery_districts
        : [],
      enabled_payment_methods: Array.isArray(row.enabled_payment_methods)
        ? row.enabled_payment_methods
        : ['cod', 'upi', 'bank_transfer', 'pay_at_store'],
    }
  },

  /**
   * Evaluates delivery availability and estimated delivery fee strictly from
   * database-loaded store settings + active PIN-based deliveryAreas (mirrors
   * server-side create_order_from_cart).
   */
  evaluateDelivery(
    address,
    storeSettings,
    sellingSubtotal = 0,
    paymentMethod = 'cod',
    deliveryAreas = []
  ) {
    if (!storeSettings) {
      return {
        available: false,
        deliveryFee: 0,
        freeDeliveryApplied: false,
        message: 'Store delivery settings are currently unavailable.',
      }
    }

    if (paymentMethod === 'pay_at_store') {
      return {
        available: true,
        deliveryFee: 0,
        freeDeliveryApplied: true,
        message: 'Store pickup selected — no delivery charges apply.',
      }
    }

    if (!address) {
      return {
        available: false,
        deliveryFee: storeSettings.delivery_fee,
        freeDeliveryApplied: false,
        message: 'Please select or add a delivery address.',
      }
    }

    const cleanState = String(address.state || '').trim().toLowerCase()
    const cleanDistrict = String(address.district || '').trim().toLowerCase()
    const cleanPin = String(address.postal_code || address.pincode || '').trim()

    const stateAllowed = storeSettings.allowed_delivery_states.some(
      (st) => String(st).trim().toLowerCase() === cleanState
    )

    if (!stateAllowed) {
      return {
        available: false,
        deliveryFee: 0,
        freeDeliveryApplied: false,
        message: `Delivery is not available in "${address.state || 'this state'}". We currently deliver only within ${storeSettings.allowed_delivery_states.join(', ')}.`,
      }
    }

    const activePinAreas = Array.isArray(deliveryAreas)
      ? deliveryAreas.filter((area) => area.active === true)
      : []

    let baseFee = Number(storeSettings.delivery_fee || 0)

    if (activePinAreas.length > 0) {
      const matched = activePinAreas.find(
        (area) =>
          String(area.district || '').trim().toLowerCase() === cleanDistrict &&
          String(area.pincode || '').trim() === cleanPin
      )

      if (!matched) {
        return {
          available: false,
          deliveryFee: 0,
          freeDeliveryApplied: false,
          message: `Delivery is not currently available for PIN code "${cleanPin || 'Unknown'}" in ${address.district || 'this district'}.`,
        }
      }

      baseFee = Number(matched.deliveryCharge ?? 0)
    } else {
      const allowedDistricts = storeSettings.allowed_delivery_districts || []
      if (allowedDistricts.length > 0) {
        const districtAllowed = allowedDistricts.some(
          (d) => String(d).trim().toLowerCase() === cleanDistrict
        )

        if (!districtAllowed) {
          return {
            available: false,
            deliveryFee: 0,
            freeDeliveryApplied: false,
            message: `Delivery is not currently available in "${address.district || 'this district'}". Please choose a supported Meghalaya district or select Pay at Store.`,
          }
        }
      }
    }

    const freeThreshold = storeSettings.free_delivery_threshold
    const freeApplied =
      freeThreshold !== null && Number(sellingSubtotal) >= freeThreshold

    return {
      available: true,
      deliveryFee: freeApplied ? 0 : baseFee,
      freeDeliveryApplied: freeApplied,
      message: freeApplied
        ? 'Free delivery applied!'
        : freeThreshold !== null
          ? `Delivery available (₹${baseFee}). Free delivery on orders of ₹${freeThreshold} or more.`
          : `Delivery available at this address (₹${baseFee}).`,
    }
  },
}
