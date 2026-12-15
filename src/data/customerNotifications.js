import { loadDemoOrders } from './customerDemoOrders.js'

// Account-specific notification read storage

function getReadStorageKey(accountId) {
  return `syntu-ksiar-notification-reads-${accountId}`
}

// Generate notifications from existing test orders

export function loadCustomerNotifications(accountId) {
  if (!accountId) return []

  const orders = loadDemoOrders(accountId)

  const readIds = loadReadNotificationIds(accountId)

  const notifications = []

  orders.forEach((order) => {

    // Order placement notification

    notifications.push({
      id: `${order.id}-placed`,

      orderId: order.id,

      type: 'order',

      title: 'Test Order Placed',

      message:
        `Your test order #${order.orderNumber} ` +
        'has been placed and is awaiting confirmation.',

      createdAt: order.createdAt,

      link: `/track-order/${encodeURIComponent(order.id)}`,
    })

    // Simulated payment notification

    if (order.paymentStatus === 'simulated_success') {

      notifications.push({
        id: `${order.id}-payment`,

        orderId: order.id,

        type: 'payment',

        title: 'Payment Simulation Successful',

        message:
          `The payment preview for order ` +
          `#${order.orderNumber} was successful. ` +
          'No real payment was made.',

        createdAt: order.createdAt,

        link: `/order-confirmation/${encodeURIComponent(order.id)}`,
      })

    }

  })

  return notifications
    .map((notification) => ({
      ...notification,

      isRead: readIds.includes(notification.id),
    }))
    .sort(
      (a, b) =>
        new Date(b.createdAt) -
        new Date(a.createdAt)
    )
}

// Load saved notification read states

export function loadReadNotificationIds(accountId) {
  if (!accountId) return []

  try {
    const saved = localStorage.getItem(
      getReadStorageKey(accountId)
    )

    const readIds = saved
      ? JSON.parse(saved)
      : []

    return Array.isArray(readIds)
      ? readIds
      : []
  } catch {
    return []
  }
}

// Mark one or multiple notifications as read

export function markNotificationsRead(
  accountId,
  notificationIds
) {
  if (!accountId) {
    throw new Error('Customer account unavailable.')
  }

  const previousIds =
    loadReadNotificationIds(accountId)

  const updatedIds = [
    ...new Set([
      ...previousIds,
      ...notificationIds,
    ]),
  ]

  localStorage.setItem(
    getReadStorageKey(accountId),
    JSON.stringify(updatedIds)
  )

  return updatedIds
}

// Get unread notification count

export function getUnreadNotificationCount(accountId) {
  return loadCustomerNotifications(accountId).filter(
    (notification) => !notification.isRead
  ).length
}