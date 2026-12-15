import { supabase } from '../lib/supabase.js'

const DELIVERY_AREA_COLUMNS =
  'id, zone, district, hub, pincode, state, delivery_charge, is_active, created_at, updated_at'

function mapDeliveryArea(row) {
  if (!row) return null
  return {
    id: row.id,
    coverageType: 'pincode',
    state: row.state || 'Meghalaya',
    zone: row.zone,
    district: row.district,
    hub: row.hub,
    townVillage: row.hub,
    locality: '',
    pincode: row.pincode,
    deliveryCharge: Number(row.delivery_charge ?? 0),
    active: Boolean(row.is_active),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

function formatAreaError(error, fallback) {
  if (!error) return new Error(fallback)
  if (error.code === '23505') {
    return new Error(
      'This PIN code is already registered for the selected district.'
    )
  }
  return new Error(error.message || fallback)
}

export const deliveryAreaService = {
  async listDeliveryAreas() {
    const { data, error } = await supabase
      .from('delivery_areas')
      .select(DELIVERY_AREA_COLUMNS)
      .order('zone', { ascending: true })
      .order('district', { ascending: true })
      .order('pincode', { ascending: true })

    if (error) {
      throw formatAreaError(error, 'Unable to load delivery areas.')
    }

    return (data || []).map(mapDeliveryArea).filter(Boolean)
  },

  async createDeliveryArea({
    zone,
    district,
    hub,
    pincode,
    deliveryCharge,
    active = true,
  }) {
    const { data, error } = await supabase
      .from('delivery_areas')
      .insert({
        zone,
        district: String(district || '').trim(),
        hub: String(hub || '').trim(),
        pincode: String(pincode || '').trim(),
        state: 'Meghalaya',
        delivery_charge: Number(deliveryCharge),
        is_active: Boolean(active),
      })
      .select(DELIVERY_AREA_COLUMNS)
      .single()

    if (error) {
      throw formatAreaError(error, 'Unable to add delivery area.')
    }

    return mapDeliveryArea(data)
  },

  async updateDeliveryArea(
    id,
    { zone, district, hub, pincode, deliveryCharge, active }
  ) {
    const { data, error } = await supabase
      .from('delivery_areas')
      .update({
        zone,
        district: String(district || '').trim(),
        hub: String(hub || '').trim(),
        pincode: String(pincode || '').trim(),
        delivery_charge: Number(deliveryCharge),
        is_active: Boolean(active),
      })
      .eq('id', id)
      .select(DELIVERY_AREA_COLUMNS)
      .single()

    if (error) {
      throw formatAreaError(error, 'Unable to update delivery area.')
    }

    return mapDeliveryArea(data)
  },

  async replaceDeliveryArea(oldId, nextPayload) {
    const { error: deactErr } = await supabase
      .from('delivery_areas')
      .update({ is_active: false })
      .eq('id', oldId)

    if (deactErr) {
      throw formatAreaError(
        deactErr,
        'Unable to deactivate previous delivery area.'
      )
    }

    return this.createDeliveryArea(nextPayload)
  },

  async toggleDeliveryAreaStatus(id, nextActive) {
    const { data, error } = await supabase
      .from('delivery_areas')
      .update({ is_active: Boolean(nextActive) })
      .eq('id', id)
      .select(DELIVERY_AREA_COLUMNS)
      .single()

    if (error) {
      throw formatAreaError(error, 'Unable to update delivery area status.')
    }

    return mapDeliveryArea(data)
  },
}
