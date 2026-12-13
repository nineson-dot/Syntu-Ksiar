import { useState } from 'react'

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
} from 'lucide-react'

import {
  ORDER_KEY,
  loadRecords,
} from '../../data/deliveryWorkflow.js'

import {
  loadDeliveryAreas,
} from '../../data/deliveryAreas.js'

// Currency Format

const money = (value) =>
  Number(value).toLocaleString('en-IN', {
    style: 'currency',
    currency: 'INR',
  })

// Local Date Format

function localDate(value) {
  const date = new Date(value)

  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-')
}

// Calculate Order Total

function orderTotal(order) {
  const subtotal = (order.items || []).reduce(
    (total, item) =>
      total +
      Number(item.price || 0) *
      Number(item.quantity || 0),
    0
  )

  return (
    subtotal +
    Number(order.deliveryCharge || 0) -
    Number(order.discount || 0)
  )
}

// Get Refund Amount

function refundTotal(order) {
  return Number(
    order.refundAmount ?? orderTotal(order)
  )
}

// Reusable Styles

const inputStyle =
  'w-full rounded-lg border border-light-green bg-cream px-4 py-3 outline-none focus:border-primary-green'

const cardStyle =
  'rounded-xl border border-light-green bg-cream p-5'

const buttonStyle =
  'inline-flex items-center justify-center gap-2 rounded-lg border border-light-green px-4 py-3 hover:bg-beige'

// Statistics Card

function StatCard({ title, value, Icon }) {
  return (
    <div className={`${cardStyle} flex items-center justify-between gap-3`}>

      <div>
        <p className="text-sm text-secondary-green">
          {title}
        </p>

        <h2 className="mt-2 text-3xl font-bold text-primary-green">
          {value}
        </h2>
      </div>

      <div className="rounded-xl bg-light-green p-3 text-primary-green">
        <Icon size={25} />
      </div>

    </div>
  )
}

// CSV Field Formatting

function csvCell(value) {
  let text = String(value ?? '')

  // Prevent spreadsheet formula interpretation

  if (/^[\s]*[=+\-@]/.test(text) || /^[\t\r\n]/.test(text)) {
    text = "'" + text
  }

  return '"' + text.replaceAll('"', '""') + '"'
}

// Main Reports Component

function Reports() {

  // Load Existing Records

  const [orders] = useState(
    () => loadRecords(ORDER_KEY)
  )

  const [deliveryAreas] = useState(
    loadDeliveryAreas
  )

  // Date Filters

  const [period, setPeriod] =
    useState('all')

  const [dateFrom, setDateFrom] =
    useState('')

  const [dateTo, setDateTo] =
    useState('')

  // Change Report Period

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

      setDateFrom(
        localDate(
          new Date(
            now.getFullYear(),
            now.getMonth(),
            1
          )
        )
      )

      setDateTo(today)

    } else if (value === 'year') {

      setDateFrom(
        localDate(
          new Date(now.getFullYear(), 0, 1)
        )
      )

      setDateTo(today)

    }
  }

  // Validate Date Range

  const invalidDateRange =
    Boolean(
      dateFrom &&
      dateTo &&
      dateFrom > dateTo
    )

  // Filter Orders by Date

  const filteredOrders = invalidDateRange
    ? []
    : orders.filter((order) => {

        const date = localDate(order.createdAt)

        return (
          (!dateFrom || date >= dateFrom) &&
          (!dateTo || date <= dateTo)
        )
      })

  // UPI Orders

  const upiOrders = filteredOrders.filter(
    (order) => order.paymentMethod === 'UPI'
  )

  // Successful Payments

  const paidOrders = upiOrders.filter(
    (order) => order.paymentStatus === 'paid'
  )

  // Refunded Orders

  const refundedOrders = upiOrders.filter(
    (order) => order.paymentStatus === 'refunded'
  )

  // Completed Sales

  const completedOrders = paidOrders.filter(
    (order) => order.status === 'delivered'
  )

  // Paid Order Amount

  const paidAmount = paidOrders.reduce(
    (total, order) =>
      total + orderTotal(order),
    0
  )

  // Completed Sales Amount

  const completedSales = completedOrders.reduce(
    (total, order) =>
      total + orderTotal(order),
    0
  )

  // Total Refunds

  const totalRefunds = refundedOrders.reduce(
    (total, order) =>
      total + refundTotal(order),
    0
  )

  // Cancelled Orders Awaiting Refund

  const awaitingRefund = paidOrders.filter(
    (order) => order.status === 'cancelled'
  )

  const awaitingRefundAmount = awaitingRefund.reduce(
    (total, order) =>
      total + orderTotal(order),
    0
  )

  // Statistics Cards

  const statistics = [
    {
      title: 'Paid Order Amount',
      value: money(paidAmount),
      Icon: IndianRupee,
    },

    {
      title: 'Total Orders',
      value: filteredOrders.length,
      Icon: ShoppingBag,
    },

    {
      title: 'Completed Sales',
      value: money(completedSales),
      Icon: CircleCheck,
    },

    {
      title: 'Total Refunds',
      value: money(totalRefunds),
      Icon: Wallet,
    },
  ]

  // Order Status Report

  const orderStatuses = [
    {
      label: 'Pending',
      values: ['pending'],
      color: 'bg-amber-400',
    },

    {
      label: 'Processing',
      values: ['confirmed', 'processing', 'packed'],
      color: 'bg-secondary-green',
    },

    {
      label: 'Out for Delivery',
      values: ['out_for_delivery'],
      color: 'bg-blue-400',
    },

    {
      label: 'Delivered',
      values: ['delivered'],
      color: 'bg-green-600',
    },

    {
      label: 'Cancelled',
      values: ['cancelled'],
      color: 'bg-red-400',
    },
  ].map((item) => {

    const count = filteredOrders.filter(
      (order) => item.values.includes(order.status)
    ).length

    return {
      ...item,
      count,

      percentage:
        filteredOrders.length > 0
          ? (count / filteredOrders.length) * 100
          : 0,
    }
  })

  // Payment Status Report

  const paymentReport = [
    {
      label: 'Paid',
      value: 'paid',
      style: 'bg-green-100 text-green-800',
    },

    {
      label: 'Pending',
      value: 'pending',
      style: 'bg-amber-100 text-amber-800',
    },

    {
      label: 'Failed',
      value: 'failed',
      style: 'bg-red-100 text-red-800',
    },

    {
      label: 'Refunded',
      value: 'refunded',
      style: 'bg-light-green text-primary-green',
    },
  ].map((item) => {

    const matchingOrders = upiOrders.filter(
      (order) =>
        order.paymentStatus === item.value
    )

    return {
      ...item,

      count: matchingOrders.length,

      amount: matchingOrders.reduce(
        (total, order) =>
          total +
          (
            item.value === 'refunded'
              ? refundTotal(order)
              : orderTotal(order)
          ),
        0
      ),
    }
  })

  // Best Selling Products

  const productMap = new Map()

  completedOrders.forEach((order) => {

    ;(order.items || []).forEach((item) => {

      const key =
        item.productId ||
        item.product_id ||
        String(item.name || '').trim().toLowerCase()

      const quantity = Number(
        item.quantity || 0
      )

      const sales =
        Number(item.price || 0) * quantity

      const previous = productMap.get(key) || {
        name: item.name,
        quantity: 0,
        sales: 0,
      }

      productMap.set(key, {
        ...previous,

        quantity:
          previous.quantity + quantity,

        sales:
          previous.sales + sales,
      })

    })
  })

  const productReport = Array.from(
    productMap.values()
  ).sort(
    (a, b) =>
      b.quantity - a.quantity ||
      b.sales - a.sales
  )

  // Delivery Area Report

  const areaMap = new Map()

  filteredOrders.forEach((order) => {

    const customer = order.customer || {}

    const area = deliveryAreas.find(
      (item) =>
        item.id === customer.deliveryAreaId
    )

    const areaName = area
      ? [
          area.locality || area.townVillage,
          area.district,
          area.pincode,
        ].filter(Boolean).join(', ')

      : [
          customer.city,
          customer.pin,
        ].filter(Boolean).join(', ') ||
        'Unknown Area'

    const key = area?.id || areaName

    const previous = areaMap.get(key) || {
      name: areaName,
      orders: 0,
      delivered: 0,
      cancelled: 0,
      sales: 0,
    }

    const delivered =
      order.status === 'delivered'

    const cancelled =
      order.status === 'cancelled'

    const completed =
      delivered &&
      order.paymentMethod === 'UPI' &&
      order.paymentStatus === 'paid'

    areaMap.set(key, {
      ...previous,

      orders:
        previous.orders + 1,

      delivered:
        previous.delivered +
        (delivered ? 1 : 0),

      cancelled:
        previous.cancelled +
        (cancelled ? 1 : 0),

      sales:
        previous.sales +
        (completed ? orderTotal(order) : 0),
    })
  })

  const areaReport = Array.from(
    areaMap.values()
  ).sort(
    (a, b) => b.orders - a.orders
  )

  // Download Order Report as CSV

  function exportReport() {

    if (
      invalidDateRange ||
      filteredOrders.length === 0
    ) {
      return
    }

    const headings = [
      'Order ID',
      'Order Date',
      'Area',
      'PIN Code',
      'Order Amount (INR)',
      'Payment Method',
      'Payment Status',
      'Order Status',
      'Refund Recorded (INR)',
    ]

    const rows = filteredOrders.map((order) => {

      const customer = order.customer || {}

      const area = deliveryAreas.find(
        (item) =>
          item.id === customer.deliveryAreaId
      )

      return [
        order.id,
        localDate(order.createdAt),
        area?.locality ||
          area?.townVillage ||
          customer.city ||
          '',
        area?.pincode || customer.pin || '',
        orderTotal(order).toFixed(2),
        order.paymentMethod,
        order.paymentStatus,
        order.status,
        order.paymentStatus === 'refunded'
          ? refundTotal(order).toFixed(2)
          : '0.00',
      ]
    })

    const csv = [
      headings,
      ...rows,
    ]
      .map((row) =>
        row.map(csvCell).join(',')
      )
      .join('\r\n')

    const blob = new Blob(
      ['\uFEFF', csv],
      {
        type: 'text/csv;charset=utf-8;',
      }
    )

    const url = URL.createObjectURL(blob)

    const link = document.createElement('a')

    link.href = url

    link.download =
      `syntu-ksiar-orders-${dateFrom || 'all'}-${dateTo || 'all'}.csv`

    document.body.appendChild(link)

    link.click()

    link.remove()

    setTimeout(() => {
      URL.revokeObjectURL(url)
    }, 1000)
  }

  return (
    <div
      id="reports-page"
      className="space-y-6 text-primary-green"
    >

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

          <h1 className="text-3xl font-bold">
            Reports
          </h1>

          <p className="mt-2 text-secondary-green">
            Monitor sales, orders, payments and delivery performance.
          </p>

        </div>

        <div className="report-no-print flex flex-wrap gap-3">

          <button
            type="button"
            onClick={() => window.print()}
            disabled={invalidDateRange}
            className={`${buttonStyle} disabled:opacity-50`}
          >
            <Printer size={19} />
            Print / Save PDF
          </button>

          <button
            type="button"
            onClick={exportReport}
            disabled={
              invalidDateRange ||
              filteredOrders.length === 0
            }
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

          <h2 className="font-semibold">
            Report Period
          </h2>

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
              onChange={(event) =>
                changePeriod(event.target.value)
              }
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

          <p
            role="alert"
            className="mt-3 text-sm text-red-700"
          >
            Please select a valid date range.
          </p>

        )}

      </section>

      {/* Selected Period */}

      <p className="text-sm text-secondary-green">

        Order date range:{' '}

        {dateFrom || 'All past dates'}
        {' to '}
        {dateTo || 'All dates'}

      </p>

      {!invalidDateRange &&
        filteredOrders.length === 0 && (

          <div className={`${cardStyle} text-center`}>

            <ShoppingBag
              size={32}
              className="mx-auto mb-3 text-secondary-green"
            />

            <p className="font-semibold">
              No orders found for this period.
            </p>

          </div>

        )}

      {/* Statistics Cards */}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">

        {statistics.map((item) => (

          <StatCard
            key={item.title}
            {...item}
          />

        ))}

      </div>

      {/* Refund Notice */}

      {awaitingRefund.length > 0 && (

        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-amber-900">

          <p className="font-semibold">
            Refunds Awaiting Review
          </p>

          <p className="mt-1 text-sm">

            {awaitingRefund.length} cancelled order(s)
            still have paid status.

            {' Total: '}

            {money(awaitingRefundAmount)}

          </p>

        </div>

      )}

      {/* Order and Payment Statistics */}

      <div className="grid gap-5 xl:grid-cols-2">

        {/* Order Statistics */}

        <section className={`${cardStyle} report-card`}>

          <h2 className="mb-5 text-xl font-bold">
            Order Statistics
          </h2>

          <div className="space-y-5">

            {orderStatuses.map((item) => (

              <div key={item.label}>

                <div className="mb-2 flex justify-between gap-3 text-sm">

                  <span>
                    {item.label}
                  </span>

                  <span className="font-semibold">
                    {item.count}
                  </span>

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
                    style={{
                      width: `${item.percentage}%`,
                    }}
                  />

                </div>

              </div>

            ))}

          </div>

        </section>

        {/* UPI Payment Summary */}

        <section className={`${cardStyle} report-card`}>

          <h2 className="mb-4 text-xl font-bold">
            UPI Payment Summary
          </h2>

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

                  <tr
                    key={item.value}
                    className="border-b border-light-green"
                  >

                    <td className="py-4 px-3">

                      <span className={`rounded-full px-3 py-1 text-xs font-medium ${item.style}`}>

                        {item.label}

                      </span>

                    </td>

                    <td className="py-4 px-3 text-right">
                      {item.count}
                    </td>

                    <td className="py-4 px-3 text-right font-semibold whitespace-nowrap">
                      {money(item.amount)}
                    </td>

                  </tr>

                ))}

              </tbody>

            </table>

          </div>

          <p className="mt-4 text-xs text-secondary-green">
            Pending and failed amounts are not received payments.
          </p>

        </section>

      </div>

      {/* Best Selling Products */}

      <section className={`${cardStyle} report-card`}>

        <div className="mb-5 flex items-center gap-3">

          <Package size={23} />

          <h2 className="text-xl font-bold">
            Best Selling Products
          </h2>

        </div>

        <div className="overflow-x-auto">

          <table className="w-full text-left text-sm">

            <thead className="bg-light-green">

              <tr>
                <th className="p-4">Rank</th>
                <th className="p-4">Product Name</th>
                <th className="p-4">Units Sold</th>
                <th className="p-4">Product Sales</th>
              </tr>

            </thead>

            <tbody>

              {productReport.length > 0 ? (

                productReport.map((product, index) => (

                  <tr
                    key={index}
                    className="border-b border-light-green hover:bg-beige"
                  >

                    <td className="p-4">
                      {index + 1}
                    </td>

                    <td className="p-4 font-medium">
                      {product.name}
                    </td>

                    <td className="p-4">
                      {product.quantity}
                    </td>

                    <td className="p-4 font-semibold">
                      {money(product.sales)}
                    </td>

                  </tr>

                ))

              ) : (

                <tr>

                  <td
                    colSpan={4}
                    className="py-12 text-center text-secondary-green"
                  >

                    <Package
                      size={32}
                      className="mx-auto mb-3"
                    />

                    No completed product sales found.

                  </td>

                </tr>

              )}

            </tbody>

          </table>

        </div>

        <p className="mt-4 text-xs text-secondary-green">
          Based on delivered and paid UPI orders.
          Product sales exclude delivery charges and order-level discounts.
        </p>

      </section>

      {/* Delivery Area Performance */}

      <section className={`${cardStyle} report-card`}>

        <div className="mb-5 flex items-center gap-3">

          <MapPin size={23} />

          <h2 className="text-xl font-bold">
            Delivery Area Performance
          </h2>

        </div>

        <div className="overflow-x-auto">

          <table className="w-full text-left text-sm">

            <thead className="bg-light-green">

              <tr>
                <th className="p-4">Delivery Area</th>
                <th className="p-4">Total Orders</th>
                <th className="p-4">Delivered</th>
                <th className="p-4">Cancelled</th>
                <th className="p-4">Completed Sales</th>
              </tr>

            </thead>

            <tbody>

              {areaReport.length > 0 ? (

                areaReport.map((area) => (

                  <tr
                    key={area.name}
                    className="border-b border-light-green hover:bg-beige"
                  >

                    <td className="p-4 font-medium">
                      {area.name}
                    </td>

                    <td className="p-4">
                      {area.orders}
                    </td>

                    <td className="p-4 text-green-700">
                      {area.delivered}
                    </td>

                    <td className="p-4 text-red-700">
                      {area.cancelled}
                    </td>

                    <td className="p-4 font-semibold">
                      {money(area.sales)}
                    </td>

                  </tr>

                ))

              ) : (

                <tr>

                  <td
                    colSpan={5}
                    className="py-12 text-center text-secondary-green"
                  >

                    <MapPin
                      size={32}
                      className="mx-auto mb-3"
                    />

                    No delivery area records found.

                  </td>

                </tr>

              )}

            </tbody>

          </table>

        </div>

      </section>

      <p className="text-xs text-secondary-green">
        Reports are based on order creation dates
        and the current saved order and payment statuses.
      </p>

    </div>
  )
}

export default Reports