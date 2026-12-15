import { supabase } from '../lib/supabase.js'

export const MEGHALAYA_DISTRICTS = [
  'East Khasi Hills',
  'West Khasi Hills',
  'South West Khasi Hills',
  'Eastern West Khasi Hills',
  'Ri Bhoi',
  'West Jaintia Hills',
  'East Jaintia Hills',
  'East Garo Hills',
  'West Garo Hills',
  'North Garo Hills',
  'South Garo Hills',
  'South West Garo Hills',
]

const ADDRESS_COLUMNS =
  'id, user_id, label, recipient_name, phone, address_line1, address_line2, locality, city, district, state, postal_code, landmark, country, delivery_instructions, is_default, created_at, updated_at'

export function isValidIndianPin(pin = '') {
  return /^[1-9]\d{5}$/.test(String(pin).trim())
}

export function isValidIndianPhone(phone = '') {
  const digits = String(phone).replace(/\D/g, '')
  return digits.length >= 10 && digits.length <= 15 && /^[+\d\s()-]+$/.test(String(phone).trim())
}

export function validateAddressPayload(payload) {
  const recipient_name = (payload.recipient_name || '').trim()
  const phone = (payload.phone || '').trim()
  const address_line1 = (payload.address_line1 || '').trim()
  const address_line2 = (payload.address_line2 || '').trim()
  const locality = (payload.locality || '').trim()
  const city = (payload.city || '').trim()
  const district = (payload.district || '').trim()
  const state = (payload.state || '').trim()
  const postal_code = (payload.postal_code || '').trim()
  const landmark = (payload.landmark || '').trim()
  const label = (payload.label || 'Home').trim() || 'Home'
  const delivery_instructions = (payload.delivery_instructions || '').trim()

  if (!recipient_name || recipient_name.length < 2) {
    throw new Error('Please enter a valid full name.')
  }
  if (!isValidIndianPhone(phone)) {
    throw new Error('Please enter a valid phone number (10 to 15 digits).')
  }
  if (!address_line1) {
    throw new Error('Address line 1 is required.')
  }
  if (!locality) {
    throw new Error('Locality / Village is required.')
  }
  if (!city) {
    throw new Error('City / Town is required.')
  }
  if (!district) {
    throw new Error('District is required.')
  }
  if (!state) {
    throw new Error('State is required.')
  }
  if (!isValidIndianPin(postal_code)) {
    throw new Error('Please enter a valid 6-digit Indian PIN code.')
  }

  return {
    label,
    recipient_name,
    phone,
    address_line1,
    address_line2: address_line2 || null,
    locality,
    city,
    district,
    state,
    postal_code,
    landmark: landmark || null,
    country: 'India',
    delivery_instructions: delivery_instructions || null,
    is_default: Boolean(payload.is_default),
  }
}

export const addressService = {
  async listAddresses(userId) {
    if (!userId) return []

    const { data, error } = await supabase
      .from('addresses')
      .select(ADDRESS_COLUMNS)
      .eq('user_id', userId)
      .order('is_default', { ascending: false })
      .order('created_at', { ascending: false })

    if (error) {
      throw new Error(`Unable to load addresses: ${error.message}`)
    }

    return data || []
  },

  async createAddress(userId, payload) {
    if (!userId) {
      throw new Error('Please sign in to save an address.')
    }

    const clean = validateAddressPayload(payload)

    // If first address for this customer, automatically mark as default
    const existing = await this.listAddresses(userId)
    const shouldBeDefault = clean.is_default || existing.length === 0

    if (shouldBeDefault && existing.some((addr) => addr.is_default)) {
      const { error: clearErr } = await supabase
        .from('addresses')
        .update({ is_default: false })
        .eq('user_id', userId)
        .eq('is_default', true)

      if (clearErr) {
        throw new Error(`Unable to update default address: ${clearErr.message}`)
      }
    }

    const { data, error } = await supabase
      .from('addresses')
      .insert({
        ...clean,
        user_id: userId,
        is_default: shouldBeDefault,
      })
      .select(ADDRESS_COLUMNS)
      .single()

    if (error) {
      throw new Error(`Unable to save address: ${error.message}`)
    }

    return data
  },

  async updateAddress(userId, addressId, payload) {
    if (!userId || !addressId) {
      throw new Error('Address ID is required.')
    }

    const clean = validateAddressPayload(payload)

    if (clean.is_default) {
      const { error: clearErr } = await supabase
        .from('addresses')
        .update({ is_default: false })
        .eq('user_id', userId)
        .eq('is_default', true)
        .neq('id', addressId)

      if (clearErr) {
        throw new Error(`Unable to update default address: ${clearErr.message}`)
      }
    }

    const { data, error } = await supabase
      .from('addresses')
      .update(clean)
      .eq('id', addressId)
      .eq('user_id', userId)
      .select(ADDRESS_COLUMNS)
      .single()

    if (error) {
      throw new Error(`Unable to update address: ${error.message}`)
    }

    return data
  },

  async setDefaultAddress(userId, addressId) {
    if (!userId || !addressId) {
      throw new Error('Address ID is required.')
    }

    const { error: clearErr } = await supabase
      .from('addresses')
      .update({ is_default: false })
      .eq('user_id', userId)
      .eq('is_default', true)

    if (clearErr) {
      throw new Error(`Unable to clear previous default: ${clearErr.message}`)
    }

    const { data, error } = await supabase
      .from('addresses')
      .update({ is_default: true })
      .eq('id', addressId)
      .eq('user_id', userId)
      .select(ADDRESS_COLUMNS)
      .single()

    if (error) {
      throw new Error(`Unable to set default address: ${error.message}`)
    }

    return data
  },

  async deleteAddress(userId, addressId) {
    if (!userId || !addressId) {
      throw new Error('Address ID is required.')
    }

    const { error } = await supabase
      .from('addresses')
      .delete()
      .eq('id', addressId)
      .eq('user_id', userId)

    if (error) {
      throw new Error(`Unable to delete address: ${error.message}`)
    }

    // Ensure a remaining address becomes default if the default was deleted
    const remaining = await this.listAddresses(userId)
    if (remaining.length > 0 && !remaining.some((addr) => addr.is_default)) {
      await this.setDefaultAddress(userId, remaining[0].id).catch(() => {})
    }
  },
}
