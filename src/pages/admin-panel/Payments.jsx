import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

import {
  ORDER_KEY,
  loadRecords,
} from '../../data/deliveryWorkflow.js'

import {
  Wallet,
  Clock,
  CircleX,
  RotateCcw,
  Search,
  Eye,
  X,
} from 'lucide-react'

// Payment Status

const PAYMENT_STATUS = {
  pending: 'Pending',
  paid: 'Paid',
  failed: 'Failed',
  refunded: 'Refunded',
}

const inputStyle =
  'w-full rounded-lg border border-light-green bg-cream px-4 py-3 outline-none focus:border-primary-green'

const secondaryButton =
  'rounded-lg border border-light-green px-4 py-3 hover:bg-beige'

// Format Currency

function money(amount) {
  return Number(amount).toLocaleString('en-IN', {
    style: 'currency',
    currency: 'INR',
  })
}

// Format Date

function formatDate(value) {
  if (!value) return 'Not recorded'

  return new Date(value).toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  })
}

function localDate(value) {
  const date = new Date(value)

  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-')
}

// Calculate Total Order Amount

function totalAmount(order) {
  return (
    order.items.reduce(
      (total, item) =>
        total + item.price * item.quantity,
      0
    ) +
    Number(order.deliveryCharge || 0) -
    Number(order.discount || 0)
  )
}

// Format Order Status

function orderStatus(status) {
  return String(status || '')
    .replaceAll('_', ' ')
    .replace(/\b\w/g, (letter) =>
      letter.toUpperCase()
    )
}

// Payment Status Badge

function StatusBadge({ value }) {
  const styles = {
    paid: 'bg-green-100 text-green-800',
    pending: 'bg-amber-100 text-amber-800',
    failed: 'bg-red-100 text-red-800',
    refunded: 'bg-gray-100 text-gray-700',
  }

  return (
    <span
      className={`inline-flex rounded-full px-3 py-1 text-xs font-medium ${
        styles[value] || 'bg-beige'
      }`}
    >
      {PAYMENT_STATUS[value] || value}
    </span>
  )
}

// Reusable Form Field

function Field({ label, id, children }) {
  return (
    <div>
      <label
        htmlFor={id}
        className="mb-2 block text-sm font-semibold"
      >
        {label}
      </label>

      {children}
    </div>
  )
}

// Reusable Modal

function Modal({ title, children, onClose }) {
  const dialogRef = useRef(null)

  useEffect(() => {
    const dialog = dialogRef.current

    if (dialog && !dialog.open) {
      dialog.showModal()
    }

    return () => {
      if (dialog?.open) {
        dialog.close()
      }
    }
  }, [])

  return createPortal(
    <dialog
      ref={dialogRef}
      aria-labelledby="payment-modal-title"
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      className="fixed inset-0 m-auto max-h-[90vh] w-[calc(100%_-_2rem)] max-w-3xl overflow-y-auto rounded-2xl border border-light-green bg-cream p-0 text-primary-green shadow-xl backdrop:bg-black/40"
    >

      <div className="sticky top-0 z-10 flex items-center justify-between border-b border-light-green bg-cream p-6">

        <h2
          id="payment-modal-title"
          className="text-xl font-bold"
        >
          {title}
        </h2>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close payment details"
          className="rounded-lg p-2 hover:bg-light-green"
        >
          <X size={23} />
        </button>

      </div>

      <div className="space-y-5 p-6">
        {children}
      </div>

    </dialog>,
    document.body
  )
}

// Main Payments Component

function Payments() {

  // Load Existing Orders

  const [orders, setOrders] = useState(
    () => loadRecords(ORDER_KEY)
  )

  // Only UPI Payment Records

  const upiOrders = orders.filter(
    (order) => order.paymentMethod === 'UPI'
  )

  // Search and Filters

  const [search, setSearch] =
    useState('')

  const [statusFilter, setStatusFilter] =
    useState('all')

  const [dateFrom, setDateFrom] =
    useState('')

  const [dateTo, setDateTo] =
    useState('')

  // Modal State

  const [selectedId, setSelectedId] =
    useState(null)

  const [reference, setReference] =
    useState('')

  const [message, setMessage] =
    useState('')

  // Selected Payment Record

  const selected = upiOrders.find(
    (order) => order.id === selectedId
  )

  // Group Payment Records

  const paidOrders = upiOrders.filter(
    (order) => order.paymentStatus === 'paid'
  )

  const pendingOrders = upiOrders.filter(
    (order) => order.paymentStatus === 'pending'
  )

  const failedOrders = upiOrders.filter(
    (order) => order.paymentStatus === 'failed'
  )

  const refundedOrders = upiOrders.filter(
    (order) => order.paymentStatus === 'refunded'
  )

  function sumAmounts(records) {
    return records.reduce(
      (total, order) =>
        total + totalAmount(order),
      0
    )
  }

  // Payment Statistics

  const statistics = [
    {
      title: 'Total Received',
      amount: sumAmounts(paidOrders),
      count: paidOrders.length,
      Icon: Wallet,
    },
    {
      title: 'Pending Payments',
      amount: sumAmounts(pendingOrders),
      count: pendingOrders.length,
      Icon: Clock,
    },
    {
      title: 'Failed Payments',
      amount: sumAmounts(failedOrders),
      count: failedOrders.length,
      Icon: CircleX,
    },
    {
      title: 'Refunded Payments',
      amount: sumAmounts(refundedOrders),
      count: refundedOrders.length,
      Icon: RotateCcw,
    },
  ]

  // Search and Filter Payments

  const filteredOrders = upiOrders.filter((order) => {

    const term =
      search.trim().toLowerCase()

    const matchesSearch = [
      order.id,
      order.customer.name,
      order.customer.email,
      order.transactionReference,
      order.refundReference,
    ].some((value) =>
      String(value || '')
        .toLowerCase()
        .includes(term)
    )

    const matchesStatus =
      statusFilter === 'all' ||
      order.paymentStatus === statusFilter

    const date =
      localDate(order.createdAt)

    return (
      matchesSearch &&
      matchesStatus &&
      (!dateFrom || date >= dateFrom) &&
      (!dateTo || date <= dateTo)
    )
  })

  // Open Payment Details

  function openPayment(order) {
    setSelectedId(order.id)
    setReference('')
    setMessage('')
  }

  // Close Payment Details

  function closePayment() {
    setSelectedId(null)
    setReference('')
    setMessage('')
  }

  // Clear Filters

  function clearFilters() {
    setSearch('')
    setStatusFilter('all')
    setDateFrom('')
    setDateTo('')
  }

  // Record Completed Refund

  function recordRefund() {

    if (!selected) return

    // Retrieve Latest Order Records

    const latestOrders =
      loadRecords(ORDER_KEY)

    const currentOrder = latestOrders.find(
      (order) => order.id === selected.id
    )

    if (!currentOrder) {

      setMessage(
        'Order record could not be found.'
      )

      return
    }

    // Validate Refund Eligibility

    if (
      currentOrder.paymentMethod !== 'UPI' ||
      currentOrder.status !== 'cancelled' ||
      currentOrder.paymentStatus !== 'paid'
    ) {

      setMessage(
        'Only cancelled and paid UPI orders are eligible for this refund record.'
      )

      return
    }

    // Validate Refund Reference

    const cleanReference =
      reference.trim()

    if (!cleanReference) {

      setMessage(
        'Please enter the refund transaction reference.'
      )

      return
    }

    const refundAmount =
      totalAmount(currentOrder)

    // Confirm Refund Record

    const confirmed = window.confirm(
      `Record a completed refund of ${money(refundAmount)}? This is a local payment record and will not transfer any money.`
    )

    if (!confirmed) return

    const date =
      new Date().toISOString()

    const note =
      'Full UPI refund recorded by admin.'

    // Update Shared Orders

    const updatedOrders = latestOrders.map(
      (order) => {

        if (order.id !== currentOrder.id) {
          return order
        }

        return {
          ...order,

          paymentStatus: 'refunded',

          paymentUpdatedAt: date,

          refundedAt: date,

          refundReference: cleanReference,

          refundAmount,

          paymentHistory: [

            ...(order.paymentHistory || []),

            {
              status: 'refunded',

              at: date,

              note,

              reference: cleanReference,

              amount: refundAmount,
            },

          ],

          history: [

            ...(order.history || []),

            {
              status: order.status,

              at: date,

              note,
            },

          ],
        }
      }
    )

    // Save Updated Order Information

    try {

      localStorage.setItem(
        ORDER_KEY,
        JSON.stringify(updatedOrders)
      )

      setOrders(updatedOrders)

      setReference('')

      setMessage(
        'Refund record saved successfully. No money has been transferred.'
      )

    } catch (error) {

      setMessage(
        'Unable to save refund information.'
      )

      console.error(error)
    }
  }

  // Check Refund Availability

  const canRecordRefund =
    selected &&
    selected.paymentMethod === 'UPI' &&
    selected.status === 'cancelled' &&
    selected.paymentStatus === 'paid'

  return (
    <div className="space-y-6 text-primary-green">

      {/* Page Header */}

      <div>

        <h1 className="text-3xl font-bold">
          Payments
        </h1>

        <p className="mt-2 text-secondary-green">
          Manage UPI payments, transactions and refunds.
        </p>

      </div>

      {/* Payment Statistics */}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">

        {statistics.map(({
          title,
          amount,
          count,
          Icon,
        }) => (

          <div
            key={title}
            className="rounded-xl border border-light-green bg-cream p-5"
          >

            <div className="flex items-center justify-between gap-3">

              <p className="text-sm text-secondary-green">
                {title}
              </p>

              <div className="rounded-xl bg-light-green p-3">

                <Icon size={25} />

              </div>

            </div>

            <h2 className="mt-3 text-2xl font-bold">
              {money(amount)}
            </h2>

            <p className="mt-2 text-sm text-secondary-green">

              {count} {count === 1 ? 'order' : 'orders'}

            </p>

          </div>

        ))}

      </div>

      {/* Payments Table Panel */}

      <section className="space-y-5 rounded-xl border border-light-green bg-cream p-5">

        {/* Search and Filters */}

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">

          {/* Search */}

          <Field
            label="Search"
            id="payment-search"
          >

            <div className="relative">

              <Search
                size={19}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-secondary-green"
              />

              <input
                id="payment-search"
                type="text"
                value={search}
                onChange={(event) =>
                  setSearch(event.target.value)
                }
                placeholder="Order ID, customer or reference..."
                className={`${inputStyle} pl-10`}
              />

            </div>

          </Field>

          {/* Payment Status Filter */}

          <Field
            label="Payment Status"
            id="payment-status-filter"
          >

            <select
              id="payment-status-filter"
              value={statusFilter}
              onChange={(event) =>
                setStatusFilter(event.target.value)
              }
              className={inputStyle}
            >

              <option value="all">
                All Status
              </option>

              {Object.entries(PAYMENT_STATUS).map(
                ([value, label]) => (

                  <option
                    key={value}
                    value={value}
                  >
                    {label}
                  </option>

                )
              )}

            </select>

          </Field>

          {/* Order Date From */}

          <Field
            label="Order Date From"
            id="payment-date-from"
          >

            <input
              id="payment-date-from"
              type="date"
              value={dateFrom}
              max={dateTo || undefined}
              onChange={(event) =>
                setDateFrom(event.target.value)
              }
              className={inputStyle}
            />

          </Field>

          {/* Order Date To */}

          <Field
            label="Order Date To"
            id="payment-date-to"
          >

            <input
              id="payment-date-to"
              type="date"
              value={dateTo}
              min={dateFrom || undefined}
              onChange={(event) =>
                setDateTo(event.target.value)
              }
              className={inputStyle}
            />

          </Field>

          {/* Clear Filters */}

          <div className="flex items-end">

            <button
              type="button"
              onClick={clearFilters}
              className={secondaryButton}
            >
              Clear Filters
            </button>

          </div>

        </div>

        {dateFrom && dateTo && dateFrom > dateTo && (

          <p
            role="alert"
            className="text-sm text-red-700"
          >

            Choose a valid date range.

          </p>

        )}

        {/* Payment Records Table */}

        <div className="overflow-x-auto">

          <table className="w-full whitespace-nowrap text-left text-sm">

            <thead className="bg-light-green">

              <tr>

                {[
                  'Order ID',
                  'Customer',
                  'Order Date',
                  'Amount',
                  'Method',
                  'Transaction Reference',
                  'Payment Status',
                  'Actions',
                ].map((title) => (

                  <th
                    key={title}
                    className="p-4 font-semibold"
                  >
                    {title}
                  </th>

                ))}

              </tr>

            </thead>

            <tbody>

              {filteredOrders.length === 0 ? (

                <tr>

                  <td
                    colSpan={8}
                    className="py-16 text-center text-secondary-green"
                  >

                    <Wallet
                      size={42}
                      className="mx-auto mb-3"
                    />

                    <h3 className="font-semibold">
                      No payments found
                    </h3>

                    <p className="mt-2">

                      UPI payment records appear when orders are available.

                    </p>

                  </td>

                </tr>

              ) : (

                filteredOrders.map((order) => (

                  <tr
                    key={order.id}
                    className="border-b border-light-green hover:bg-beige"
                  >

                    {/* Order ID */}

                    <td className="p-4 font-bold">
                      {order.id}
                    </td>

                    {/* Customer */}

                    <td className="p-4">

                      <p className="font-medium">
                        {order.customer.name}
                      </p>

                      <p className="text-xs text-secondary-green">

                        {order.customer.city}

                      </p>

                    </td>

                    {/* Order Date */}

                    <td className="p-4">

                      {formatDate(order.createdAt)}

                    </td>

                    {/* Amount */}

                    <td className="p-4 font-semibold">

                      {money(totalAmount(order))}

                    </td>

                    {/* Payment Method */}

                    <td className="p-4">

                      UPI

                    </td>

                    {/* Transaction Reference */}

                    <td className="p-4">

                      {order.transactionReference ||
                        'Not available'}

                    </td>

                    {/* Payment Status */}

                    <td className="p-4">

                      <StatusBadge
                        value={order.paymentStatus}
                      />

                    </td>

                    {/* View Payment */}

                    <td className="p-4">

                      <button
                        type="button"
                        title="View Payment Details"
                        aria-label={`View payment for ${order.id}`}
                        onClick={() =>
                          openPayment(order)
                        }
                        className="rounded-lg bg-light-green p-2 hover:bg-secondary-green hover:text-white"
                      >

                        <Eye size={19} />

                      </button>

                    </td>

                  </tr>

                ))

              )}

            </tbody>

          </table>

        </div>

        {/* Table Footer */}

        <p className="text-sm text-secondary-green">

          Showing {filteredOrders.length} of {upiOrders.length} payment records

        </p>

      </section>

      {/* Payment Details Modal */}

      {selected && (

        <Modal
          title={`Payment — ${selected.id}`}
          onClose={closePayment}
        >

          {/* Payment Amount */}

          <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl bg-light-green p-5">

            <div>

              <p className="text-sm text-secondary-green">
                Order Amount
              </p>

              <h3 className="mt-2 text-3xl font-bold">

                {money(totalAmount(selected))}

              </h3>

            </div>

            <StatusBadge
              value={selected.paymentStatus}
            />

          </div>

          {/* Customer and Payment Information */}

          <div className="grid gap-4 sm:grid-cols-2">

            {/* Customer Information */}

            <div className="space-y-3 rounded-xl border border-light-green p-4">

              <h3 className="font-bold">
                Customer Information
              </h3>

              <div>

                <p className="text-sm text-secondary-green">
                  Customer Name
                </p>

                <p className="font-medium">

                  {selected.customer.name}

                </p>

              </div>

              <div>

                <p className="text-sm text-secondary-green">
                  Email Address
                </p>

                <p className="break-all">

                  {selected.customer.email}

                </p>

              </div>

              <div>

                <p className="text-sm text-secondary-green">
                  Phone Number
                </p>

                {selected.customer.phone ? (

                  <a
                    href={`tel:${selected.customer.phone.replace(/[^\d+]/g, '')}`}
                    className="hover:underline"
                  >

                    {selected.customer.phone}

                  </a>

                ) : (

                  <p>Not provided</p>

                )}

              </div>

            </div>

            {/* Payment Information */}

            <div className="space-y-3 rounded-xl border border-light-green p-4">

              <h3 className="font-bold">
                Payment Information
              </h3>

              <div>

                <p className="text-sm text-secondary-green">
                  Payment Method
                </p>

                <p className="font-medium">
                  UPI
                </p>

              </div>

              <div>

                <p className="text-sm text-secondary-green">
                  Transaction Reference
                </p>

                <p className="break-all">

                  {selected.transactionReference ||
                    'Not available'}

                </p>

              </div>

              <div>

                <p className="text-sm text-secondary-green">
                  Order Status
                </p>

                <p>

                  {orderStatus(selected.status)}

                </p>

              </div>

              <div>

                <p className="text-sm text-secondary-green">
                  Payment Updated
                </p>

                <p>

                  {formatDate(
                    selected.paymentUpdatedAt
                  )}

                </p>

              </div>

            </div>

          </div>

          {/* Amount Breakdown */}

          <div className="space-y-2 rounded-xl border border-light-green p-4">

            <h3 className="mb-3 font-bold">
              Amount Breakdown
            </h3>

            <div className="flex justify-between">

              <span>Subtotal</span>

              <span>

                {money(
                  selected.items.reduce(
                    (total, item) =>
                      total +
                      item.quantity * item.price,
                    0
                  )
                )}

              </span>

            </div>

            <div className="flex justify-between">

              <span>Delivery Charge</span>

              <span>

                {money(
                  selected.deliveryCharge || 0
                )}

              </span>

            </div>

            <div className="flex justify-between">

              <span>Discount</span>

              <span>

                -{money(selected.discount || 0)}

              </span>

            </div>

            <div className="flex justify-between border-t border-light-green pt-3 text-lg font-bold">

              <span>Total Amount</span>

              <span>

                {money(totalAmount(selected))}

              </span>

            </div>

          </div>

          {/* Pending Payment Information */}

          {selected.paymentStatus === 'pending' && (

            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">

              <h3 className="flex items-center gap-2 font-semibold text-amber-900">

                <Clock size={19} />

                Awaiting Payment Confirmation

              </h3>

              <p className="mt-2 text-sm text-amber-800">

                The UPI payment has not been confirmed.
                The order should remain pending until
                payment is successfully verified.

              </p>

            </div>

          )}

          {/* Failed Payment Information */}

          {selected.paymentStatus === 'failed' && (

            <div className="rounded-xl border border-red-200 bg-red-50 p-4">

              <h3 className="flex items-center gap-2 font-semibold text-red-800">

                <CircleX size={19} />

                Payment Failed

              </h3>

              <p className="mt-2 text-sm text-red-700">

                The UPI transaction was unsuccessful.
                A successful payment is required before
                order confirmation.

              </p>

            </div>

          )}

          {/* Refund Recording */}

          {canRecordRefund && (

            <div className="space-y-4 rounded-xl border border-amber-200 bg-amber-50 p-4">

              <h3 className="flex items-center gap-2 font-bold text-amber-900">

                <RotateCcw size={19} />

                Refund Required

              </h3>

              <p className="text-sm text-amber-800">

                This order was cancelled after successful payment.

              </p>

              <p className="font-semibold">

                Refund Amount: {money(totalAmount(selected))}

              </p>

              <Field
                label="Refund Transaction Reference *"
                id="refund-reference"
              >

                <input
                  id="refund-reference"
                  type="text"
                  value={reference}
                  onChange={(event) =>
                    setReference(event.target.value)
                  }
                  placeholder="Enter refund transaction reference"
                  className={inputStyle}
                />

              </Field>

              <p className="text-xs text-amber-800">

                Record the refund only after it has been
                completed separately. This action does not
                issue a real refund.

              </p>

              <button
                type="button"
                disabled={!reference.trim()}
                onClick={recordRefund}
                className="rounded-lg bg-amber-700 px-5 py-3 font-medium text-white hover:bg-amber-800 disabled:opacity-50"
              >
                Record Refund
              </button>

            </div>

          )}

          {/* Refunded Payment Information */}

          {selected.paymentStatus === 'refunded' && (

            <div className="space-y-3 rounded-xl bg-light-green p-4">

              <h3 className="font-bold">
                Refund Information
              </h3>

              <p>

                Refund Amount:{' '}

                {money(
                  selected.refundAmount ??
                  totalAmount(selected)
                )}

              </p>

              <p>

                Refund Reference:{' '}

                {selected.refundReference ||
                  'Not recorded'}

              </p>

              <p>

                Refunded On:{' '}

                {formatDate(selected.refundedAt)}

              </p>

            </div>

          )}

          {/* Payment History */}

          <section className="space-y-3">

            <h3 className="font-bold">
              Payment History
            </h3>

            {(selected.paymentHistory || []).length === 0 ? (

              <div className="rounded-lg bg-beige p-4 text-sm text-secondary-green">

                No payment updates recorded yet.

              </div>

            ) : (

              <ol className="space-y-4 border-l-2 border-light-green pl-4">

                {selected.paymentHistory.map(
                  (entry, index) => (

                    <li
                      key={`${entry.at}-${index}`}
                      className="space-y-1"
                    >

                      <div className="flex flex-wrap items-center gap-3">

                        <StatusBadge
                          value={entry.status}
                        />

                        <p className="text-xs text-secondary-green">

                          {formatDate(entry.at)}

                        </p>

                      </div>

                      <p className="text-sm">

                        {entry.note}

                      </p>

                      {entry.reference && (

                        <p className="text-xs text-secondary-green">

                          Reference: {entry.reference}

                        </p>

                      )}

                    </li>

                  )
                )}

              </ol>

            )}

          </section>

          {/* Feedback Message */}

          {message && (

            <div
              role="status"
              className="rounded-lg bg-light-green p-4 text-sm"
            >

              {message}

            </div>

          )}

          {/* Modal Footer */}

          <div className="flex justify-end border-t border-light-green pt-4">

            <button
              type="button"
              onClick={closePayment}
              className={secondaryButton}
            >
              Close
            </button>

          </div>

        </Modal>

      )}

    </div>
  )
}

export default Payments