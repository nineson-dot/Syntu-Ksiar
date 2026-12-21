import { useEffect, useState } from 'react'

import { Link } from 'react-router-dom'

import {
  Bell,
  Package,
  CreditCard,
  CheckCheck,
  Check,
  ChevronRight,
  ShoppingBag,
  AlertCircle,
} from 'lucide-react'

import { useAuth } from '../../hooks/useAuth.js'
import { notificationService } from '../../services/notificationService.js'

// Notification icon and colour configuration

const notificationStyles = {
  order: {
    icon: Package,
    background: 'bg-light-green',
    color: 'text-primary-green',
  },

  payment: {
    icon: CreditCard,
    background: 'bg-green-100',
    color: 'text-green-700',
  },
}

function NotificationsPage({ accountId }) {

  // Notification state

  const [notifications, setNotifications] = useState([])

  const [loading, setLoading] = useState(true)

  const [updating, setUpdating] = useState(false)

  const [filter, setFilter] = useState('all')

  const [error, setError] = useState('')

  useEffect(() => {
    let active = true

    async function loadNotifications() {
      try {
        const data = await notificationService.getMyNotifications(accountId)
        if (active) {
          setNotifications(data)
          setError('')
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : 'Unable to load notifications.'
          )
        }
      } finally {
        if (active) {
          setLoading(false)
        }
      }
    }

    loadNotifications()

    return () => {
      active = false
    }
  }, [accountId])

  // Unread notification count

  const unreadCount = notifications.filter(
    (notification) => !notification.isRead
  ).length

  // Filter notifications

  const filteredNotifications = notifications.filter(
    (notification) =>
      filter === 'all' || !notification.isRead
  )

  // Mark individual notification(s) as read

  const handleMarkRead = async (ids) => {
    if (updating || !Array.isArray(ids) || ids.length === 0) return

    setError('')
    setUpdating(true)

    try {
      for (const id of ids) {
        await notificationService.markAsRead(accountId, id)
      }

      setNotifications((previous) =>
        previous.map((notification) =>
          ids.includes(notification.id)
            ? {
                ...notification,
                isRead: true,
              }
            : notification
        )
      )
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to update notifications.'
      )
    } finally {
      setUpdating(false)
    }
  }

  // Mark all notifications as read

  const handleMarkAllRead = async () => {
    if (updating || unreadCount === 0) return

    setError('')
    setUpdating(true)

    try {
      await notificationService.markAllAsRead(accountId)

      setNotifications((previous) =>
        previous.map((notification) => ({
          ...notification,
          isRead: true,
        }))
      )
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to update notifications.'
      )
    } finally {
      setUpdating(false)
    }
  }

  return (
    <div className="max-w-5xl mx-auto text-primary-green">

      {/* Page heading */}

      <div className="flex flex-wrap justify-between items-center gap-4 mb-7">

        <div>

          <div className="flex items-center gap-3">

            <h1 className="text-3xl font-bold">
              Notifications
            </h1>

            {unreadCount > 0 && (

              <span className="bg-primary-green text-white rounded-full px-3 py-1 text-sm font-medium">

                {unreadCount} Unread

              </span>

            )}

          </div>

          <p className="text-secondary-green mt-2">

            Stay updated with your orders and payments.

          </p>

        </div>

        {/* Mark all as read */}

        <button
          type="button"
          disabled={unreadCount === 0 || updating || loading}
          onClick={handleMarkAllRead}
          className="inline-flex items-center gap-2 border border-light-green rounded-lg px-4 py-3 hover:bg-light-green transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
        >

          <CheckCheck size={20} />

          Mark All as Read

        </button>

      </div>

      {/* Live notification notice */}

      <div className="bg-light-green/40 border border-light-green rounded-xl p-4 mb-6 flex items-start gap-3">

        <AlertCircle
          size={20}
          className="shrink-0"
        />

        <p className="text-sm text-secondary-green">

          {loading
            ? 'Loading your notifications from Supabase...'
            : 'Order, delivery, and payment updates are synced with your account.'}

        </p>

      </div>

      {/* Error message */}

      {error && (

        <div
          role="alert"
          className="bg-red-100 border border-red-200 rounded-lg p-4 text-sm text-red-700 mb-6"
        >

          {error}

        </div>

      )}

      {/* Notification container */}

      <div className="bg-cream border border-light-green rounded-2xl overflow-hidden">

        {/* Notification filters */}

        <div className="flex items-center gap-6 px-6 border-b border-light-green">

          <button
            type="button"
            onClick={() => setFilter('all')}
            aria-pressed={filter === 'all'}
            className={`py-4 text-sm font-semibold border-b-2 transition cursor-pointer ${
              filter === 'all'
                ? 'border-primary-green text-primary-green'
                : 'border-transparent text-secondary-green hover:text-primary-green'
            }`}
          >

            All Notifications ({notifications.length})

          </button>

          <button
            type="button"
            onClick={() => setFilter('unread')}
            aria-pressed={filter === 'unread'}
            className={`py-4 text-sm font-semibold border-b-2 transition cursor-pointer ${
              filter === 'unread'
                ? 'border-primary-green text-primary-green'
                : 'border-transparent text-secondary-green hover:text-primary-green'
            }`}
          >

            Unread ({unreadCount})

          </button>

        </div>

        {/* Empty notification state */}

        {filteredNotifications.length === 0 ? (

          <div className="text-center py-20 px-6">

            <div className="w-20 h-20 rounded-full bg-light-green mx-auto flex items-center justify-center mb-5">

              <Bell
                size={38}
                className="text-secondary-green"
              />

            </div>

            <h2 className="text-xl font-bold">

              {filter === 'unread'
                ? 'You’re All Caught Up!'
                : 'No Notifications Yet'}

            </h2>

            <p className="text-secondary-green mt-3">

              {filter === 'unread'
                ? 'You have no unread notifications.'
                : 'Your order and payment notifications will appear here.'}

            </p>

            {notifications.length === 0 && (

              <Link
                to="/shop"
                className="inline-flex items-center gap-2 bg-primary-green text-white rounded-lg px-6 py-3 mt-6 hover:bg-secondary-green transition"
              >

                <ShoppingBag size={19} />

                Continue Shopping

              </Link>

            )}

            {filter === 'unread' &&
              notifications.length > 0 && (

              <button
                type="button"
                onClick={() => setFilter('all')}
                className="border border-light-green rounded-lg px-6 py-3 mt-6 hover:bg-light-green transition cursor-pointer"
              >

                View All Notifications

              </button>

            )}

          </div>

        ) : (

          <div className="divide-y divide-light-green">

            {filteredNotifications.map((notification) => {

              const style =
                notificationStyles[notification.type] ||
                {
                  icon: Bell,
                  background: 'bg-light-green',
                  color: 'text-primary-green',
                }

              const Icon = style.icon

              return (
                <div
                  key={notification.id}
                  className={`p-5 sm:p-6 transition ${
                    notification.isRead
                      ? 'bg-cream'
                      : 'bg-light-green/20'
                  }`}
                >

                  <div className="flex items-start gap-4">

                    {/* Notification icon */}

                    <div
                      className={`w-12 h-12 sm:w-14 sm:h-14 rounded-full shrink-0 flex items-center justify-center ${style.background} ${style.color}`}
                    >

                      <Icon size={25} />

                    </div>

                    {/* Notification information */}

                    <div className="flex-1 min-w-0">

                      <div className="flex flex-wrap items-center gap-2">

                        <h3
                          className={`${
                            notification.isRead
                              ? 'font-medium'
                              : 'font-bold'
                          }`}
                        >

                          {notification.title}

                        </h3>

                        {!notification.isRead && (

                          <span
                            className="w-2.5 h-2.5 rounded-full bg-primary-green"
                            aria-label="Unread notification"
                            title="Unread notification"
                          />

                        )}

                      </div>

                      <p className="text-sm text-secondary-green mt-2 leading-relaxed">

                        {notification.message}

                      </p>

                      <p className="text-xs text-secondary-green mt-3">

                        {new Date(notification.createdAt)
                          .toLocaleString('en-IN', {
                            dateStyle: 'medium',
                            timeStyle: 'short',
                          })}

                      </p>

                      {/* Notification actions */}

                      <div className="flex flex-wrap items-center gap-4 mt-4">

                        <Link
                          to={notification.link}
                          onClick={() => {
                            if (!notification.isRead) {
                              handleMarkRead([
                                notification.id,
                              ])
                            }
                          }}
                          className="inline-flex items-center gap-1 text-sm font-semibold text-primary-green hover:underline"
                        >

                          {notification.type === 'order'
                            ? 'Track Order'
                            : 'View Order'}

                          <ChevronRight size={16} />

                        </Link>

                        {!notification.isRead && (

                          <button
                            type="button"
                            onClick={() =>
                              handleMarkRead([
                                notification.id,
                              ])
                            }
                            className="inline-flex items-center gap-1 text-sm text-secondary-green hover:text-primary-green cursor-pointer"
                          >

                            <Check size={16} />

                            Mark as Read

                          </button>

                        )}

                      </div>

                    </div>

                  </div>

                </div>
              )
            })}

          </div>

        )}

      </div>

    </div>
  )
}

function Notifications() {
  const { user, session, profile } = useAuth()

  const accountId =
    user?.id ||
    session?.user?.id ||
    profile?.user_id ||
    profile?.id

  if (!accountId) {
    return (

      <div className="text-center py-16 text-primary-green">

        Unable to identify your customer account.
        Please sign in again.

      </div>

    )
  }

  return (
    <NotificationsPage
      key={accountId}
      accountId={accountId}
    />
  )
}

export default Notifications