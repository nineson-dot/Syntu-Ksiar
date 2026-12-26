import { supabase } from '../lib/supabase.js'
import { deliveryStaffService } from './deliveryStaffService.js'
import { deliveryAreaService } from './deliveryAreaService.js'

export const ORDER_STATUS_LABELS = {
  pending: 'Pending',
  confirmed: 'Confirmed',
  processing: 'Processing',
  ready_for_dispatch: 'Packed',
  out_for_delivery: 'Out for Delivery',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
}

export const ALLOWED_NEXT_ORDER_STATUSES = {
  pending: ['confirmed', 'cancelled'],

  confirmed: ['processing', 'cancelled'],

  processing: ['cancelled'],

  ready_for_dispatch: ['cancelled'],

  out_for_delivery: ['cancelled'],

  delivered: [],

  cancelled: [],
}
export const PAYMENT_STATUS_LABELS = {
  pending: 'Payment Pending',
  paid: 'Paid',
  failed: 'Failed',
  refunded: 'Refunded',
}

export const DELIVERY_STATUS_LABELS = {
  assigned: 'Assigned',
  accepted: 'Accepted',
  rejected: 'Rejected',
  in_transit: 'In Transit',
  delivered: 'Delivered',
  failed: 'Failed',
}

const ACTIVE_DELIVERY_STATUSES = new Set(['assigned', 'accepted', 'in_transit'])

const ORDER_CORE_FIELDS = `
  id,
  order_number,
  user_id,
  address_id,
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
  shipping_country,
  status,
  subtotal,
  delivery_fee,
  tax_amount,
  discount_amount,
  total_amount,
  notes,
  cancelled_reason,
  created_at,
  updated_at,
  items:order_items (
    id,
    product_id,
    product_name,
    product_image_url,
    unit_price,
    quantity,
    line_total
  ),
  payments:payments (
    id,
    amount,
    currency,
    payment_method,
    payment_status,
    transaction_reference,
    notes,
    paid_at,
    verified_by,
    verified_at,
    created_at,
    updated_at
  )
`

// Customer-safe select: includes delivery progress timestamps WITHOUT staff profile PII
const CUSTOMER_ORDER_SELECT = `
  ${ORDER_CORE_FIELDS},
  deliveries:deliveries (
    id,
    status,
    assigned_at,
    accepted_at,
    rejected_at,
    started_at,
    delivered_at,
    delivery_notes,
    created_at
  )
`

// Admin-only select: includes customer profile and assigned delivery staff details
const ADMIN_ORDER_SELECT = `
  ${ORDER_CORE_FIELDS},
  customer:profiles!orders_user_id_fkey (
    id,
    full_name,
    email,
    phone
  ),
  deliveries:deliveries (
    id,
    delivery_staff_id,
    assigned_by,
    status,
    assigned_at,
    accepted_at,
    rejected_at,
    rejection_reason,
    started_at,
    delivered_at,
    delivery_notes,
    created_at,
    staff:profiles!deliveries_delivery_staff_id_fkey (
      id,
      full_name,
      phone,
      email
    )
  )
`

function normalizeOrder(row) {
  if (!row) return null
  const payments = [...(row.payments || [])].sort(
    (a, b) => new Date(b.created_at) - new Date(a.created_at)
  )
  const deliveries = [...(row.deliveries || [])].sort(
    (a, b) => new Date(b.assigned_at || b.created_at) - new Date(a.assigned_at || a.created_at)
  )
  const activeDelivery =
    deliveries.find((d) => ACTIVE_DELIVERY_STATUSES.has(d.status)) || null

  return {
    ...row,
    subtotal: Number(row.subtotal ?? 0),
    delivery_fee: Number(row.delivery_fee ?? 0),
    tax_amount: Number(row.tax_amount ?? 0),
    discount_amount: Number(row.discount_amount ?? 0),
    total_amount: Number(row.total_amount ?? 0),
    items: (row.items || []).map((item) => ({
      ...item,
      unit_price: Number(item.unit_price ?? 0),
      quantity: Number(item.quantity ?? 0),
      line_total: Number(item.line_total ?? 0),
    })),
    payments: payments.map((p) => ({
      ...p,
      amount: Number(p.amount ?? 0),
    })),
    latestPayment: payments[0] || null,
    deliveries,
    latestDelivery: deliveries[0] || null,
    activeDelivery,
  }
}

export const orderService = {

    // =========================================
  // CREATE ONLINE UPI ORDER
  // =========================================

  async placeUpiOrderFromCart({
    addressId,
    notes = '',
    idempotencyKey,
    mode,
  }) {

    if (!addressId) {

      throw new Error(
        'Please select a delivery address.'
      )

    }

    if (!idempotencyKey) {

      throw new Error(
        'Invalid checkout reference.'
      )

    }

    if (!['test', 'live'].includes(mode)) {

      throw new Error(
        'Online payments are currently unavailable.'
      )

    }

    const { data, error } = await supabase.rpc(
      'create_upi_order_from_cart',
      {
        p_address_id: addressId,

        p_notes: (notes || '').trim() || null,

        p_idempotency_key: idempotencyKey,

        p_expected_mode: mode,
      }
    )

    if (error) {

      throw new Error(
        error.message || 'Unable to create UPI order.'
      )

    }

    return data
  },
  /**
   * Places an order atomically on the server via public.create_order_from_cart().
   * Never sends prices or totals from the client.
   */
  async placeOrderFromCart({
    addressId,
    paymentMethod,
    notes = '',
    idempotencyKey = null,
  }) {
    if (!addressId) {
      throw new Error('Please select a delivery address.')
    }
    if (!paymentMethod) {
      throw new Error('Please select a payment method.')
    }

    const { data, error } = await supabase.rpc('create_order_from_cart', {
      p_address_id: addressId,
      p_payment_method: paymentMethod,
      p_notes: (notes || '').trim() || null,
      p_idempotency_key: idempotencyKey || null,
    })

    if (error) {
      throw new Error(error.message || 'Unable to place your order.')
    }

    return data
  },

  /**
   * Customer-safe order detail lookup (scoped by RLS; never exposes staff profiles).
   */
  async getOrderById(orderId) {
    if (!orderId) return null

    const { data, error } = await supabase
      .from('orders')
      .select(CUSTOMER_ORDER_SELECT)
      .eq('id', orderId)
      .maybeSingle()

    if (error) {
      throw new Error(`Unable to load order: ${error.message}`)
    }

    return normalizeOrder(data)
  },

  /**
   * Customer order history (scoped by RLS to auth.uid()).
   */
  async listMyOrders(userId) {
    if (!userId) return []

    const { data, error } = await supabase
      .from('orders')
      .select(CUSTOMER_ORDER_SELECT)
      .eq('user_id', userId)
      .order('created_at', { ascending: false })

    if (error) {
      throw new Error(`Unable to load your orders: ${error.message}`)
    }

    return (data || []).map(normalizeOrder)
  },

  /**
   * Admin-only full order listing with customer, items, payments, and deliveries.
   */
  async listAdminOrders() {
    const { data, error } = await supabase
      .from('orders')
      .select(ADMIN_ORDER_SELECT)
      .order('created_at', { ascending: false })

    if (error) {
      throw new Error(`Unable to load orders: ${error.message}`)
    }

    return (data || []).map(normalizeOrder)
  },


  // =========================================
// ADMIN ORDER NOTIFICATION SUMMARY
// =========================================

async listAdminOrderSummaries() {
  const pageSize = 100
  const summaries = new Map()

  let offset = 0

  while (true) {
    const { data, error } = await supabase
      .from('orders')
      .select(`
        id,
        order_number,
        status,
        created_at,
        payments (
          payment_status,
          created_at
        )
      `)
      .in('status', ['pending', 'confirmed'])
      .order('created_at', { ascending: false })
      .order('id', { ascending: true })
      .range(offset, offset + pageSize - 1)

    if (error) {
      throw new Error(
        `Unable to load order summaries: ${error.message}`
      )
    }

    const rows = data || []

    for (const order of rows) {
      const payments = [...(order.payments || [])].sort(
        (a, b) =>
          new Date(b.created_at) - new Date(a.created_at)
      )

      summaries.set(order.id, {
        id: order.id,
        order_number: order.order_number,
        status: order.status,
        created_at: order.created_at,
        paymentStatus:
          payments[0]?.payment_status || 'pending',
      })
    }

    if (rows.length < pageSize) {
      break
    }

    offset += pageSize
  }

  return [...summaries.values()]
},

  async updateOrderStatus(orderId, nextStatus, cancelledReason = '') {
    const updates = { status: nextStatus }
    if (nextStatus === 'cancelled' && cancelledReason.trim()) {
      updates.cancelled_reason = cancelledReason.trim()
    }

    const { data, error } = await supabase
      .from('orders')
      .update(updates)
      .eq('id', orderId)
      .select(ADMIN_ORDER_SELECT)
      .single()

    if (error) {
      throw new Error(`Unable to update order status: ${error.message}`)
    }

    return normalizeOrder(data)
  },

  /**
   * Admin-only list of active delivery staff accounts.
   */
  // =========================================
// LOAD ELIGIBLE DELIVERY STAFF
// =========================================

async listActiveDeliveryStaff() {

  const [staffRecords, deliveryAreas] =
    await Promise.all([

      deliveryStaffService.listStaff(),

      deliveryAreaService.listDeliveryAreas(),

    ])

  const activeAreas = deliveryAreas.filter(
    (area) => area.active === true
  )

  return staffRecords

    // Only active and available staff

    .filter(
      (staff) =>
        staff.is_active === true &&
        staff.availability === 'available'
    )

    .map((staff) => {

      // Load registered preferred areas

      const preferredAreas = activeAreas.filter(
        (area) =>
          (staff.areaIds || []).includes(area.id)
      )

      // Extract preferred districts

      const districts = [
        ...new Set(
          preferredAreas
            .map((area) => area.district)
            .filter(Boolean)
        ),
      ]

      // Count unfinished deliveries

      const activeAssignments =
        (staff.deliveries || []).filter(
          (delivery) =>
            [
              'assigned',
              'accepted',
              'in_transit',
            ].includes(delivery.status) &&
            delivery.orderStatus !== 'cancelled'
        )

      // Check whether staff is currently delivering

      const onDelivery = activeAssignments.some(
        (delivery) =>
          delivery.status === 'in_transit'
      )

      return {

        id: staff.id,

        full_name: staff.full_name,

        email: staff.email,

        phone: staff.phone,

        availability: staff.availability,

        preferredAreas,

        districts,

        activeAssignmentCount:
          activeAssignments.length,

        onDelivery,

      }

    })

    // Sort by workload, then by name

    .sort((a, b) =>

      a.activeAssignmentCount -
        b.activeAssignmentCount ||

      String(a.full_name || '').localeCompare(
        String(b.full_name || '')
      )

    )

},

  /**
   * Admin-only delivery assignment. Enforced by DB trigger validate_delivery_assignment()
   * and unique index uq_deliveries_one_active_per_order.
   */
  async assignDelivery({ orderId, deliveryStaffId, assignedBy = null }) {
    if (!orderId || !deliveryStaffId) {
      throw new Error('Order and delivery staff member are required.')
    }

    const { data, error } = await supabase
      .from('deliveries')
      .insert({
        order_id: orderId,
        delivery_staff_id: deliveryStaffId,
        assigned_by: assignedBy || null,
        status: 'assigned',
      })
      .select('id, order_id, delivery_staff_id, status, assigned_at')
      .single()

    if (error) {
      if (error.code === '23505') {
        throw new Error(
          'This order already has an active delivery assignment.'
        )
      }
      throw new Error(`Unable to assign delivery: ${error.message}`)
    }

    return data
  },

  async listAdminPayments() {
    const { data, error } = await supabase
      .from('payments')
      .select(
        `
        id,
        order_id,
        user_id,
        amount,
        currency,
        payment_method,
        payment_status,
        transaction_reference,
        notes,
        paid_at,
        verified_by,
        verified_at,
        created_at,
        updated_at,
        order:orders (
          id,
          order_number,
          status,
          total_amount,
          shipping_recipient_name,
          shipping_phone,
          created_at
        ),
        customer:profiles!payments_user_id_fkey (
          id,
          full_name,
          email,
          phone
        ),
        verifier:profiles!payments_verified_by_fkey (
          id,
          full_name,
          email
        )
      `
      )
      .order('created_at', { ascending: false })

    if (error) {
      throw new Error(`Unable to load payments: ${error.message}`)
    }

    return (data || []).map((p) => ({
      ...p,
      amount: Number(p.amount ?? 0),
    }))
  },

  /**
   * Admin-only manual payment recording via public.admin_record_payment().
   */
  async recordManualPayment({
    paymentId,
    status,
    transactionReference = '',
    notes = '',
  }) {
    if (!paymentId) {
      throw new Error('Payment ID is required.')
    }

    const { data, error } = await supabase.rpc('admin_record_payment', {
      p_payment_id: paymentId,
      p_status: status,
      p_transaction_reference: (transactionReference || '').trim() || null,
      p_notes: (notes || '').trim() || null,
    })

    if (error) {
      throw new Error(error.message || 'Unable to record payment update.')
    }

    return data
  },
}
