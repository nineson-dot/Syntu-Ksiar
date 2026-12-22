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

export const VALID_PAYMENT_METHOD_IDS = Object.keys(PAYMENT_METHODS)

async function requireAdmin() {
  const {
    data: { session },
    error: sessionError,
  } = await supabase.auth.getSession()

  if (sessionError || !session?.user) {
    throw new Error('Please sign in as an administrator first.')
  }

  const [{ data: isAdmin, error: adminErr }, { data: isActive, error: activeErr }] =
    await Promise.all([
      supabase.rpc('is_admin'),
      supabase.rpc('is_active_user'),
    ])

  if (adminErr || activeErr || isAdmin !== true || isActive !== true) {
    throw new Error('Access denied. Active administrator privileges are required.')
  }

  return session
}

function normalizeAdminSettings(row) {
  return {
    id: row.id,
    store_name: row.store_name || 'Syntu Ksiar',
    tagline: row.tagline || '',
    contact_email: row.contact_email || '',
    contact_phone: row.contact_phone || '',
    store_address: row.store_address || '',
    currency_code: row.currency_code || 'INR',
    currency_symbol: row.currency_symbol || '₹',
    delivery_fee: Number(row.delivery_fee ?? 0),
    free_delivery_threshold:
      row.free_delivery_threshold !== null &&
      row.free_delivery_threshold !== undefined
        ? Number(row.free_delivery_threshold)
        : null,
    tax_rate: Number(row.tax_rate ?? 0),
    low_stock_threshold: Number(row.low_stock_threshold ?? 5),
    is_store_open: Boolean(row.is_store_open),
    allowed_delivery_states: Array.isArray(row.allowed_delivery_states)
      ? row.allowed_delivery_states
      : ['Meghalaya'],
    allowed_delivery_districts: Array.isArray(row.allowed_delivery_districts)
      ? row.allowed_delivery_districts
      : [],
    enabled_payment_methods: Array.isArray(row.enabled_payment_methods)
      ? row.enabled_payment_methods
      : [...VALID_PAYMENT_METHOD_IDS],
    updated_at: row.updated_at || null,
  }
}

export function validateAdminSettingsPayload(payload = {}) {
  const storeName = String(payload.store_name ?? '').trim()
  if (!storeName) {
    throw new Error('Store name is required.')
  }
  if (storeName.length > 150) {
    throw new Error('Store name must be 150 characters or fewer.')
  }

  const tagline = String(payload.tagline ?? '').trim()
  const contactEmail = String(payload.contact_email ?? '').trim()
  const contactPhone = String(payload.contact_phone ?? '').trim()
  const storeAddress = String(payload.store_address ?? '').trim()

  if (contactEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail)) {
    throw new Error('Please enter a valid contact email address.')
  }

  if (
    contactPhone &&
    !/^\+?\d{10,15}$/.test(contactPhone.replace(/[\s()-]/g, ''))
  ) {
    throw new Error('Please enter a valid contact phone number.')
  }

  const deliveryFee = Number(payload.delivery_fee ?? 0)
  if (!Number.isFinite(deliveryFee) || deliveryFee < 0) {
    throw new Error('Default delivery fee must be 0 or greater.')
  }

  let freeDeliveryThreshold = null
  if (
    payload.free_delivery_threshold !== '' &&
    payload.free_delivery_threshold !== null &&
    payload.free_delivery_threshold !== undefined
  ) {
    const parsedThreshold = Number(payload.free_delivery_threshold)
    if (!Number.isFinite(parsedThreshold) || parsedThreshold < 0) {
      throw new Error('Free delivery threshold must be 0 or greater.')
    }
    freeDeliveryThreshold = Number(parsedThreshold.toFixed(2))
  }

  const taxRate = Number(payload.tax_rate ?? 0)
  if (!Number.isFinite(taxRate) || taxRate < 0 || taxRate > 100) {
    throw new Error('Tax rate must be between 0 and 100.')
  }

  const lowStockThreshold = Number(payload.low_stock_threshold ?? 5)
  if (!Number.isInteger(lowStockThreshold) || lowStockThreshold < 0) {
    throw new Error('Low stock threshold must be a whole number of 0 or greater.')
  }

  const rawMethods = Array.isArray(payload.enabled_payment_methods)
    ? payload.enabled_payment_methods
    : []
  const enabledPaymentMethods = Array.from(
    new Set(
      rawMethods
        .map((m) => String(m).trim().toLowerCase())
        .filter((m) => VALID_PAYMENT_METHOD_IDS.includes(m))
    )
  )

  return {
    store_name: storeName,
    tagline: tagline || null,
    contact_email: contactEmail || null,
    contact_phone: contactPhone || null,
    store_address: storeAddress || null,
    delivery_fee: Number(deliveryFee.toFixed(2)),
    free_delivery_threshold: freeDeliveryThreshold,
    tax_rate: Number(taxRate.toFixed(2)),
    low_stock_threshold: lowStockThreshold,
    is_store_open: Boolean(payload.is_store_open),
    enabled_payment_methods: enabledPaymentMethods,
  }
}

export const storeSettingsService = {
    async getPublicStoreContactDetails() {

    const { data, error } = await supabase
      .rpc('get_public_store_contact_details')

    if (error) {

      throw new Error(
        `Unable to load contact details: ${error.message}`
      )

    }

    const row = Array.isArray(data)
      ? data[0]
      : data

    if (!row) {

      throw new Error(
        'Store contact details are not configured.'
      )

    }

    return {
      store_name: row.store_name || 'Syntu Ksiar',
      contact_email: row.contact_email || '',
      contact_phone: row.contact_phone || '',
      store_address: row.store_address || '',
    }

  },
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

  async getAdminStoreSettings() {
    await requireAdmin()

    const { data, error } = await supabase
      .from('settings')
      .select(`
        id,
        store_name,
        tagline,
        contact_email,
        contact_phone,
        store_address,
        currency_code,
        currency_symbol,
        delivery_fee,
        free_delivery_threshold,
        tax_rate,
        low_stock_threshold,
        is_store_open,
        allowed_delivery_states,
        allowed_delivery_districts,
        enabled_payment_methods,
        updated_at
      `)
      .eq('singleton_guard', true)
      .single()

    if (error) {
      throw new Error(`Unable to load admin store settings: ${error.message}`)
    }

    return normalizeAdminSettings(data)
  },

  async updateAdminStoreSettings(payload) {
    await requireAdmin()

    const sanitized = validateAdminSettingsPayload(payload)

    const { data, error } = await supabase
      .from('settings')
      .update(sanitized)
      .eq('singleton_guard', true)
      .select(`
        id,
        store_name,
        tagline,
        contact_email,
        contact_phone,
        store_address,
        currency_code,
        currency_symbol,
        delivery_fee,
        free_delivery_threshold,
        tax_rate,
        low_stock_threshold,
        is_store_open,
        allowed_delivery_states,
        allowed_delivery_districts,
        enabled_payment_methods,
        updated_at
      `)
      .single()

    if (error) {
      throw new Error(`Unable to save store settings: ${error.message}`)
    }

    return normalizeAdminSettings(data)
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
