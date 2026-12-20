import { supabase } from '../lib/supabase.js'

const VALID_AVAILABILITY = ['available', 'off_duty']
const TERMINAL_HISTORY_STATUSES = ['delivered', 'failed', 'rejected']

async function requireDeliveryStaff(expectedStaffId = null) {
  const {
    data: { session },
    error: sessionError,
  } = await supabase.auth.getSession()

  if (sessionError || !session?.user) {
    throw new Error('Please sign in to your delivery staff account first.')
  }

  const callerId = session.user.id
  if (expectedStaffId && callerId !== expectedStaffId) {
    throw new Error('Access denied. You can only access your own delivery records.')
  }

  const [
    { data: isStaff, error: staffErr },
    { data: isActive, error: activeErr },
  ] = await Promise.all([
    supabase.rpc('is_delivery_staff'),
    supabase.rpc('is_active_user'),
  ])

  if (staffErr || activeErr || isStaff !== true || isActive !== true) {
    throw new Error('Access denied. Active delivery staff privileges are required.')
  }

  return callerId
}

async function loadAllPaginated(createQuery, errorLabel) {
  const records = []
  const pageSize = 200

  for (let start = 0; ; start += pageSize) {
    const { data, error } = await createQuery().range(
      start,
      start + pageSize - 1
    )

    if (error) {
      throw new Error(`${errorLabel}: ${error.message}`)
    }

    records.push(...(data || []))

    if (!data || data.length < pageSize) {
      break
    }
  }

  return records
}

export const deliveryPortalService = {
  /**
   * Loads all delivery assignments for the signed-in delivery staff member
   * (used by DeliveryDashboard).
   */
  async listMyDeliveries(staffId) {
    const callerId = await requireDeliveryStaff(staffId)

    return loadAllPaginated(
      () =>
        supabase
          .from('deliveries')
          .select(`
            id,
            order_id,
            delivery_staff_id,
            status,
            assigned_at,
            accepted_at,
            rejected_at,
            rejection_reason,
            started_at,
            delivered_at,
            delivery_notes,
            order:orders!deliveries_order_id_fkey (
              id,
              order_number,
              status,
              shipping_recipient_name,
              shipping_locality,
              shipping_city,
              shipping_district,
              shipping_postal_code,
              items:order_items (
                id,
                quantity
              )
            )
          `)
          .eq('delivery_staff_id', callerId)
          .order('assigned_at', { ascending: false })
          .order('id', { ascending: false }),
      'Unable to load delivery assignments'
    )
  },

  /**
   * Loads accepted, in-transit, delivered, and failed assignments with full
   * shipping details (used by AssignedOrders).
   */
  async listAssignedOrders(staffId) {
    const callerId = await requireDeliveryStaff(staffId)

    return loadAllPaginated(
      () =>
        supabase
          .from('deliveries')
          .select(`
            id,
            order_id,
            delivery_staff_id,
            status,
            assigned_at,
            accepted_at,
            started_at,
            delivered_at,
            delivery_notes,
            order:orders!deliveries_order_id_fkey (
              id,
              order_number,
              status,
              created_at,
              shipping_recipient_name,
              shipping_phone,
              shipping_address_line1,
              shipping_address_line2,
              shipping_locality,
              shipping_city,
              shipping_district,
              shipping_state,
              shipping_postal_code,
              shipping_landmark,
              items:order_items (
                id,
                product_name,
                quantity
              )
            )
          `)
          .eq('delivery_staff_id', callerId)
          .in('status', ['accepted', 'in_transit', 'delivered', 'failed'])
          .order('assigned_at', { ascending: false })
          .order('id', { ascending: false }),
      'Unable to load assigned orders'
    )
  },

  /**
   * Loads terminal delivery history (delivered by default; optionally failed/rejected).
   */
  async listDeliveryHistory(staffId, { statuses = ['delivered'] } = {}) {
    const callerId = await requireDeliveryStaff(staffId)

    const validStatuses = (Array.isArray(statuses) ? statuses : ['delivered'])
      .filter((s) => TERMINAL_HISTORY_STATUSES.includes(s))

    const targetStatuses =
      validStatuses.length > 0 ? validStatuses : ['delivered']

    return loadAllPaginated(
      () =>
        supabase
          .from('deliveries')
          .select(`
            id,
            order_id,
            delivery_staff_id,
            status,
            assigned_at,
            accepted_at,
            rejected_at,
            rejection_reason,
            started_at,
            delivered_at,
            delivery_notes,
            order:orders!deliveries_order_id_fkey (
              id,
              order_number,
              shipping_recipient_name,
              shipping_locality,
              shipping_city,
              shipping_district,
              shipping_postal_code,
              items:order_items (
                id,
                product_name,
                quantity
              )
            )
          `)
          .eq('delivery_staff_id', callerId)
          .in('status', targetStatuses)
          .order('delivered_at', { ascending: false, nullsFirst: false })
          .order('assigned_at', { ascending: false })
          .order('id', { ascending: false }),
      'Unable to load delivery history'
    )
  },

  /**
   * Reads the signed-in staff member's availability setting.
   */
  async getMyAvailability(staffId) {
    const callerId = await requireDeliveryStaff(staffId)

    const { data, error } = await supabase
      .from('delivery_staff_settings')
      .select('availability')
      .eq('staff_id', callerId)
      .maybeSingle()

    if (error) {
      return null
    }

    return data?.availability || null
  },

  /**
   * Updates the signed-in staff member's own availability ('available' | 'off_duty').
   * Staff can never update another staff member's availability.
   */
  async updateMyAvailability(staffId, availability) {
    const callerId = await requireDeliveryStaff(staffId)

    if (!VALID_AVAILABILITY.includes(availability)) {
      throw new Error('Availability must be either "available" or "off_duty".')
    }

    const { data, error } = await supabase
      .from('delivery_staff_settings')
      .upsert(
        {
          staff_id: callerId,
          availability,
        },
        { onConflict: 'staff_id' }
      )
      .select('staff_id, availability')
      .single()

    if (error) {
      throw new Error(`Unable to update availability: ${error.message}`)
    }

    return data.availability
  },

  /**
   * Accepts an assigned delivery (assigned -> accepted).
   */
  async acceptDelivery(deliveryId, staffId) {
    const callerId = await requireDeliveryStaff(staffId)

    if (!deliveryId) {
      throw new Error('Delivery ID is required.')
    }

    const { data, error } = await supabase
      .from('deliveries')
      .update({
        status: 'accepted',
        accepted_at: new Date().toISOString(),
      })
      .eq('id', deliveryId)
      .eq('delivery_staff_id', callerId)
      .eq('status', 'assigned')
      .select('id, status, accepted_at')
      .maybeSingle()

    if (error) {
      throw new Error(error.message)
    }

    if (!data || data.status !== 'accepted') {
      throw new Error('Assignment is no longer available.')
    }

    return data
  },

  /**
   * Rejects an assigned delivery (assigned -> rejected) with a required reason.
   */
  async rejectDelivery(deliveryId, staffId, reason = '') {
    const callerId = await requireDeliveryStaff(staffId)

    if (!deliveryId) {
      throw new Error('Delivery ID is required.')
    }

    const cleanReason = String(reason || '').trim()
    if (!cleanReason) {
      throw new Error('Please provide a reason for rejecting this delivery.')
    }

    const { data, error } = await supabase
      .from('deliveries')
      .update({
        status: 'rejected',
        rejected_at: new Date().toISOString(),
        rejection_reason: cleanReason,
      })
      .eq('id', deliveryId)
      .eq('delivery_staff_id', callerId)
      .eq('status', 'assigned')
      .select('id, status, rejected_at, rejection_reason')
      .maybeSingle()

    if (error) {
      throw new Error(error.message)
    }

    if (!data || data.status !== 'rejected') {
      throw new Error('Assignment could not be rejected. Please refresh and try again.')
    }

    return data
  },

  /**
   * Marks an accepted order as packed (orders.status -> ready_for_dispatch)
   * via public.mark_order_packed().
   */
  async markOrderPacked(orderId, staffId) {
    await requireDeliveryStaff(staffId)

    if (!orderId) {
      throw new Error('Order ID is required.')
    }

    const { data, error } = await supabase.rpc('mark_order_packed', {
      p_order_id: orderId,
    })

    if (error) {
      throw new Error(error.message)
    }

    if (data !== orderId) {
      throw new Error(
        'Unable to verify packing. Please refresh and check the order.'
      )
    }

    const { data: updatedOrder, error: orderError } = await supabase
      .from('orders')
      .select('status')
      .eq('id', orderId)
      .maybeSingle()

    if (orderError || !updatedOrder || updatedOrder.status !== 'ready_for_dispatch') {
      throw new Error(
        'The update was submitted, but the order status could not be verified. Please refresh and contact the administrator if needed.'
      )
    }

    return updatedOrder
  },

  /**
   * Transitions an accepted delivery to in_transit (orders.status -> out_for_delivery).
   */
  async startDelivery(deliveryId, orderId, staffId) {
    const callerId = await requireDeliveryStaff(staffId)

    const { data, error } = await supabase
      .from('deliveries')
      .update({ status: 'in_transit' })
      .eq('id', deliveryId)
      .eq('delivery_staff_id', callerId)
      .eq('status', 'accepted')
      .select('id, status, started_at')
      .maybeSingle()

    if (error) {
      throw new Error(error.message)
    }

    if (!data || data.status !== 'in_transit') {
      throw new Error('Delivery status has changed. Please refresh and try again.')
    }

    const { data: updatedOrder, error: orderError } = await supabase
      .from('orders')
      .select('status')
      .eq('id', orderId)
      .maybeSingle()

    if (orderError || !updatedOrder || updatedOrder.status !== 'out_for_delivery') {
      throw new Error(
        'The update was submitted, but the order status could not be verified. Please refresh and contact the administrator if needed.'
      )
    }

    return data
  },

  /**
   * Transitions an in_transit delivery to delivered (orders.status -> delivered).
   */
  async completeDelivery(deliveryId, orderId, staffId, notes = '') {
    const callerId = await requireDeliveryStaff(staffId)

    const patch = { status: 'delivered' }
    const cleanNotes = String(notes || '').trim()
    if (cleanNotes) {
      patch.delivery_notes = cleanNotes
    }

    const { data, error } = await supabase
      .from('deliveries')
      .update(patch)
      .eq('id', deliveryId)
      .eq('delivery_staff_id', callerId)
      .eq('status', 'in_transit')
      .select('id, status, delivered_at, delivery_notes')
      .maybeSingle()

    if (error) {
      throw new Error(error.message)
    }

    if (!data || data.status !== 'delivered') {
      throw new Error('Delivery status has changed. Please refresh and try again.')
    }

    const { data: updatedOrder, error: orderError } = await supabase
      .from('orders')
      .select('status')
      .eq('id', orderId)
      .maybeSingle()

    if (orderError || !updatedOrder || updatedOrder.status !== 'delivered') {
      throw new Error(
        'The update was submitted, but the order status could not be verified. Please refresh and contact the administrator if needed.'
      )
    }

    return data
  },

  /**
   * Marks an accepted or in_transit delivery as failed with a required reason/notes.
   * Database trigger automatically reverts out_for_delivery orders back to processing.
   */
  async failDelivery(deliveryId, staffId, currentStatus, reason = '') {
    const callerId = await requireDeliveryStaff(staffId)

    if (!deliveryId) {
      throw new Error('Delivery ID is required.')
    }

    if (!['accepted', 'in_transit'].includes(currentStatus)) {
      throw new Error('Only accepted or in-transit deliveries can be marked as failed.')
    }

    const cleanReason = String(reason || '').trim()
    if (!cleanReason) {
      throw new Error('Please provide a failure reason or delivery note.')
    }

    const { data, error } = await supabase
      .from('deliveries')
      .update({
        status: 'failed',
        delivery_notes: cleanReason,
      })
      .eq('id', deliveryId)
      .eq('delivery_staff_id', callerId)
      .eq('status', currentStatus)
      .select('id, status, delivery_notes')
      .maybeSingle()

    if (error) {
      throw new Error(error.message)
    }

    if (!data || data.status !== 'failed') {
      throw new Error('Delivery status has changed. Please refresh and try again.')
    }

    return data
  },
}
