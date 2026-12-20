import { supabase } from '../lib/supabase.js'
import { productService } from './productService.js'
import { storeSettingsService } from './storeSettingsService.js'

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

/**
 * Selects one canonical payment record per order to avoid double-counting.
 */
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

export const dashboardService = {
  async getAdminDashboardSummary() {
    await requireAdmin()

    const [orders, payments, products, profiles, deliveries, settings] =
      await Promise.all([
        fetchAllPaginated(
          () =>
            supabase
              .from('orders')
              .select(`
                id,
                order_number,
                status,
                total_amount,
                subtotal,
                delivery_fee,
                discount_amount,
                shipping_recipient_name,
                shipping_city,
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
        productService.listProducts(),
        fetchAllPaginated(
          () =>
            supabase
              .from('profiles')
              .select('id, role, is_active')
              .order('id'),
          'profiles'
        ),
        fetchAllPaginated(
          () =>
            supabase
              .from('deliveries')
              .select('id, order_id, delivery_staff_id, status')
              .order('id'),
          'deliveries'
        ),
        storeSettingsService.getAdminStoreSettings(),
      ])

    const orderPaymentMap = buildOrderPaymentMap(payments)
    const orderById = new Map(orders.map((o) => [o.id, o]))

    const enrichedOrders = orders.map((order) => {
      const payment = orderPaymentMap.get(order.id) || null
      return {
        ...order,
        total_amount: Number(order.total_amount ?? 0),
        payment_status: payment?.payment_status || 'pending',
        payment_method: payment?.payment_method || null,
        transaction_reference: payment?.transaction_reference || null,
        paid_at: payment?.paid_at || null,
      }
    })

    // Revenue: paid payments on non-cancelled orders (avoids cancelled & unpaid)
    const paidNonCancelledOrders = enrichedOrders.filter(
      (order) =>
        order.status !== 'cancelled' && order.payment_status === 'paid'
    )

    const totalRevenue = paidNonCancelledOrders.reduce(
      (sum, order) => sum + Number(order.total_amount || 0),
      0
    )

    const completedSales = paidNonCancelledOrders
      .filter((order) => order.status === 'delivered')
      .reduce((sum, order) => sum + Number(order.total_amount || 0), 0)

    const pendingOrdersCount = enrichedOrders.filter(
      (order) => order.status === 'pending'
    ).length

    const unpaidPaymentsCount = enrichedOrders.filter(
      (order) =>
        order.status !== 'cancelled' &&
        (order.payment_status === 'pending' || order.payment_status === 'failed')
    ).length

    const awaitingRefundOrders = enrichedOrders.filter(
      (order) =>
        order.status === 'cancelled' && order.payment_status === 'paid'
    )

    // Products & stock
    const defaultLowStock = Number(settings.low_stock_threshold ?? 5)
    const lowStockProducts = products.filter((product) => {
      const stock = Number(product.stock_quantity ?? 0)
      const threshold = Number(product.low_stock_threshold ?? defaultLowStock)
      return stock > 0 && stock <= threshold
    })
    const outOfStockProducts = products.filter(
      (product) => Number(product.stock_quantity ?? 0) === 0
    )

    // Customers & delivery staff
    const activeCustomersCount = profiles.filter(
      (p) => p.role === 'customer' && p.is_active === true
    ).length
    const totalCustomersCount = profiles.filter(
      (p) => p.role === 'customer'
    ).length

    const activeDeliveryStaff = profiles.filter(
      (p) => p.role === 'delivery_staff' && p.is_active === true
    )
    const busyStaffIds = new Set(
      deliveries
        .filter((d) => {
          const ord = orderById.get(d.order_id)
          return d.status === 'in_transit' && ord?.status !== 'cancelled'
        })
        .map((d) => d.delivery_staff_id)
    )
    const availableDeliveryStaffCount = activeDeliveryStaff.filter(
      (s) => !busyStaffIds.has(s.id)
    ).length

    // Last 7 days paid revenue (excluding cancelled orders)
    const salesOverview = Array.from({ length: 7 }, (_, index) => {
      const date = new Date()
      date.setDate(date.getDate() - (6 - index))
      const key = localDateKey(date)

      const sales = paidNonCancelledOrders
        .filter((order) => localDateKey(order.created_at) === key)
        .reduce((sum, order) => sum + Number(order.total_amount || 0), 0)

      return {
        key,
        label: date.toLocaleDateString('en-IN', {
          day: 'numeric',
          month: 'short',
        }),
        sales,
      }
    })

    // Order status breakdown
    const totalOrdersCount = enrichedOrders.length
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
      const count = enrichedOrders.filter((order) =>
        group.values.includes(order.status)
      ).length
      return {
        ...group,
        count,
        percentage: totalOrdersCount > 0 ? (count / totalOrdersCount) * 100 : 0,
      }
    })

    // Recent orders & recent payments
    const recentOrders = enrichedOrders.slice(0, 5)
    const recentPayments = payments.slice(0, 5).map((payment) => {
      const order = orderById.get(payment.order_id)
      return {
        ...payment,
        amount: Number(payment.amount ?? order?.total_amount ?? 0),
        order_number: order?.order_number || payment.order_id,
      }
    })

    return {
      metrics: {
        totalRevenue,
        completedSales,
        totalOrders: totalOrdersCount,
        pendingOrders: pendingOrdersCount,
        unpaidPayments: unpaidPaymentsCount,
        totalProducts: products.length,
        activeCustomers: activeCustomersCount,
        totalCustomers: totalCustomersCount,
        activeDeliveryStaff: activeDeliveryStaff.length,
        availableDeliveryStaff: availableDeliveryStaffCount,
        lowStockCount: lowStockProducts.length,
        outOfStockCount: outOfStockProducts.length,
        awaitingRefundCount: awaitingRefundOrders.length,
      },
      settings,
      salesOverview,
      orderStatusBreakdown,
      recentOrders,
      recentPayments,
      lowStockProducts: [...lowStockProducts]
        .sort((a, b) => Number(a.stock_quantity) - Number(b.stock_quantity))
        .slice(0, 5),
    }
  },
}
