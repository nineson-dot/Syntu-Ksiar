import { supabase } from '../lib/supabase.js'
import { deliveryAreaService } from './deliveryAreaService.js'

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

async function fetchAllPaginated(buildQuery, label) {
  const rows = []
  const pageSize = 500

  for (let from = 0; ; from += pageSize) {
    const { data, error } = await buildQuery().range(from, from + pageSize - 1)
    if (error) {
      throw new Error(`Unable to load ${label}: ${error.message}`)
    }
    rows.push(...(data || []))
    if (!data || data.length < pageSize) {
      break
    }
  }

  return rows
}

function localDateKey(value) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-')
}

function buildOrderPaymentMap(payments = []) {
  const map = new Map()
  const priority = { paid: 4, refunded: 3, pending: 2, failed: 1 }

  for (const payment of payments) {
    const existing = map.get(payment.order_id)
    if (!existing) {
      map.set(payment.order_id, payment)
      continue
    }

    const currPrio = priority[payment.payment_status] || 0
    const prevPrio = priority[existing.payment_status] || 0
    const currTime = new Date(payment.updated_at || payment.created_at || 0).getTime()
    const prevTime = new Date(existing.updated_at || existing.created_at || 0).getTime()

    if (currPrio > prevPrio || (currPrio === prevPrio && currTime > prevTime)) {
      map.set(payment.order_id, payment)
    }
  }

  return map
}

export const reportService = {
  async getSalesReport({ startDate = '', endDate = '' } = {}) {
    await requireAdmin()

    if (startDate && endDate && startDate > endDate) {
      throw new Error('Start date cannot be later than end date.')
    }

    const [orders, payments, orderItems, deliveryAreas] = await Promise.all([
      fetchAllPaginated(
        () =>
          supabase
            .from('orders')
            .select(`
              id,
              order_number,
              status,
              subtotal,
              discount_amount,
              delivery_fee,
              tax_amount,
              total_amount,
              shipping_recipient_name,
              shipping_locality,
              shipping_city,
              shipping_district,
              shipping_postal_code,
              created_at
            `)
            .order('created_at', { ascending: false })
            .order('id', { ascending: false }),
        'orders'
      ),
      fetchAllPaginated(
        () =>
          supabase
            .from('payments')
            .select(`
              id,
              order_id,
              payment_method,
              payment_status,
              amount,
              transaction_reference,
              paid_at,
              created_at,
              updated_at
            `)
            .order('created_at', { ascending: false })
            .order('id', { ascending: false }),
        'payments'
      ),
      fetchAllPaginated(
        () =>
          supabase
            .from('order_items')
            .select(`
              id,
              order_id,
              product_id,
              product_name,
              unit_price,
              quantity,
              line_total
            `)
            .order('id'),
        'order items'
      ),
      deliveryAreaService.listDeliveryAreas(),
    ])

    const orderPaymentMap = buildOrderPaymentMap(payments)

    const areaByDistrictPin = new Map()
    for (const area of deliveryAreas) {
      const key = `${String(area.district || '').trim().toLowerCase()}|${String(
        area.pincode || ''
      ).trim()}`
      if (!areaByDistrictPin.has(key)) {
        areaByDistrictPin.set(key, area)
      }
    }

    // Filter orders by inclusive local date range
    const filteredOrders = orders
      .filter((order) => {
        const key = localDateKey(order.created_at)
        if (!key) return false
        return (
          (!startDate || key >= startDate) && (!endDate || key <= endDate)
        )
      })
      .map((order) => {
        const payment = orderPaymentMap.get(order.id) || null
        const areaKey = `${String(order.shipping_district || '')
          .trim()
          .toLowerCase()}|${String(order.shipping_postal_code || '').trim()}`
        const matchedArea = areaByDistrictPin.get(areaKey) || null

        const areaLabel = matchedArea
          ? [matchedArea.hub, matchedArea.district, matchedArea.pincode]
              .filter(Boolean)
              .join(', ')
          : [
              order.shipping_locality || order.shipping_city,
              order.shipping_district,
              order.shipping_postal_code,
            ]
              .filter(Boolean)
              .join(', ') || 'Store Pickup / Unspecified'

        return {
          ...order,
          total_amount: Number(order.total_amount ?? 0),
          payment_method: payment?.payment_method || 'unknown',
          payment_status: payment?.payment_status || 'pending',
          payment_amount: Number(payment?.amount ?? order.total_amount ?? 0),
          transaction_reference: payment?.transaction_reference || '',
          area_label: areaLabel,
        }
      })

    const nonCancelledOrders = filteredOrders.filter(
      (order) => order.status !== 'cancelled'
    )

    const paidNonCancelledOrders = nonCancelledOrders.filter(
      (order) => order.payment_status === 'paid'
    )

    const deliveredPaidOrders = paidNonCancelledOrders.filter(
      (order) => order.status === 'delivered'
    )

    const refundedOrders = filteredOrders.filter(
      (order) => order.payment_status === 'refunded'
    )

    const awaitingRefundOrders = filteredOrders.filter(
      (order) =>
        order.status === 'cancelled' && order.payment_status === 'paid'
    )

    // Total Sales (Order Value of non-cancelled orders) vs Paid Revenue
    const totalSales = nonCancelledOrders.reduce(
      (sum, order) => sum + order.total_amount,
      0
    )

    const totalRevenue = paidNonCancelledOrders.reduce(
      (sum, order) => sum + order.total_amount,
      0
    )

    const completedSales = deliveredPaidOrders.reduce(
      (sum, order) => sum + order.total_amount,
      0
    )

    const totalRefunds = refundedOrders.reduce(
      (sum, order) => sum + order.payment_amount,
      0
    )

    const awaitingRefundAmount = awaitingRefundOrders.reduce(
      (sum, order) => sum + order.total_amount,
      0
    )

    // Order Status Breakdown
    const orderCount = filteredOrders.length
    const orderStatusBreakdown = [
      { label: 'Pending', values: ['pending'], color: 'bg-amber-400' },
      {
        label: 'Processing',
        values: ['confirmed', 'processing', 'ready_for_dispatch'],
        color: 'bg-secondary-green',
      },
      {
        label: 'Out for Delivery',
        values: ['out_for_delivery'],
        color: 'bg-blue-400',
      },
      { label: 'Delivered', values: ['delivered'], color: 'bg-green-600' },
      { label: 'Cancelled', values: ['cancelled'], color: 'bg-red-400' },
    ].map((group) => {
      const count = filteredOrders.filter((order) =>
        group.values.includes(order.status)
      ).length
      return {
        ...group,
        count,
        percentage: orderCount > 0 ? (count / orderCount) * 100 : 0,
      }
    })

    // Payment Status Breakdown (all payment methods, deduplicated per order)
    const paymentStatusBreakdown = [
      { label: 'Paid', value: 'paid', style: 'bg-green-100 text-green-800' },
      { label: 'Pending', value: 'pending', style: 'bg-amber-100 text-amber-800' },
      { label: 'Failed', value: 'failed', style: 'bg-red-100 text-red-800' },
      {
        label: 'Refunded',
        value: 'refunded',
        style: 'bg-light-green text-primary-green',
      },
    ].map((group) => {
      const matching = filteredOrders.filter(
        (order) => order.payment_status === group.value
      )
      return {
        ...group,
        count: matching.length,
        amount: matching.reduce(
          (sum, order) =>
            sum +
            (group.value === 'refunded'
              ? order.payment_amount
              : order.total_amount),
          0
        ),
      }
    })

    // Top-Selling Products (from paid non-cancelled orders to match revenue)
    const paidOrderIds = new Set(paidNonCancelledOrders.map((o) => o.id))
    const productMap = new Map()

    for (const item of orderItems) {
      if (!paidOrderIds.has(item.order_id)) continue

      const key =
        item.product_id ||
        String(item.product_name || '').trim().toLowerCase()
      const qty = Number(item.quantity || 0)
      const lineTotal =
        item.line_total !== null && item.line_total !== undefined
          ? Number(item.line_total)
          : Number(item.unit_price || 0) * qty

      const prev = productMap.get(key) || {
        name: item.product_name || 'Unnamed Product',
        quantity: 0,
        sales: 0,
      }

      productMap.set(key, {
        ...prev,
        quantity: prev.quantity + qty,
        sales: prev.sales + lineTotal,
      })
    }

    const topSellingProducts = Array.from(productMap.values()).sort(
      (a, b) => b.quantity - a.quantity || b.sales - a.sales
    )

    // Delivery Area Performance
    const areaMap = new Map()
    for (const order of filteredOrders) {
      const name = order.area_label
      const prev = areaMap.get(name) || {
        name,
        orders: 0,
        delivered: 0,
        cancelled: 0,
        revenue: 0,
      }

      const isDelivered = order.status === 'delivered'
      const isCancelled = order.status === 'cancelled'
      const isPaidRevenue =
        !isCancelled && order.payment_status === 'paid'

      areaMap.set(name, {
        ...prev,
        orders: prev.orders + 1,
        delivered: prev.delivered + (isDelivered ? 1 : 0),
        cancelled: prev.cancelled + (isCancelled ? 1 : 0),
        revenue: prev.revenue + (isPaidRevenue ? order.total_amount : 0),
      })
    }

    const deliveryAreaPerformance = Array.from(areaMap.values()).sort(
      (a, b) => b.orders - a.orders || b.revenue - a.revenue
    )

    return {
      summary: {
        totalSales,
        totalRevenue,
        completedSales,
        totalRefunds,
        orderCount,
        awaitingRefundCount: awaitingRefundOrders.length,
        awaitingRefundAmount,
      },
      orderStatusBreakdown,
      paymentStatusBreakdown,
      topSellingProducts,
      deliveryAreaPerformance,
      orders: filteredOrders,
    }
  },
}
