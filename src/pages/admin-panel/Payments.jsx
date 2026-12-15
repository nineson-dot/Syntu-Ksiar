import { useEffect, useState } from 'react'
import {
  Wallet,
  Clock,
  CircleCheck,
  CircleX,
  Search,
  Eye,
  X,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react'
import {
  orderService,
  PAYMENT_STATUS_LABELS,
} from '../../services/orderService.js'
import {
  getPaymentMethodLabel,
  PAYMENT_METHODS,
} from '../../services/storeSettingsService.js'

const inputStyle =
  'w-full rounded-lg border border-light-green bg-cream px-3.5 py-2.5 outline-none focus:border-primary-green'

function formatMoney(value) {
  return Number(value || 0).toLocaleString('en-IN', {
    style: 'currency',
    currency: 'INR',
  })
}

function formatDateTime(value) {
  if (!value) return 'Not recorded'
  return new Date(value).toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  })
}

function StatusBadge({ status }) {
  const styles = {
    paid: 'bg-green-100 text-green-800',
    pending: 'bg-amber-100 text-amber-800',
    failed: 'bg-red-100 text-red-700',
    refunded: 'bg-gray-100 text-gray-700',
  }
  return (
    <span
      className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${
        styles[status] || 'bg-beige text-primary-green'
      }`}
    >
      {PAYMENT_STATUS_LABELS[status] || status}
    </span>
  )
}

function Payments() {
  const [payments, setPayments] = useState([])
  const [loading, setLoading] = useState(true)
  const [pageError, setPageError] = useState('')
  const [pageSuccess, setPageSuccess] = useState('')

  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [methodFilter, setMethodFilter] = useState('all')

  const [selectedPayment, setSelectedPayment] = useState(null)
  const [txRef, setTxRef] = useState('')
  const [notes, setNotes] = useState('')
  const [saving, setSaving] = useState(false)
  const [modalError, setModalError] = useState('')

  useEffect(() => {
    let active = true
    async function loadPayments() {
      try {
        const data = await orderService.listAdminPayments()
        if (active) {
          setPayments(data)
          setPageError('')
        }
      } catch (err) {
        if (active) {
          setPageError(
            err instanceof Error ? err.message : 'Unable to load payments.'
          )
        }
      } finally {
        if (active) setLoading(false)
      }
    }
    loadPayments()
    return () => {
      active = false
    }
  }, [])

  const openModal = (payment) => {
    setSelectedPayment(payment)
    setTxRef(payment.transaction_reference || '')
    setNotes(payment.notes || '')
    setModalError('')
  }

  const handleUpdatePayment = async (targetStatus) => {
    if (!selectedPayment || saving) return

    const requiresRef =
      targetStatus === 'paid' &&
      PAYMENT_METHODS[selectedPayment.payment_method]?.requiresReference

    if (requiresRef && !txRef.trim()) {
      setModalError(
        `Transaction reference is required when marking ${getPaymentMethodLabel(selectedPayment.payment_method)} as paid.`
      )
      return
    }

    if (
      !window.confirm(
        `Record payment for order ${selectedPayment.order?.order_number || ''} as "${targetStatus.toUpperCase()}"?`
      )
    ) {
      return
    }

    setSaving(true)
    setModalError('')
    setPageSuccess('')
    try {
      await orderService.recordManualPayment({
        paymentId: selectedPayment.id,
        status: targetStatus,
        transactionReference: txRef,
        notes,
      })
      const refreshed = await orderService.listAdminPayments()
      setPayments(refreshed)
      const updated =
        refreshed.find((p) => p.id === selectedPayment.id) || null
      setSelectedPayment(updated)
      setPageSuccess(
        `Payment for ${selectedPayment.order?.order_number || 'order'} updated to ${targetStatus.toUpperCase()}.`
      )
    } catch (err) {
      setModalError(
        err instanceof Error ? err.message : 'Unable to record payment.'
      )
    } finally {
      setSaving(false)
    }
  }

  const filteredPayments = payments.filter((p) => {
    const q = search.trim().toLowerCase()
    const matchesSearch =
      !q ||
      (p.order?.order_number || '').toLowerCase().includes(q) ||
      (p.customer?.full_name || '').toLowerCase().includes(q) ||
      (p.customer?.email || '').toLowerCase().includes(q) ||
      (p.transaction_reference || '').toLowerCase().includes(q)

    const matchesStatus =
      statusFilter === 'all' || p.payment_status === statusFilter
    const matchesMethod =
      methodFilter === 'all' || p.payment_method === methodFilter

    return matchesSearch && matchesStatus && matchesMethod
  })

  const totalReceived = payments
    .filter((p) => p.payment_status === 'paid')
    .reduce((sum, p) => sum + p.amount, 0)

  const stats = [
    {
      title: 'Received Revenue',
      value: formatMoney(totalReceived),
      Icon: Wallet,
    },
    {
      title: 'Paid Records',
      value: payments.filter((p) => p.payment_status === 'paid').length,
      Icon: CircleCheck,
    },
    {
      title: 'Pending Verification',
      value: payments.filter((p) => p.payment_status === 'pending').length,
      Icon: Clock,
    },
    {
      title: 'Failed / Refunded',
      value: payments.filter((p) =>
        ['failed', 'refunded'].includes(p.payment_status)
      ).length,
      Icon: CircleX,
    },
  ]

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-primary-green">Payments</h1>
        <p className="mt-2 text-secondary-green">
          Track customer payment history and manually record received payments.
        </p>
      </div>

      {pageError && (
        <div
          role="alert"
          className="bg-red-50 border border-red-200 text-red-700 rounded-xl p-4 flex items-center justify-between text-sm"
        >
          <span className="flex items-center gap-2">
            <AlertCircle size={18} />
            {pageError}
          </span>
          <button
            type="button"
            onClick={() => setPageError('')}
            className="cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {pageSuccess && (
        <div
          role="status"
          className="bg-light-green text-primary-green rounded-xl p-4 flex items-center justify-between text-sm font-medium"
        >
          <span className="flex items-center gap-2">
            <CheckCircle2 size={18} />
            {pageSuccess}
          </span>
          <button
            type="button"
            onClick={() => setPageSuccess('')}
            className="cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
        {stats.map(({ title, value, Icon }) => (
          <div
            key={title}
            className="bg-cream border border-light-green rounded-xl p-5 flex items-center justify-between"
          >
            <div>
              <p className="text-sm text-secondary-green">{title}</p>
              <h2 className="text-2xl font-bold mt-2">{value}</h2>
            </div>
            <div className="bg-light-green p-3.5 rounded-xl">
              <Icon size={23} />
            </div>
          </div>
        ))}
      </div>

      <div className="bg-cream border border-light-green rounded-xl p-5 space-y-5">
        <div className="flex flex-wrap gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search
              size={18}
              className="absolute left-3.5 top-3 text-secondary-green"
            />
            <input
              type="text"
              placeholder="Search order #, customer or reference..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className={`${inputStyle} pl-10`}
            />
          </div>

          <select
            aria-label="Filter by payment status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-light-green bg-cream px-4 py-2.5"
          >
            <option value="all">All Statuses</option>
            {Object.entries(PAYMENT_STATUS_LABELS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by payment method"
            value={methodFilter}
            onChange={(e) => setMethodFilter(e.target.value)}
            className="rounded-lg border border-light-green bg-cream px-4 py-2.5"
          >
            <option value="all">All Methods</option>
            {Object.values(PAYMENT_METHODS).map((m) => (
              <option key={m.id} value={m.id}>
                {m.label}
              </option>
            ))}
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-light-green">
              <tr>
                <th className="p-3.5">Order #</th>
                <th className="p-3.5">Customer</th>
                <th className="p-3.5">Method</th>
                <th className="p-3.5">Amount</th>
                <th className="p-3.5">Status</th>
                <th className="p-3.5">Reference</th>
                <th className="p-3.5">Paid At</th>
                <th className="p-3.5">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-green">
              {loading ? (
                <tr>
                  <td
                    colSpan={8}
                    className="text-center py-14 text-secondary-green"
                  >
                    Loading payments...
                  </td>
                </tr>
              ) : filteredPayments.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="text-center py-14 text-secondary-green"
                  >
                    No payment records found.
                  </td>
                </tr>
              ) : (
                filteredPayments.map((payment) => (
                  <tr key={payment.id} className="hover:bg-beige">
                    <td className="p-3.5 font-bold whitespace-nowrap">
                      {payment.order?.order_number || '—'}
                    </td>
                    <td className="p-3.5">
                      <p className="font-semibold">
                        {payment.customer?.full_name ||
                          payment.order?.shipping_recipient_name ||
                          '—'}
                      </p>
                      <p className="text-xs text-secondary-green">
                        {payment.customer?.email || ''}
                      </p>
                    </td>
                    <td className="p-3.5">
                      {getPaymentMethodLabel(payment.payment_method)}
                    </td>
                    <td className="p-3.5 font-semibold whitespace-nowrap">
                      {formatMoney(payment.amount)}
                    </td>
                    <td className="p-3.5">
                      <StatusBadge status={payment.payment_status} />
                    </td>
                    <td className="p-3.5 font-mono text-xs">
                      {payment.transaction_reference || '—'}
                    </td>
                    <td className="p-3.5 text-xs text-secondary-green whitespace-nowrap">
                      {formatDateTime(payment.paid_at)}
                    </td>
                    <td className="p-3.5">
                      <button
                        type="button"
                        onClick={() => openModal(payment)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-light-green text-primary-green font-medium cursor-pointer"
                      >
                        <Eye size={15} />
                        Details
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Payment Details & Manual Recording Modal */}
      {selectedPayment && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
          <div
            role="dialog"
            aria-modal="true"
            className="bg-cream w-full max-w-lg rounded-2xl shadow-xl p-6 space-y-5 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-light-green">
              <div>
                <h2 className="text-xl font-bold">
                  Payment for {selectedPayment.order?.order_number || 'Order'}
                </h2>
                <p className="text-xs text-secondary-green mt-1">
                  Created {formatDateTime(selectedPayment.created_at)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedPayment(null)}
                className="cursor-pointer"
              >
                <X size={22} />
              </button>
            </div>

            {modalError && (
              <div
                role="alert"
                className="bg-red-50 border border-red-200 text-red-700 rounded-lg p-3 text-sm"
              >
                {modalError}
              </div>
            )}

            <div className="grid grid-cols-2 gap-3 text-sm">
              <div className="bg-beige rounded-lg p-3">
                <p className="text-xs text-secondary-green">Amount</p>
                <p className="font-bold text-base">
                  {formatMoney(selectedPayment.amount)}
                </p>
              </div>
              <div className="bg-beige rounded-lg p-3">
                <p className="text-xs text-secondary-green">Status</p>
                <div className="mt-1">
                  <StatusBadge status={selectedPayment.payment_status} />
                </div>
              </div>
              <div className="bg-beige rounded-lg p-3">
                <p className="text-xs text-secondary-green">Method</p>
                <p className="font-semibold">
                  {getPaymentMethodLabel(selectedPayment.payment_method)}
                </p>
              </div>
              <div className="bg-beige rounded-lg p-3">
                <p className="text-xs text-secondary-green">Paid At</p>
                <p className="font-semibold text-xs mt-1">
                  {formatDateTime(selectedPayment.paid_at)}
                </p>
              </div>
            </div>

            {selectedPayment.verifier && (
              <p className="text-xs text-secondary-green">
                Verified by <strong>{selectedPayment.verifier.full_name}</strong>{' '}
                on {formatDateTime(selectedPayment.verified_at)}
              </p>
            )}

            {selectedPayment.payment_status === 'pending' && (
              <div className="space-y-3 pt-2 border-t border-light-green">
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Transaction / Payment Reference
                    {PAYMENT_METHODS[selectedPayment.payment_method]
                      ?.requiresReference
                      ? ' *'
                      : ' (Optional)'}
                  </label>
                  <input
                    type="text"
                    value={txRef}
                    onChange={(e) => setTxRef(e.target.value)}
                    placeholder="e.g. UTR / UPI Ref / Cash Receipt #"
                    className={inputStyle}
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Notes (Optional)
                  </label>
                  <textarea
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Optional verification notes..."
                    className={inputStyle}
                  />
                </div>

                <div className="flex flex-wrap gap-2.5 pt-1">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handleUpdatePayment('paid')}
                    className="bg-primary-green text-cream px-4 py-2.5 rounded-lg text-sm font-semibold hover:bg-secondary-green cursor-pointer disabled:opacity-50"
                  >
                    {saving ? 'Recording...' : 'Mark Payment Received'}
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handleUpdatePayment('failed')}
                    className="border border-red-300 bg-red-50 text-red-700 px-4 py-2.5 rounded-lg text-sm font-semibold cursor-pointer disabled:opacity-50"
                  >
                    Mark Failed
                  </button>
                </div>
              </div>
            )}

            {selectedPayment.payment_status === 'paid' && (
              <div className="pt-2 border-t border-light-green flex justify-end">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleUpdatePayment('refunded')}
                  className="border border-gray-300 bg-white text-gray-800 px-4 py-2 rounded-lg text-sm font-semibold cursor-pointer disabled:opacity-50"
                >
                  Mark as Refunded
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

export default Payments
