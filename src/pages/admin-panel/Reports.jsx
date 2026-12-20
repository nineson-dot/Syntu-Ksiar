import { useEffect, useState } from 'react'

import {
  IndianRupee,
  ShoppingBag,
  CircleCheck,
  Wallet,
  Download,
  Printer,
  Package,
  MapPin,
  CalendarDays,
  RefreshCw,
} from 'lucide-react'

import { reportService } from '../../services/reportService.js'
import { getPaymentMethodLabel } from '../../services/storeSettingsService.js'

const money = (value) =>
  Number(value || 0).toLocaleString('en-IN', {
    style: 'currency',
    currency: 'INR',
  })

function localDate(value) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-')
}

const inputStyle =
  'w-full rounded-lg border border-light-green bg-cream px-4 py-3 outline-none focus:border-primary-green'

const cardStyle =
  'rounded-xl border border-light-green bg-cream p-5'

const buttonStyle =
  'inline-flex items-center justify-center gap-2 rounded-lg border border-light-green px-4 py-3 hover:bg-beige disabled:opacity-50'

function StatCard({ title, value, subtitle, Icon }) {
  return (
    <div className={`${cardStyle} flex items-center justify-between gap-3`}>
      <div>
        <p className="text-sm text-secondary-green">{title}</p>
        <h2 className="mt-2 text-2xl font-bold text-primary-green xl:text-3xl">
          {value}
        </h2>
        {subtitle && (
          <p className="mt-1 text-xs text-secondary-green">{subtitle}</p>
        )}
      </div>

      <div className="rounded-xl bg-light-green p-3 text-primary-green">
        <Icon size={25} />
      </div>
    </div>
  )
}

function csvCell(value) {
  let text = String(value ?? '')
  if (/^[\s]*[=+\-@]/.test(text) || /^[\t\r\n]/.test(text)) {
    text = "'" + text
  }
  return '"' + text.replaceAll('"', '""') + '"'
}

function Reports() {
  const [period, setPeriod] = useState('all')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')

  const [report, setReport] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)

  const invalidDateRange = Boolean(dateFrom && dateTo && dateFrom > dateTo)

  function changePeriod(value) {
    setPeriod(value)

    const now = new Date()
    const today = localDate(now)

    if (value === 'all') {
      setDateFrom('')
      setDateTo('')
    } else if (value === 'today') {
      setDateFrom(today)
      setDateTo(today)
    } else if (value === 'month') {
      setDateFrom(localDate(new Date(now.getFullYear(), now.getMonth(), 1)))
      setDateTo(today)
    } else if (value === 'year') {
      setDateFrom(localDate(new Date(now.getFullYear(), 0, 1)))
      setDateTo(today)
    }
  }

  useEffect(() => {
    if (invalidDateRange) {
      return
    }

    let active = true

    async function loadReport() {
      try {
        const data = await reportService.getSalesReport({
          startDate: dateFrom,
          endDate: dateTo,
        })
        if (active) {
          setReport(data)
          setError('')
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error ? err.message : 'Unable to load report data.'
          )
        }
      } finally {
        if (active) {
          setLoading(false)
        }
      }
    }

    loadReport()

    return () => {
      active = false
    }
  }, [dateFrom, dateTo, invalidDateRange, refreshKey])

  const summary = report?.summary || {
    totalSales: 0,
    totalRevenue: 0,
    completedSales: 0,
    totalRefunds: 0,
    orderCount: 0,
    awaitingRefundCount: 0,
    awaitingRefundAmount: 0,
  }

  const orderStatuses = report?.orderStatusBreakdown || []
  const paymentReport = report?.paymentStatusBreakdown || []
  const productReport = report?.topSellingProducts || []
  const areaReport = report?.deliveryAreaPerformance || []
  const filteredOrders = report?.orders || []

  const statistics = [
    {
      title: 'Paid Revenue',
      value: loading && !report ? '—' : money(summary.totalRevenue),
      subtitle: 'Paid non-cancelled orders',
      Icon: IndianRupee,
    },
    {
      title: 'Total Sales (Order Value)',
      value: loading && !report ? '—' : money(summary.totalSales),
      subtitle: 'All non-cancelled orders',
      Icon: CircleCheck,
    },
    {
      title: 'Total Orders',
      value: loading && !report ? '—' : summary.orderCount,
      subtitle: 'In selected period',
      Icon: ShoppingBag,
    },
    {
      title: 'Total Refunds',
      value: loading && !report ? '—' : money(summary.totalRefunds),
      subtitle: 'Refunded payments',
      Icon: Wallet,
    },
  ]

  function exportReport() {
    if (invalidDateRange || filteredOrders.length === 0) {
      return
    }

    const headings = [
      'Order Number',
      'Order Date',
      'Customer',
      'Delivery Area',
      'PIN Code',
      'Order Amount (INR)',
      'Payment Method',
      'Payment Status',
      'Order Status',
      'Refund Recorded (INR)',
    ]

    const rows = filteredOrders.map((order) => [
      order.order_number,
      localDate(order.created_at),
      order.shipping_recipient_name || '',
      order.area_label,
      order.shipping_postal_code || '',
      Number(order.total_amount || 0).toFixed(2),
      getPaymentMethodLabel(order.payment_method),
      order.payment_status,
      order.status,
      order.payment_status === 'refunded'
        ? Number(order.payment_amount || 0).toFixed(2)
        : '0.00',
    ])

    const csv = [headings, ...rows]
      .map((row) => row.map(csvCell).join(','))
      .join('\r\n')

    const blob = new Blob(['\uFEFF', csv], {
      type: 'text/csv;charset=utf-8;',
    })

    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `syntu-ksiar-orders-${dateFrom || 'all'}-${dateTo || 'all'}.csv`
    document.body.appendChild(link)
    link.click()
    link.remove()

    setTimeout(() => {
      URL.revokeObjectURL(url)
    }, 1000)
  }

  return (
    <div id="reports-page" className="space-y-6 text-primary-green">
      {/* Print Styles */}
      <style>{`
        @media print {
          body * {
            visibility: hidden;
          }
          #reports-page,
          #reports-page * {
            visibility: visible;
          }
          #reports-page {
            position: absolute;
            top: 0;
            left: 0;
            width: 100%;
            padding: 10px;
            background: white;
            color: black;
          }
          #reports-page .report-no-print {
            display: none !important;
          }
          #reports-page .report-card {
            break-inside: avoid;
          }
          #reports-page tr {
            break-inside: avoid;
          }
          #reports-page thead {
            display: table-header-group;
          }
          #reports-page * {
            print-color-adjust: exact;
          }
        }
      `}</style>

      {/* Page Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Reports</h1>
          <p className="mt-2 text-secondary-green">
            Monitor live sales, orders, payments, and delivery performance.
          </p>
        </div>

        <div className="report-no-print flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => setRefreshKey((k) => k + 1)}
            disabled={loading || invalidDateRange}
            className={buttonStyle}
          >
            <RefreshCw size={18} className={loading ? 'animate-spin' : ''} />
            Refresh
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            disabled={invalidDateRange || loading}
            className={buttonStyle}
          >
            <Printer size={19} />
            Print / Save PDF
          </button>

          <button
            type="button"
            onClick={exportReport}
            disabled={invalidDateRange || loading || filteredOrders.length === 0}
            className="inline-flex items-center gap-2 rounded-lg bg-primary-green px-5 py-3 text-white hover:bg-secondary-green disabled:opacity-50"
          >
            <Download size={19} />
            Export Orders
          </button>
        </div>
      </div>

      {/* Report Date Filters */}
      <section className={`${cardStyle} report-no-print`}>
        <div className="mb-4 flex items-center gap-2">
          <CalendarDays size={20} />
          <h2 className="font-semibold">Report Period</h2>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <div>
            <label
              htmlFor="report-period"
              className="mb-2 block text-sm font-semibold"
            >
              Date Range
            </label>

            <select
              id="report-period"
              value={period}
              onChange={(event) => changePeriod(event.target.value)}
              className={inputStyle}
            >
              <option value="all">All Time</option>
              <option value="today">Today</option>
              <option value="month">This Month</option>
              <option value="year">This Year</option>
              <option value="custom">Custom Range</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="report-from"
              className="mb-2 block text-sm font-semibold"
            >
              From Date
            </label>

            <input
              id="report-from"
              type="date"
              value={dateFrom}
              max={dateTo || undefined}
              onChange={(event) => {
                setDateFrom(event.target.value)
                setPeriod('custom')
              }}
              className={inputStyle}
            />
          </div>

          <div>
            <label
              htmlFor="report-to"
              className="mb-2 block text-sm font-semibold"
            >
              To Date
            </label>

            <input
              id="report-to"
              type="date"
              value={dateTo}
              min={dateFrom || undefined}
              onChange={(event) => {
                setDateTo(event.target.value)
                setPeriod('custom')
              }}
              className={inputStyle}
            />
          </div>

          <div className="flex items-end">
            <button
              type="button"
              onClick={() => changePeriod('all')}
              className={buttonStyle}
            >
              Clear Filters
            </button>
          </div>
        </div>

        {invalidDateRange && (
          <p role="alert" className="mt-3 text-sm text-red-700">
            Please select a valid date range.
          </p>
        )}
      </section>

      {/* Error State */}
      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
        >
          Unable to load reports: {error}
        </div>
      )}

      {/* Selected Period */}
      <p className="text-sm text-secondary-green">
        Order date range: {dateFrom || 'All past dates'} to{' '}
        {dateTo || 'All dates'}
      </p>

      {!invalidDateRange && !loading && !error && filteredOrders.length === 0 && (
        <div className={`${cardStyle} text-center`}>
          <ShoppingBag size={32} className="mx-auto mb-3 text-secondary-green" />
          <p className="font-semibold">No orders found for this period.</p>
        </div>
      )}

      {/* Statistics Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {statistics.map((item) => (
          <StatCard key={item.title} {...item} />
        ))}
      </div>

      {/* Refund Notice */}
      {summary.awaitingRefundCount > 0 && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-amber-900">
          <p className="font-semibold">Refunds Awaiting Review</p>
          <p className="mt-1 text-sm">
            {summary.awaitingRefundCount} cancelled order(s) still have paid
            status. Total: {money(summary.awaitingRefundAmount)}
          </p>
        </div>
      )}

      {/* Order and Payment Statistics */}
      <div className="grid gap-5 xl:grid-cols-2">
        {/* Order Statistics */}
        <section className={`${cardStyle} report-card`}>
          <h2 className="mb-5 text-xl font-bold">Order Status Breakdown</h2>

          <div className="space-y-5">
            {orderStatuses.map((item) => (
              <div key={item.label}>
                <div className="mb-2 flex justify-between gap-3 text-sm">
                  <span>{item.label}</span>
                  <span className="font-semibold">{item.count}</span>
                </div>

                <div
                  className="h-2.5 overflow-hidden rounded-full bg-beige"
                  role="progressbar"
                  aria-label={item.label}
                  aria-valuenow={Math.round(item.percentage)}
                  aria-valuemin={0}
                  aria-valuemax={100}
                >
                  <div
                    className={`h-full rounded-full ${item.color}`}
                    style={{ width: `${item.percentage}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Payment Summary */}
        <section className={`${cardStyle} report-card`}>
          <h2 className="mb-4 text-xl font-bold">Payment Status Breakdown</h2>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-light-green">
                <tr>
                  <th className="p-3">Status</th>
                  <th className="p-3 text-right">Orders</th>
                  <th className="p-3 text-right">Amount</th>
                </tr>
              </thead>

              <tbody>
                {paymentReport.map((item) => (
                  <tr key={item.value} className="border-b border-light-green">
                    <td className="px-3 py-4">
                      <span
                        className={`rounded-full px-3 py-1 text-xs font-medium ${item.style}`}
                      >
                        {item.label}
                      </span>
                    </td>
                    <td className="px-3 py-4 text-right">{item.count}</td>
                    <td className="whitespace-nowrap px-3 py-4 text-right font-semibold">
                      {money(item.amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <p className="mt-4 text-xs text-secondary-green">
            Pending and failed amounts are not received revenue.
          </p>
        </section>
      </div>

      {/* Best Selling Products */}
      <section className={`${cardStyle} report-card`}>
        <div className="mb-5 flex items-center gap-3">
          <Package size={23} />
          <h2 className="text-xl font-bold">Top Selling Products</h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-light-green">
              <tr>
                <th className="p-4">Rank</th>
                <th className="p-4">Product Name</th>
                <th className="p-4">Units Sold</th>
                <th className="p-4">Product Revenue</th>
              </tr>
            </thead>

            <tbody>
              {productReport.length > 0 ? (
                productReport.map((product, index) => (
                  <tr
                    key={`${product.name}-${index}`}
                    className="border-b border-light-green hover:bg-beige"
                  >
                    <td className="p-4">{index + 1}</td>
                    <td className="p-4 font-medium">{product.name}</td>
                    <td className="p-4">{product.quantity}</td>
                    <td className="p-4 font-semibold">{money(product.sales)}</td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td
                    colSpan={4}
                    className="py-12 text-center text-secondary-green"
                  >
                    <Package size={32} className="mx-auto mb-3" />
                    {loading
                      ? 'Loading product sales...'
                      : 'No paid product sales found for this period.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <p className="mt-4 text-xs text-secondary-green">
          Based on paid, non-cancelled orders. Product revenue excludes delivery
          charges and order-level discounts.
        </p>
      </section>

      {/* Delivery Area Performance */}
      <section className={`${cardStyle} report-card`}>
        <div className="mb-5 flex items-center gap-3">
          <MapPin size={23} />
          <h2 className="text-xl font-bold">Delivery Area Performance</h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-light-green">
              <tr>
                <th className="p-4">Delivery Area</th>
                <th className="p-4">Total Orders</th>
                <th className="p-4">Delivered</th>
                <th className="p-4">Cancelled</th>
                <th className="p-4">Paid Revenue</th>
              </tr>
            </thead>

            <tbody>
              {areaReport.length > 0 ? (
                areaReport.map((area) => (
                  <tr
                    key={area.name}
                    className="border-b border-light-green hover:bg-beige"
                  >
                    <td className="p-4 font-medium">{area.name}</td>
                    <td className="p-4">{area.orders}</td>
                    <td className="p-4 text-green-700">{area.delivered}</td>
                    <td className="p-4 text-red-700">{area.cancelled}</td>
                    <td className="p-4 font-semibold">{money(area.revenue)}</td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td
                    colSpan={5}
                    className="py-12 text-center text-secondary-green"
                  >
                    <MapPin size={32} className="mx-auto mb-3" />
                    {loading
                      ? 'Loading delivery area performance...'
                      : 'No delivery area records found.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <p className="text-xs text-secondary-green">
        Reports are calculated from live Supabase order, payment, and delivery
        area records.
      </p>
    </div>
  )
}

export default Reports
