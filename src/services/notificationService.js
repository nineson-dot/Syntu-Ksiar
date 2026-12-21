import { supabase } from '../lib/supabase.js'

async function requireAuthenticatedUser(expectedUserId = null) {
  const {
    data: { session },
    error,
  } = await supabase.auth.getSession()

  if (error || !session?.user?.id) {
    throw new Error('Please sign in to view your notifications.')
  }

  if (expectedUserId && session.user.id !== expectedUserId) {
    throw new Error('Access denied. You can only access your own notifications.')
  }

  return session.user.id
}

function mapNotificationRow(row) {
  return {
    id: row.id,
    orderId: row.order_id,
    type: row.type === 'delivery' ? 'order' : row.type || 'order',
    rawType: row.type || 'order',
    eventKey: row.event_key,
    title: row.title,
    message: row.message,
    link: row.link || (row.order_id ? `/track-order/${row.order_id}` : '/my-orders'),
    isRead: Boolean(row.is_read),
    readAt: row.read_at || null,
    createdAt: row.created_at,
  }
}

export const notificationService = {
  /**
   * Retrieves the authenticated customer's notification history (newest first).
   */
  async getMyNotifications(userId = null, { limit = 100 } = {}) {
    const callerId = await requireAuthenticatedUser(userId)

    const { data, error } = await supabase
      .from('customer_notifications')
      .select(`
        id,
        order_id,
        type,
        event_key,
        title,
        message,
        link,
        is_read,
        read_at,
        created_at
      `)
      .eq('user_id', callerId)
      .order('created_at', { ascending: false })
      .order('id', { ascending: false })
      .limit(limit)

    if (error) {
      throw new Error(`Unable to load notifications: ${error.message}`)
    }

    return (data || []).map(mapNotificationRow)
  },

  /**
   * Returns the authenticated customer's unread notification count.
   */
  async getUnreadCount(userId = null) {
    const callerId = await requireAuthenticatedUser(userId)

    const { count, error } = await supabase
      .from('customer_notifications')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', callerId)
      .eq('is_read', false)

    if (error) {
      throw new Error(`Unable to load unread count: ${error.message}`)
    }

    return Number(count || 0)
  },

  /**
   * Marks a single notification as read for the authenticated customer.
   */
  async markAsRead(userId = null, notificationId) {
    const callerId = await requireAuthenticatedUser(userId)

    if (!notificationId) {
      throw new Error('Notification ID is required.')
    }

    const { data, error } = await supabase
      .from('customer_notifications')
      .update({
        is_read: true,
        read_at: new Date().toISOString(),
      })
      .eq('id', notificationId)
      .eq('user_id', callerId)
      .select('id, is_read, read_at')
      .maybeSingle()

    if (error) {
      throw new Error(`Unable to mark notification as read: ${error.message}`)
    }

    return data
  },

  /**
   * Marks all unread notifications as read for the authenticated customer.
   */
  async markAllAsRead(userId = null) {
    const callerId = await requireAuthenticatedUser(userId)

    const { error } = await supabase
      .from('customer_notifications')
      .update({
        is_read: true,
        read_at: new Date().toISOString(),
      })
      .eq('user_id', callerId)
      .eq('is_read', false)

    if (error) {
      throw new Error(`Unable to mark notifications as read: ${error.message}`)
    }

    return true
  },
}
