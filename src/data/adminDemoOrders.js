// Frontend test-order adapter.
// Remove when orders move to the backend.

const PREFIX = 'syntu-ksiar-customer-demo-orders-'

const STATUSES = [
  'pending',
  'confirmed',
  'processing',
  'packed',
  'out_for_delivery',
  'delivered',
  'cancelled',
]

function readOrders(key) {
  const raw = localStorage.getItem(key)
  const orders = raw ? JSON.parse(raw) : []

  return Array.isArray(orders) ? orders : []
}

// Convert customer orders into admin order format.

function toAdminOrder(order, accountId) {
  const address = order?.deliveryAddress

  if (
    order?.demo !== true ||
    order.accountId !== accountId ||
    typeof order.id !== 'string' ||
    !order.id.trim() ||
    !address ||
    !order.deliveryAreaId ||
    order.paymentMethod !== 'UPI' ||
    order.paymentStatus !== 'simulated_success' ||
    !STATUSES.includes(order.status) ||
    !Number.isFinite(Date.parse(order.createdAt)) ||
    !Array.isArray(order.items) ||
    !order.items.length ||
    ![
      order.deliveryCharge,
      order.totalPayable,
    ].every(
      (value) =>
        Number.isFinite(value) && value >= 0
    )
  ) {
    return null
  }

  if (
    !order.items.every(
      (item) =>
        item?.id != null &&
        typeof item.name === 'string' &&
        Number.isFinite(item.price) &&
        item.price >= 0 &&
        Number.isSafeInteger(item.quantity) &&
        item.quantity > 0
    )
  ) {
    return null
  }

  const subtotal = order.items.reduce(
    (sum, item) =>
      sum + item.price * item.quantity,
    0
  )

  if (
    !Number.isFinite(subtotal) ||
    Math.abs(
      subtotal +
        order.deliveryCharge -
        order.totalPayable
    ) > 0.000001
  ) {
    return null
  }

  const history =
    Array.isArray(order.history) &&
    order.history.length
      ? order.history
      : [
          {
            status: order.status,
            at: order.createdAt,
            note: 'Customer test order saved',
          },
        ]

  return {
    id: order.id,

    orderNumber:
      order.orderNumber || order.id,

    source: 'customer_demo',

    accountId,

    demo: true,

    customer: {
      name: address.fullName || '',

      email: '',

      phone: String(address.phone || ''),

      address: address.address || '',

      locality: address.locality || '',

      city: address.townVillage || '',

      district: address.district || '',

      state: address.state || '',

      pin: String(address.pincode || ''),

      country: address.country || 'India',

      landmark: address.landmark || '',

      deliveryInstructions:
        address.deliveryInstructions || '',

      deliveryAreaId: order.deliveryAreaId,
    },

    createdAt: order.createdAt,

    items: order.items,

    deliveryCharge: order.deliveryCharge,

    discount: 0,

    paymentMethod: 'UPI',

    paymentStatus: 'simulated_success',

    transactionReference:
      order.paymentReference || '',

    status: order.status,

    cancellationReason:
      order.cancellationReason || '',

    delivery: order.delivery || {},

    history,
  }
}

// Import customer test orders.

export function mergeCustomerDemoOrders(existing) {
  let migrated = false

  const previous = existing.map((order) => {
    if (
      order.id === 'SK-1005' &&
      order.transactionReference === 'DEMO-1005' &&
      order.paymentStatus === 'paid'
    ) {
      migrated = true

      return {
        ...order,
        demo: true,
        paymentStatus: 'simulated_success',
      }
    }

    return order
  })

  const knownIds = new Set(
    previous.map((order) => order.id)
  )

  const additions = []

  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i)

      if (!key?.startsWith(PREFIX)) {
        continue
      }

      const accountId = key.slice(PREFIX.length)

      try {
        for (const order of readOrders(key)) {
          const mapped = toAdminOrder(
            order,
            accountId
          )

          if (
            !mapped ||
            knownIds.has(mapped.id)
          ) {
            continue
          }

          knownIds.add(mapped.id)

          additions.push(mapped)
        }
      } catch {
        // Continue loading other customer orders.
      }
    }
  } catch {
    return migrated ? previous : existing
  }

  if (!additions.length) {
    return migrated ? previous : existing
  }

  return [...previous, ...additions].sort(
    (a, b) =>
      Date.parse(b.createdAt) -
      Date.parse(a.createdAt)
  )
}

// Synchronize admin order updates with customer orders.

export function syncCustomerDemoOrders(adminOrders) {
  for (const adminOrder of adminOrders) {
    if (
      adminOrder.source !== 'customer_demo' ||
      adminOrder.demo !== true ||
      !adminOrder.accountId ||
      !STATUSES.includes(adminOrder.status)
    ) {
      continue
    }

    const key = PREFIX + adminOrder.accountId

    try {
      const orders = readOrders(key)

      let changed = false

      const updated = orders.map((order) => {
        if (
          order?.id !== adminOrder.id ||
          order.accountId !== adminOrder.accountId ||
          order.demo !== true
        ) {
          return order
        }

        const next = {
          ...order,

          status: adminOrder.status,

          history: adminOrder.history || [],

          cancellationReason:
            adminOrder.cancellationReason || '',

          delivery: adminOrder.delivery || {},
        }

        if (
          JSON.stringify(next) ===
          JSON.stringify(order)
        ) {
          return order
        }

        changed = true

        return next
      })

      if (changed) {
        localStorage.setItem(
          key,
          JSON.stringify(updated)
        )
      }
    } catch {
      // Preserve the admin order if storage fails.
    }
  }
}