import { useEffect, useState } from 'react'
import { Link, Outlet } from 'react-router-dom'
import { Bell, X } from 'lucide-react'

import Sidebar from '../components/Admin/Sidebar.jsx'
import Header from '../components/Admin/Header.jsx'

import { supabase } from '../lib/supabase.js'
import { orderService } from '../services/orderService.js'

const PAYMENT_MESSAGES = {
  pending: 'Awaiting payment',
  paid: 'Payment recorded as paid',
  failed: 'Payment failed',
  refunded: 'Payment refunded',
}

function AdminLayout() {
  const [pendingOrderCount, setPendingOrderCount] = useState(0)

  const [notifications, setNotifications] = useState([])

  const [orderRefreshVersion, setOrderRefreshVersion] = useState(0)

  const [refreshFailed, setRefreshFailed] = useState(false)

  // =========================================
  // LIVE ORDER MONITORING
  // =========================================

  useEffect(() => {
    let active = true
    let loading = false
    let refreshQueued = false
    let refreshTimer = null
    let initialized = false
    let notificationId = 0

    const previousOrders = new Map()

    async function refreshOrders() {
      if (!active) return

      if (loading) {
        refreshQueued = true
        return
      }

      loading = true

      try {
        const orders =
          await orderService.listAdminOrderSummaries()

        if (!active) return

        const newNotifications = []

        for (const order of orders) {
          const previousOrder = previousOrders.get(order.id)

          // Notify only after the initial load

          if (initialized) {
            if (!previousOrder) {
              newNotifications.push({
                id: ++notificationId,
                title: 'New order received',
                orderNumber: order.order_number,
                message:
                  PAYMENT_MESSAGES[order.paymentStatus] ||
                  'Check payment status',
              })
            } else if (
              previousOrder.paymentStatus !== 'paid' &&
              order.paymentStatus === 'paid'
            ) {
              newNotifications.push({
                id: ++notificationId,
                title: 'Payment received',
                orderNumber: order.order_number,
                message: 'Payment recorded as paid',
              })
            }
          }

          previousOrders.set(order.id, order)
        }

        initialized = true

        setPendingOrderCount(orders.length)

        setRefreshFailed(false)

        if (newNotifications.length > 0) {
          setNotifications((current) =>
            [...newNotifications, ...current].slice(0, 4)
          )
        }

        // Notify the Orders page to refresh

        setOrderRefreshVersion((version) => version + 1)

      } catch {
        if (active) {
          setRefreshFailed(true)
        }
      } finally {
        loading = false

        if (active && refreshQueued) {
          refreshQueued = false
          scheduleRefresh()
        }
      }
    }

    // Prevent excessive requests when several
    // database changes happen together.

    function scheduleRefresh() {
      if (!active || refreshTimer !== null) return

      refreshTimer = window.setTimeout(() => {
        refreshTimer = null
        void refreshOrders()
      }, 500)
    }

    // Initial order count

    void refreshOrders()

    // Supabase Realtime subscription

    const channel = supabase.channel(
      `admin-orders-${Date.now()}-${Math.random()
        .toString(36)
        .slice(2)}`
    )

    for (const table of ['orders', 'payments']) {
      for (const event of ['INSERT', 'UPDATE']) {
        channel.on(
          'postgres_changes',
          {
            event,
            schema: 'public',
            table,
          },
          scheduleRefresh
        )
      }
    }

    channel.subscribe((status) => {
      if (status === 'SUBSCRIBED') {
        scheduleRefresh()
      }
    })

    // Backup refresh every 30 seconds

    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        scheduleRefresh()
      }
    }, 30000)

    // Refresh when the admin returns to the website

    function handleVisibilityChange() {
      if (document.visibilityState === 'visible') {
        scheduleRefresh()
      }
    }

    window.addEventListener('focus', scheduleRefresh)

    document.addEventListener(
      'visibilitychange',
      handleVisibilityChange
    )

    // Cleanup when leaving the admin panel

    return () => {
      active = false

      window.clearInterval(interval)

      if (refreshTimer !== null) {
        window.clearTimeout(refreshTimer)
      }

      window.removeEventListener('focus', scheduleRefresh)

      document.removeEventListener(
        'visibilitychange',
        handleVisibilityChange
      )

      void supabase.removeChannel(channel).catch(() => {})
    }
  }, [])

  // =========================================
  // DISMISS NOTIFICATION
  // =========================================

  function dismissNotification(id) {
    setNotifications((current) =>
      current.filter((notification) => notification.id !== id)
    )
  }

  // =========================================
  // ADMIN LAYOUT
  // =========================================

  return (
    <div className="flex min-h-screen bg-beige">

      <Sidebar pendingOrderCount={pendingOrderCount} />

      <div className="flex-1 min-w-0">

        <Header />

        <main className="p-6">

          {refreshFailed && (
            <div
              role="status"
              className="mb-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800"
            >
              Unable to refresh order information.
              Retrying automatically.
            </div>
          )}

          <Outlet context={{ orderRefreshVersion }} />

        </main>

      </div>

      {/* Live order notifications */}

      <div
        aria-live="polite"
        className="fixed bottom-6 left-4 right-4 sm:left-auto sm:right-6 sm:w-96 z-[60] space-y-3 pointer-events-none"
      >

        {notifications.map((notification) => (

          <div
            key={notification.id}
            className="rounded-xl border border-light-green bg-cream shadow-lg p-4 pointer-events-auto"
          >

            <div className="flex items-start gap-3">

              <div className="rounded-full bg-light-green p-3 text-primary-green">
                <Bell size={22} />
              </div>

              <div className="flex-1 min-w-0">

                <h3 className="font-bold text-primary-green">
                  {notification.title}
                </h3>

                <p className="mt-1 text-sm text-primary-green">
                  Order #{notification.orderNumber}
                </p>

                <p className="mt-1 text-xs text-secondary-green">
                  {notification.message}
                </p>

                <Link
                  to="/admin/orders"
                  onClick={() =>
                    dismissNotification(notification.id)
                  }
                  className="inline-block mt-3 text-sm font-semibold text-primary-green hover:underline"
                >
                  View Orders
                </Link>

              </div>

              <button
                type="button"
                aria-label="Dismiss notification"
                onClick={() =>
                  dismissNotification(notification.id)
                }
                className="text-secondary-green hover:text-primary-green"
              >
                <X size={18} />
              </button>

            </div>

          </div>

        ))}

      </div>

    </div>
  )
}

export default AdminLayout