import { useState, useEffect } from 'react'

// =========================================
// STORAGE KEYS
// =========================================

export const STAFF_KEY = 'syntu-ksiar-demo-staff'

export const ORDER_KEY = 'syntu-ksiar-demo-orders'

export const CUSTOMER_KEY = 'syntu-ksiar-demo-customers'

export const DELIVERY_PREVIEW_KEY =
  'syntu-ksiar-delivery-preview-orders'

export const PREVIEW_STAFF_EMAIL =
  'preview@example.invalid'

// =========================================
// LOAD RECORDS
// =========================================

export function loadRecords(key, fallback = []) {
  try {
    const saved = localStorage.getItem(key)

    if (saved) {
      const parsed = JSON.parse(saved)

      if (Array.isArray(parsed)) {
        return parsed
      }
    }
  } catch (error) {
    console.error('Unable to load records:', error)
  }

  return typeof fallback === 'function'
    ? fallback()
    : fallback
}

// =========================================
// SAVE RECORDS
// =========================================

export function useSavedRecords(key, initialRecords) {
  const [records, setRecords] = useState(
    () => loadRecords(key, initialRecords)
  )

  useEffect(() => {
    try {
      localStorage.setItem(
        key,
        JSON.stringify(records)
      )
    } catch (error) {
      console.error('Unable to save records:', error)

      window.alert(
        'Changes could not be saved in browser storage.'
      )
    }
  }, [key, records])

  return [records, setRecords]
}

// =========================================
// GET STAFF DELIVERIES
// =========================================

export function getStaffDeliveries(orders, staffId) {
  return orders

    .filter(
      (order) =>
        order.delivery?.staffId === staffId
    )

    .map((order) => ({
      id: order.id,

      customer: order.customer?.name,

      date: order.createdAt,

      status: order.status,

      areaId: order.customer?.deliveryAreaId,
    }))
}

// =========================================
// DELIVERY STATUS TRANSITIONS
// =========================================

export const DELIVERY_STATUS_TRANSITIONS = {
  processing: 'packed',

  packed: 'out_for_delivery',

  out_for_delivery: 'delivered',
}

// =========================================
// CREATE PREVIEW ORDERS
// =========================================

function createPreviewOrders() {
  const statuses = [
    'processing',
    'packed',
    'out_for_delivery',
    'delivered',
  ]

  const now = new Date().toISOString()

  return statuses.map((status, index) => ({
    id: `preview-order-${index + 1}`,

    orderNumber: `DEMO-00${index + 1}`,

    createdAt: now,

    status,

    customer: {
      name: `Demo Customer ${index + 1}`,

      locality: 'Demo Locality',

      city: 'Shillong',

      district: 'East Khasi Hills',

      address: 'Sample delivery address',

      landmark: 'Sample landmark',
    },

    delivery: {
      staffId: 'preview-staff-1',

      assignedAt: now,

      acceptedAt:
        status === 'processing' ? null : now,

      acceptedByStaffId:
        status === 'processing'
          ? null
          : 'preview-staff-1',

      deliveredAt:
        status === 'delivered' ? now : null,
    },

    paymentMethod: 'UPI',

    paymentStatus: 'simulated_success',

    items: [
      {
        id: `demo-product-${index + 1}`,

        name: 'Indoor Plant',

        quantity: index + 1,
      },
    ],
  }))
}

// =========================================
// LOAD DELIVERY RECORDS
// =========================================

export function loadDeliveryRecords(preview = false) {
  if (preview) {
    if (!import.meta.env.DEV) {
      throw new Error(
        'Delivery preview is only available during development.'
      )
    }

    return {
      staff: [
        {
          id: 'preview-staff-1',

          name: 'Preview Staff',

          email: PREVIEW_STAFF_EMAIL,

          status: 'active',

          availability: 'available',
        },
      ],

      orders: loadRecords(
        DELIVERY_PREVIEW_KEY,
        createPreviewOrders
      ),
    }
  }

  return {
    staff: loadRecords(STAFF_KEY),

    orders: loadRecords(ORDER_KEY),
  }
}

// =========================================
// FIND ACTIVE DELIVERY STAFF
// =========================================

export function findActiveDeliveryStaff(
  staffRecords,
  email
) {
  const normalize = (value) =>
    String(value ?? '')
      .trim()
      .toLowerCase()

  const normalizedEmail = normalize(email)

  if (!normalizedEmail) return null

  const matches = staffRecords.filter(
    (staff) =>
      !staff.removedAt &&
      normalize(staff.email) === normalizedEmail
  )

  if (
    matches.length !== 1 ||
    matches[0].status !== 'active'
  ) {
    return null
  }

  return matches[0]
}

// =========================================
// CHECK DELIVERY ACCEPTANCE
// =========================================

export function hasAcceptedDelivery(order, staffId) {
  return Boolean(
    staffId &&
    order?.delivery?.staffId === staffId &&
    order?.delivery?.acceptedByStaffId === staffId &&
    order?.delivery?.acceptedAt
  )
}

// =========================================
// VERIFY ASSIGNED ORDER
// =========================================

function getAssignedOrder({
  preview,
  email,
  orderId,
  expectedStatus,
}) {
  const records = loadDeliveryRecords(preview)

  const staff = findActiveDeliveryStaff(
    records.staff,
    email
  )

  if (!staff) {
    throw new Error(
      'Your delivery staff account is unavailable.'
    )
  }

  const order = records.orders.find(
    (item) => item.id === orderId
  )

  if (!order) {
    throw new Error('Order not found.')
  }

  if (order.delivery?.staffId !== staff.id) {
    throw new Error(
      'This order is not assigned to you.'
    )
  }

  if (order.status !== expectedStatus) {
    throw new Error(
      'The order status has changed. Please refresh.'
    )
  }

  return {
    records,
    staff,
    order,
  }
}

// =========================================
// SAVE UPDATED DELIVERY ORDER
// =========================================

function saveUpdatedOrder(
  preview,
  records,
  updatedOrder
) {
  const updatedOrders = records.orders.map(
    (order) =>
      order.id === updatedOrder.id
        ? updatedOrder
        : order
  )

  const storageKey = preview
    ? DELIVERY_PREVIEW_KEY
    : ORDER_KEY

  localStorage.setItem(
    storageKey,
    JSON.stringify(updatedOrders)
  )

  return {
    ...records,
    orders: updatedOrders,
  }
}

// =========================================
// ACCEPT DELIVERY
// =========================================

export function acceptDelivery({
  preview = false,

  email,

  orderId,

  expectedStatus,
}) {
  const { records, staff, order } =
    getAssignedOrder({
      preview,
      email,
      orderId,
      expectedStatus,
    })

  if (
  order.status !== 'confirmed' &&
  !DELIVERY_STATUS_TRANSITIONS[order.status]
) {
    throw new Error(
      'This order is not ready for delivery acceptance.'
    )
  }

  if (hasAcceptedDelivery(order, staff.id)) {
    throw new Error(
      'You have already accepted this delivery.'
    )
  }

  const now = new Date().toISOString()

  const updatedOrder = {
    ...order,

    updatedAt: now,

    delivery: {
      ...order.delivery,

      acceptedAt: now,

      acceptedByStaffId: staff.id,
    },
  }

  return saveUpdatedOrder(
    preview,
    records,
    updatedOrder
  )
}

// =========================================
// UPDATE DELIVERY STATUS
// =========================================

export function advanceDeliveryStatus({
  preview = false,

  email,

  orderId,

  expectedStatus,
}) {
  const { records, staff, order } =
    getAssignedOrder({
      preview,
      email,
      orderId,
      expectedStatus,
    })

  // Staff must accept the assignment first

  if (!hasAcceptedDelivery(order, staff.id)) {
    throw new Error(
      'Please accept this delivery before updating its status.'
    )
  }

  const nextStatus =
    DELIVERY_STATUS_TRANSITIONS[order.status]

  if (!nextStatus) {
    throw new Error(
      'This order cannot be updated to another delivery status.'
    )
  }

  const now = new Date().toISOString()

  const updatedOrder = {
    ...order,

    status: nextStatus,

    updatedAt: now,

    delivery: {
      ...order.delivery,

      ...(nextStatus === 'packed' && {
        packedAt: now,
      }),

      ...(nextStatus === 'out_for_delivery' && {
        startedAt: now,
      }),

      ...(nextStatus === 'delivered' && {
        deliveredAt: now,
      }),
    },
  }

  return saveUpdatedOrder(
    preview,
    records,
    updatedOrder
  )
}