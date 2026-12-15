import { supabase } from '../lib/supabase.js'
import { ORDER_STATUS_LABELS } from './orderService.js'

const ADMIN_CUSTOMER_SELECT = `
  id,
  full_name,
  email,
  phone,
  role,
  is_active,
  created_at,
  addresses:addresses (
    id,
    label,
    address_line1,
    address_line2,
    locality,
    city,
    district,
    state,
    postal_code,
    country,
    is_default
  ),
  orders:orders!orders_user_id_fkey (
    id,
    order_number,
    total_amount,
    status,
    created_at,
    payments:payments (
      id,
      payment_status,
      created_at
    )
  )
`

const PAYMENT_DISPLAY_LABELS = {
  paid: 'Paid',
  pending: 'Pending',
  failed: 'Failed',
  refunded: 'Refunded',
}

function mapCustomerRecord(profile) {
  if (!profile) return null

  // Deduplicate addresses by id
  const addressMap = new Map()
  ;(profile.addresses || []).forEach((addr) => {
    if (!addr?.id || addressMap.has(addr.id)) return
    const addressParts = [
      addr.address_line1,
      addr.address_line2,
      addr.locality,
    ].filter(Boolean)

    addressMap.set(addr.id, {
      id: addr.id,
      type: addr.label || 'Home',
      address: addressParts.join(', '),
      city: [addr.city, addr.district].filter(Boolean).join(', '),
      state: addr.state || '',
      pincode: addr.postal_code || '',
      country: addr.country || 'India',
      isDefault: Boolean(addr.is_default),
    })
  })

  // Deduplicate orders by id so relational joins never double-count orders or spend
  const orderMap = new Map()
  ;(profile.orders || []).forEach((ord) => {
    if (!ord?.id || orderMap.has(ord.id)) return

    const sortedPayments = [...(ord.payments || [])].sort(
      (a, b) => new Date(b.created_at) - new Date(a.created_at)
    )
    const rawPayStatus = sortedPayments[0]?.payment_status || 'pending'

    orderMap.set(ord.id, {
      id: ord.order_number || ord.id,
      orderId: ord.id,
      date: ord.created_at,
      amount: Number(ord.total_amount ?? 0),
      status: ORDER_STATUS_LABELS[ord.status] || ord.status,
      paymentStatus: PAYMENT_DISPLAY_LABELS[rawPayStatus] || rawPayStatus,
    })
  })

  const orders = [...orderMap.values()].sort(
    (a, b) => new Date(b.date) - new Date(a.date)
  )

  return {
    id: profile.id,
    name: profile.full_name || 'Customer',
    email: profile.email || '',
    phone: profile.phone || 'Not provided',
    joinedAt: profile.created_at,
    status: profile.is_active ? 'active' : 'blocked',
    addresses: [...addressMap.values()],
    orders,
  }
}

export const customerService = {
  /**
   * Admin-only list of all customer profiles with deduplicated addresses & orders.
   */
  async listAdminCustomers() {
    const { data, error } = await supabase
      .from('profiles')
      .select(ADMIN_CUSTOMER_SELECT)
      .eq('role', 'customer')
      .order('created_at', { ascending: false })

    if (error) {
      throw new Error(`Unable to load customers: ${error.message}`)
    }

    return (data || []).map(mapCustomerRecord).filter(Boolean)
  },

  /**
   * Admin-only single customer lookup by profile UUID.
   */
  async getAdminCustomerById(customerId) {
    if (!customerId) return null

    const { data, error } = await supabase
      .from('profiles')
      .select(ADMIN_CUSTOMER_SELECT)
      .eq('id', customerId)
      .eq('role', 'customer')
      .maybeSingle()

    if (error) {
      throw new Error(`Unable to load customer details: ${error.message}`)
    }

    return mapCustomerRecord(data)
  },

  /**
   * Admin-only block/unblock for customer accounts ONLY (enforced by .eq('role', 'customer')
   * and database RLS + prevent_profile_privilege_escalation trigger).
   */
  async setCustomerActiveStatus(customerId, isActive) {
    if (!customerId) {
      throw new Error('Customer ID is required.')
    }

    const { data, error } = await supabase
      .from('profiles')
      .update({ is_active: Boolean(isActive) })
      .eq('id', customerId)
      .eq('role', 'customer')
      .select(ADMIN_CUSTOMER_SELECT)
      .single()

    if (error) {
      throw new Error(`Unable to update customer status: ${error.message}`)
    }

    return mapCustomerRecord(data)
  },
}
