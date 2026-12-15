import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

import {
  STAFF_KEY,
  ORDER_KEY,
  loadRecords,
  useSavedRecords,
} from '../../data/deliveryWorkflow.js'

import {
  loadDeliveryAreas,
  normalizeDistrict,
  getDeliveryZoneByDistrict,
} from '../../data/deliveryAreas.js'

import {
  mergeCustomerDemoOrders,
  syncCustomerDemoOrders,
} from '../../data/adminDemoOrders.js'

import {
  ShoppingBag,
  Clock,
  Package,
  Truck,
  CircleCheck,
  CircleX,
  Search,
  Eye,
  X,
  Printer,
  MapPin,
  UserRound,
  CreditCard,
  Phone,
} from 'lucide-react'

// =========================================
// ORDER STATUS
// =========================================

const STATUS = {
  pending: 'Pending',
  confirmed: 'Confirmed',
  processing: 'Processing',
  packed: 'Packed',
  out_for_delivery: 'Out for Delivery',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
}

const FLOW = [
  'pending',
  'confirmed',
  'processing',
  'packed',
  'out_for_delivery',
  'delivered',
]

// =========================================
// PAYMENT STATUS
// =========================================

const PAYMENT = {
  pending: 'Pending',
  paid: 'Paid',
  simulated_success: 'Test Payment Successful',
  failed: 'Failed',
  refunded: 'Refunded',
}

// Empty delivery assignment

const emptyDelivery = {
  staffId: '',
  staff: '',
  location: '',
  landmark: '',
  instructions: '',
}

// Reusable styles

const inputStyle =
  'w-full rounded-lg border border-light-green bg-cream px-3 py-2.5 outline-none focus:border-primary-green focus:ring-1 focus:ring-primary-green'

const primaryButton =
  'inline-flex items-center justify-center gap-2 rounded-lg bg-primary-green px-4 py-2.5 font-medium text-cream hover:bg-secondary-green disabled:opacity-50 disabled:cursor-not-allowed'

const secondaryButton =
  'inline-flex items-center justify-center gap-2 rounded-lg border border-light-green px-4 py-2.5 hover:bg-beige disabled:opacity-50 disabled:cursor-not-allowed'

// =========================================
// HELPER FUNCTIONS
// =========================================

const money = (value) =>
  Number(value).toLocaleString('en-IN', {
    style: 'currency',
    currency: 'INR',
  })

const dateLabel = (value) =>
  new Date(value).toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  })

function daysAgo(days) {
  const date = new Date()
  date.setDate(date.getDate() - days)
  return date.toISOString()
}

function localDate(value) {
  const date = new Date(value)

  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-')
}

// Calculate subtotal

function subtotal(order) {
  return order.items.reduce(
    (total, item) =>
      total + item.price * item.quantity,
    0
  )
}

// Calculate total amount

function totalAmount(order) {
  return (
    subtotal(order) +
    order.deliveryCharge -
    order.discount
  )
}

// Check successful UPI payment

function hasPaidUPI(order) {
  return (
    order?.paymentMethod === 'UPI' &&
    (
      order?.paymentStatus === 'paid' ||
      (
        order.demo === true &&
        order.paymentStatus === 'simulated_success'
      )
    )
  )
}

// =========================================
// TEMPORARY SAMPLE ORDER
// =========================================

function createOrder(
  number,
  name,
  city,
  state,
  pin,
  status,
  paymentStatus,
  items,
  days,
  deliveryCharge,
  delivery = emptyDelivery
) {
  const createdAt = daysAgo(days)

  const history = [
    {
      status: 'pending',
      at: createdAt,
      note: 'Order placed',
    },
  ]

  if (status !== 'pending') {
    history.push({
      status,
      at: createdAt,
      note: 'Sample order status',
    })
  }

  return {
    id: 'SK-' + number,

    demo: true,

    customer: {
      name,

      deliveryAreaId: '',

      email:
        name.toLowerCase().replaceAll(' ', '.') +
        '@example.com',

      phone: '+91 XXXXX XXXXX',

      address: 'Example delivery address',

      landmark: 'Example landmark',

      deliveryInstructions:
        'Please call before delivery.',

      city,

      state,

      pin,

      country: 'India',
    },

    createdAt,

    status,

    paymentMethod: 'UPI',

    paymentStatus,

    transactionReference:
      paymentStatus === 'paid' ||
      paymentStatus === 'refunded' ||
      paymentStatus === 'simulated_success'
        ? 'DEMO-' + number
        : '',

    items,

    deliveryCharge,

    discount: 0,

    delivery: { ...delivery },

    history,

    cancellationReason: '',
  }
}

function initialOrders() {
  return [
    createOrder(
      1005,
      'Demo Customer',
      'Shillong',
      'Meghalaya',
      '793001',
      'pending',
      'simulated_success',
      [
        {
          id: 'item-1',
          name: 'Monstera Deliciosa',
          price: 499,
          quantity: 2,
        },
        {
          id: 'item-2',
          name: 'Rose Plant',
          price: 249,
          quantity: 1,
        },
      ],
      0,
      51
    ),
  ]
}

// =========================================
// STATUS BADGE
// =========================================

function StatusBadge({
  value,
  payment = false,
}) {
  const label =
    (payment ? PAYMENT : STATUS)[value] ||
    value

  const style = [
    'delivered',
    'paid',
    'simulated_success',
  ].includes(value)
    ? 'bg-green-100 text-green-800'
    : ['cancelled', 'failed'].includes(value)
      ? 'bg-red-100 text-red-800'
      : value === 'pending'
        ? 'bg-amber-100 text-amber-800'
        : value === 'refunded'
          ? 'bg-beige text-primary-green border border-light-green'
          : 'bg-light-green text-primary-green'

  return (
    <span
      className={`inline-flex whitespace-nowrap rounded-full px-3 py-1 text-xs font-medium ${style}`}
    >
      {label}
    </span>
  )
}

// =========================================
// REUSABLE FORM FIELD
// =========================================

function Field({ label, id, children }) {
  return (
    <div>
      <label
        htmlFor={id}
        className="mb-1.5 block text-sm font-semibold text-primary-green"
      >
        {label}
      </label>

      {children}
    </div>
  )
}

// =========================================
// REUSABLE MODAL
// =========================================

function Modal({
  title,
  children,
  onClose,
  invoice = false,
}) {
  const ref = useRef(null)

  useEffect(() => {
    const node = ref.current

    if (node && !node.open) {
      node.showModal()
    }

    return () => {
      if (node?.open) {
        node.close()
      }
    }
  }, [])

  return createPortal(
    <dialog
      ref={ref}
      aria-labelledby="sk-order-dialog-title"
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      className={`fixed inset-0 m-auto w-[calc(100%_-_2rem)] max-w-3xl max-h-[90vh] overflow-y-auto rounded-2xl border border-light-green bg-cream p-0 text-primary-green shadow-xl backdrop:bg-black/40 ${
        invoice ? 'sk-order-invoice' : ''
      }`}
    >
      <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-light-green bg-cream px-5 py-4 sk-no-print">

        <h2
          id="sk-order-dialog-title"
          className="text-xl font-bold"
        >
          {title}
        </h2>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close dialog"
          className="rounded-lg p-2 hover:bg-light-green"
        >
          <X size={22} />
        </button>

      </div>

      <div className="space-y-5 p-5 sm:p-6">
        {children}
      </div>

    </dialog>,
    document.body
  )
}

// =========================================
// ORDERED PRODUCTS
// =========================================

function OrderItems({ order }) {
  return (
    <div className="overflow-x-auto rounded-lg border border-light-green">

      <table className="w-full text-left text-sm">

        <thead className="bg-light-green">
          <tr>
            <th className="p-3">Product</th>

            <th className="p-3 text-right">
              Qty
            </th>

            <th className="p-3 text-right">
              Unit Price
            </th>

            <th className="p-3 text-right">
              Total
            </th>
          </tr>
        </thead>

        <tbody>
          {order.items.map((item) => (
            <tr
              key={item.id}
              className="border-b border-light-green last:border-b-0"
            >

              <td className="p-3 font-medium">

                <div className="flex items-center gap-2">

                  {item.image ? (
                    <img
                      src={item.image}
                      alt=""
                      className="h-10 w-10 rounded-md object-cover"
                    />
                  ) : (
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-light-green">
                      <Package size={17} />
                    </div>
                  )}

                  <span>{item.name}</span>

                </div>

              </td>

              <td className="p-3 text-right">
                {item.quantity}
              </td>

              <td className="p-3 text-right whitespace-nowrap">
                {money(item.price)}
              </td>

              <td className="p-3 text-right whitespace-nowrap">
                {money(item.price * item.quantity)}
              </td>

            </tr>
          ))}
        </tbody>

      </table>

    </div>
  )
}

// =========================================
// ORDER TOTALS
// =========================================

function OrderTotals({ order }) {
  return (
    <div className="ml-auto max-w-sm space-y-2 rounded-lg bg-beige p-4 text-sm">

      <div className="flex justify-between gap-3">
        <span>Subtotal</span>
        <span>{money(subtotal(order))}</span>
      </div>

      <div className="flex justify-between gap-3">
        <span>Delivery Charge</span>
        <span>{money(order.deliveryCharge)}</span>
      </div>

      <div className="flex justify-between gap-3">
        <span>Discount</span>
        <span>-{money(order.discount)}</span>
      </div>

      <div className="flex justify-between gap-3 border-t border-light-green pt-3 text-lg font-bold">
        <span>Total Amount</span>
        <span>{money(totalAmount(order))}</span>
      </div>

    </div>
  )
}

// =========================================
// CUSTOMER ADDRESS
// =========================================

function customerAddress(customer) {
  return [
    customer.address,
    customer.locality,
    customer.city,
    customer.district,
    customer.state,
    customer.pin,
    customer.country,
  ]
    .filter(Boolean)
    .join(', ')
}

function deliveryDescription(delivery) {
  return delivery?.staff || 'Not assigned'
}

function hasDelivery(order) {
  return Boolean(
    order.delivery?.staffId &&
    order.delivery?.location?.trim()
  )
}

function isMeghalayaOrder(order) {
  return (
    String(order.customer.state || '')
      .trim()
      .toLowerCase() === 'meghalaya'
  )
}

// =========================================
// INVOICE
// =========================================

function Invoice({ order, onClose }) {
  return (
    <Modal
      title="Invoice Preview"
      onClose={onClose}
      invoice
    >

      <style>{`
        @media print {
          body > :not(.sk-order-invoice) {
            display: none !important;
          }

          dialog.sk-order-invoice {
            position: static !important;
            inset: auto !important;
            display: block !important;
            margin: 0 !important;
            width: 100% !important;
            max-width: none !important;
            max-height: none !important;
            overflow: visible !important;
            background: white !important;
            color: black !important;
            border: 0 !important;
            box-shadow: none !important;
          }

          .sk-order-invoice::backdrop {
            display: none !important;
          }

          .sk-no-print {
            display: none !important;
          }
        }
      `}</style>

      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-light-green pb-4">

        <div>

          <h2 className="text-2xl font-bold">
            Syntu Ksiar
          </h2>

          <p className="text-sm text-secondary-green">
            Sample order summary — not a tax invoice
          </p>

        </div>

        <div className="text-right">

          <p className="font-bold">
            {order.orderNumber || order.id}
          </p>

          <p className="text-sm">
            {dateLabel(order.createdAt)}
          </p>

        </div>

      </div>

      <div>

        <p className="text-sm text-secondary-green">
          Billed / Delivered To
        </p>

        <p className="font-semibold">
          {order.customer.name}
        </p>

        <p className="break-words text-sm">
          {customerAddress(order.customer)}
        </p>

      </div>

      <OrderItems order={order} />

      <OrderTotals order={order} />

      <p className="text-sm">
        Payment: {order.paymentMethod} ·{' '}
        {PAYMENT[order.paymentStatus]}
      </p>

      <p className="text-sm">
        Order Status: {STATUS[order.status]}
      </p>

      <div className="sk-no-print flex flex-wrap justify-end gap-3">

        <button
          type="button"
          onClick={onClose}
          className={secondaryButton}
        >
          Back to Order
        </button>

        <button
          type="button"
          onClick={() => window.print()}
          className={primaryButton}
        >
          <Printer size={18} />
          Print / Save PDF
        </button>

      </div>

    </Modal>
  )
}

// =========================================
// MAIN ORDERS COMPONENT
// =========================================

function Orders() {

  // Load saved admin orders

  const [orders, setOrders] =
    useSavedRecords(ORDER_KEY, initialOrders)

  // Import customer test orders

  useEffect(() => {
    function refreshOrders() {
      setOrders((previous) =>
        mergeCustomerDemoOrders(previous)
      )
    }

    refreshOrders()

    window.addEventListener(
      'focus',
      refreshOrders
    )

    function onStorage(event) {
      if (
        event.key?.startsWith(
          'syntu-ksiar-customer-demo-orders-'
        )
      ) {
        refreshOrders()
      }
    }

    window.addEventListener(
      'storage',
      onStorage
    )

    return () => {
      window.removeEventListener(
        'focus',
        refreshOrders
      )

      window.removeEventListener(
        'storage',
        onStorage
      )
    }
  }, [setOrders])

  // Synchronize admin updates with the customer

  useEffect(() => {
    syncCustomerDemoOrders(orders)
  }, [orders])

  // Load registered delivery staff

  const [registeredStaff] = useState(
    () => loadRecords(STAFF_KEY)
  )

  // Load registered delivery areas

  const [deliveryAreas] =
    useState(loadDeliveryAreas)

  // Search and filters

  const [search, setSearch] =
    useState('')

  const [statusFilter, setStatusFilter] =
    useState('all')

  const [paymentFilter, setPaymentFilter] =
    useState('all')

  const [dateFrom, setDateFrom] =
    useState('')

  const [dateTo, setDateTo] =
    useState('')

  // Modal state

  const [selectedId, setSelectedId] =
    useState(null)

  const [showInvoice, setShowInvoice] =
    useState(false)

  const [deliveryDraft, setDeliveryDraft] =
    useState(emptyDelivery)

  const [showAllStaff, setShowAllStaff] =
    useState(false)

  // Cancellation state

  const [cancelOpen, setCancelOpen] =
    useState(false)

  const [cancelReason, setCancelReason] =
    useState('')

  const [message, setMessage] =
    useState('')

  // Selected order

  const selected = orders.find(
    (order) => order.id === selectedId
  )

  const paymentReady = hasPaidUPI(selected)

  // =========================================
  // IDENTIFY CUSTOMER DELIVERY AREA
  // =========================================

  const selectedDistrict =
    selected?.customer.district ||
    (
      selected?.id === 'SK-1005'
        ? 'East Khasi Hills'
        : ''
    )

  const selectedZone =
    getDeliveryZoneByDistrict(selectedDistrict)

  // Match the registered PIN code and district

  const areaMatches =
    selected &&
    selectedZone &&
    isMeghalayaOrder(selected)
      ? deliveryAreas.filter(
          (area) =>
            area?.coverageType === 'pincode' &&

            area.zone === selectedZone.id &&

            normalizeDistrict(area.district) ===
              normalizeDistrict(selectedDistrict) &&

            String(area.pincode ?? '').trim() ===
              String(selected.customer.pin ?? '').trim()
        )
      : []

  const selectedArea =
    areaMatches.length === 1
      ? areaMatches[0]
      : undefined

  // =========================================
  // DELIVERY STAFF WORKLOAD
  // =========================================

  function staffWorkload(staffId) {
    return orders.filter(
      (order) =>
        order.delivery?.staffId === staffId &&

        !['delivered', 'cancelled'].includes(
          order.status
        )
    ).length
  }

  function isStaffDelivering(staffId) {
    return orders.some(
      (order) =>
        order.delivery?.staffId === staffId &&

        order.status === 'out_for_delivery'
    )
  }

  // Get staff preferred delivery areas

  function getStaffAreas(staff) {
    return deliveryAreas.filter(
      (area) =>
        area?.coverageType === 'pincode' &&

        area.active === true &&

        (staff.areaIds || []).includes(area.id)
    )
  }

  // =========================================
  // RECOMMEND DELIVERY STAFF
  // =========================================

  function staffPriority(staff) {
    if (!selectedArea) return 3

    const areas = getStaffAreas(staff)

    // First priority: Same PIN code area

    if (
      areas.some(
        (area) =>
          area.id === selectedArea.id
      )
    ) {
      return 0
    }

    // Second priority: Same district

    const sameDistrict = areas.some(
      (area) =>
        area.zone === selectedArea.zone &&

        normalizeDistrict(area.district) ===
          normalizeDistrict(selectedArea.district)
    )

    if (sameDistrict) return 1

    // Third priority: Same delivery zone

    const sameZone = areas.some(
      (area) =>
        area.zone === selectedArea.zone
    )

    if (sameZone) return 2

    // Manual assignment outside the preferred zone

    return 3
  }

  // All active and available delivery staff

  const eligibleStaff = selectedArea?.active
    ? registeredStaff
        .filter(
          (staff) =>
            staff.status === 'active' &&

            staff.availability === 'available' &&

            !staff.removedAt
        )
        .sort(
          (a, b) =>
            staffPriority(a) - staffPriority(b) ||

            staffWorkload(a.id) -
              staffWorkload(b.id)
        )
    : []

  const recommendedStaff = eligibleStaff.filter(
    (staff) => staffPriority(staff) < 3
  )

  const displayedStaff = showAllStaff
    ? eligibleStaff
    : recommendedStaff

  const selectedDeliveryStaff =
    eligibleStaff.find(
      (staff) =>
        staff.id === deliveryDraft.staffId
    )

  const isOutsideZone =
    selectedDeliveryStaff &&
    staffPriority(selectedDeliveryStaff) === 3

  // =========================================
  // SEARCH AND FILTER ORDERS
  // =========================================

  const filteredOrders = orders.filter((order) => {
    const term = search.trim().toLowerCase()

    const matchSearch = [
      order.id,
      order.orderNumber,
      order.customer.name,
      order.customer.phone,
      order.customer.email,
    ].some(
      (value) =>
        String(value || '')
          .toLowerCase()
          .includes(term)
    )

    const date = localDate(order.createdAt)

    return (
      matchSearch &&

      (
        statusFilter === 'all' ||
        order.status === statusFilter
      ) &&

      (
        paymentFilter === 'all' ||
        order.paymentStatus === paymentFilter
      ) &&

      (!dateFrom || date >= dateFrom) &&

      (!dateTo || date <= dateTo)
    )
  })

  // =========================================
  // ORDER STATISTICS
  // =========================================

  const statistics = [
    {
      title: 'Total Orders',

      count: orders.length,

      Icon: ShoppingBag,
    },
    {
      title: 'Pending',

      count: orders.filter(
        (order) => order.status === 'pending'
      ).length,

      Icon: Clock,
    },
    {
      title: 'Processing',

      count: orders.filter(
        (order) =>
          [
            'confirmed',
            'processing',
            'packed',
          ].includes(order.status)
      ).length,

      Icon: Package,
    },
    {
      title: 'Out for Delivery',

      count: orders.filter(
        (order) =>
          order.status === 'out_for_delivery'
      ).length,

      Icon: Truck,
    },
    {
      title: 'Delivered',

      count: orders.filter(
        (order) => order.status === 'delivered'
      ).length,

      Icon: CircleCheck,
    },
    {
      title: 'Cancelled',

      count: orders.filter(
        (order) => order.status === 'cancelled'
      ).length,

      Icon: CircleX,
    },
  ]

  // =========================================
  // OPEN ORDER
  // =========================================

  function openOrder(order) {
    setSelectedId(order.id)

    setDeliveryDraft({
      ...emptyDelivery,
      ...order.delivery,
    })

    setShowAllStaff(
      Boolean(order.delivery?.staffId)
    )

    setShowInvoice(false)

    setCancelOpen(false)

    setCancelReason('')

    setMessage('')
  }

  // Close order

  function closeOrder() {
    setSelectedId(null)

    setShowInvoice(false)

    setCancelOpen(false)

    setMessage('')
  }

  // Show recommended staff

  function showRecommendedStaff() {
    setShowAllStaff(false)

    setDeliveryDraft((previous) =>
      recommendedStaff.some(
        (staff) =>
          staff.id === previous.staffId
      )
        ? previous
        : {
            ...previous,
            staffId: '',
          }
    )
  }

  // =========================================
  // ASSIGN DELIVERY STAFF
  // =========================================

  function saveDelivery(event) {
    event.preventDefault()

    if (
      !selected ||

      ![
        'confirmed',
        'processing',
        'packed',
      ].includes(selected.status)
    ) {
      return
    }

    // Check payment

    if (!hasPaidUPI(selected)) {
      setMessage(
        'Successful UPI payment is required before assigning delivery staff.'
      )

      return
    }

    // Check delivery location

    if (!isMeghalayaOrder(selected)) {
      setMessage(
        'Delivery is available only within Meghalaya.'
      )

      return
    }

    // Check registered delivery area

    if (!selectedArea?.active) {
      setMessage(
        'The delivery area must be registered and active.'
      )

      return
    }

    // Find eligible staff

    const staff = eligibleStaff.find(
      (item) =>
        item.id === deliveryDraft.staffId
    )

    if (!staff) {
      setMessage(
        'Please select an eligible delivery staff member.'
      )

      return
    }

    if (
      !showAllStaff &&

      !recommendedStaff.some(
        (item) => item.id === staff.id
      )
    ) {
      setMessage(
        'Select All Available Staff for manual assignment.'
      )

      return
    }

    // Manual assignment warning

    const outsideZone =
      staffPriority(staff) === 3

    if (outsideZone) {
      const confirmed = window.confirm(
        `Assign ${staff.name} outside their preferred delivery zone? Please confirm that this staff member can deliver to the customer's location.`
      )

      if (!confirmed) return
    }

    const isReassignment = Boolean(
      selected.delivery?.staffId &&

      selected.delivery.staffId !== staff.id
    )

    // Delivery information

    const delivery = {
      staffId: staff.id,

      staff: staff.name,

      location:
        customerAddress(selected.customer),

      landmark:
        selected.customer.landmark || '',

      instructions:
        selected.customer.deliveryInstructions ||
        '',
    }

    // Create assignment history

    let historyNote = isReassignment
      ? `Delivery reassigned from ${
          selected.delivery.staff ||
          'previous staff'
        } to ${staff.name}`

      : `Delivery staff assigned: ${staff.name}`

    if (outsideZone) {
      historyNote +=
        ' (Manual assignment outside preferred zone)'
    }

    // Save assignment

    setOrders((previous) =>
      previous.map((order) =>
        order.id === selected.id
          ? {
              ...order,

              customer: {
                ...order.customer,

                deliveryAreaId: selectedArea.id,
              },

              delivery,

              history: [
                ...order.history,
                {
                  status: order.status,

                  at: new Date().toISOString(),

                  note: historyNote,
                },
              ],
            }
          : order
      )
    )

    setDeliveryDraft(delivery)

    setMessage(
      isReassignment
        ? 'Delivery staff reassigned successfully.'
        : 'Delivery assignment saved successfully.'
    )
  }

  // =========================================
  // UPDATE ORDER STATUS
  // =========================================

  function advanceOrder() {
    if (!selected) return

    // Admin confirms and processes orders.
    // Delivery staff manages later statuses.

    if (
      !['pending', 'confirmed'].includes(
        selected.status
      )
    ) {
      setMessage(
        'Further status updates must be handled by the delivery staff.'
      )

      return
    }

    const nextStatus =
      FLOW[FLOW.indexOf(selected.status) + 1]

    if (
      !nextStatus ||
      !FLOW.includes(selected.status)
    ) {
      return
    }

    if (!isMeghalayaOrder(selected)) {
      setMessage(
        'Delivery is available only within Meghalaya.'
      )

      return
    }

    if (selected.paymentMethod !== 'UPI') {
      setMessage(
        'Only UPI payments are supported.'
      )

      return
    }

    if (!hasPaidUPI(selected)) {
      setMessage(
        'The UPI payment must be successful before confirming or processing this order.'
      )

      return
    }

    // Save updated order status

    setOrders((previous) =>
      previous.map((order) =>
        order.id === selected.id
          ? {
              ...order,

              status: nextStatus,

              history: [
                ...order.history,
                {
                  status: nextStatus,

                  at: new Date().toISOString(),

                  note: 'Status updated by admin',
                },
              ],
            }
          : order
      )
    )

    setMessage(
      'Order updated to ' +
      STATUS[nextStatus] +
      '.'
    )
  }

  // =========================================
  // CANCEL ORDER
  // =========================================

  function cancelOrder(event) {
    event.preventDefault()

    if (
      !selected ||

      ![
        'pending',
        'confirmed',
        'processing',
        'packed',
      ].includes(selected.status)
    ) {
      return
    }

    const reason = cancelReason.trim()

    if (!reason) {
      setMessage(
        'Enter a cancellation reason.'
      )

      return
    }

    setOrders((previous) =>
      previous.map((order) =>
        order.id === selected.id
          ? {
              ...order,

              status: 'cancelled',

              cancellationReason: reason,

              history: [
                ...order.history,
                {
                  status: 'cancelled',

                  at: new Date().toISOString(),

                  note: reason,
                },
              ],
            }
          : order
      )
    )

    setCancelOpen(false)

    setCancelReason('')

    setMessage(
      selected.paymentStatus === 'paid'
        ? 'Order cancelled. Payment remains paid; refund must be handled separately.'
        : 'Order cancelled.'
    )
  }

  // =========================================
  // CLEAR FILTERS
  // =========================================

  function clearFilters() {
    setSearch('')

    setStatusFilter('all')

    setPaymentFilter('all')

    setDateFrom('')

    setDateTo('')
  }

  // Assignment permission

  const canAssign =
    selected &&

    paymentReady &&

    [
      'confirmed',
      'processing',
      'packed',
    ].includes(selected.status)

  // Cancellation permission

  const canCancel =
    selected &&

    [
      'pending',
      'confirmed',
      'processing',
      'packed',
    ].includes(selected.status)

  // Next order status

  const nextStatus =
    selected &&

    ['pending', 'confirmed'].includes(
      selected.status
    )
      ? FLOW[FLOW.indexOf(selected.status) + 1]
      : undefined

  // =========================================
  // PAGE INTERFACE
  // =========================================

  return (
    <div className="space-y-6">

      {/* Page Heading */}

      <div className="flex flex-wrap items-start justify-between gap-4">

        <div>

          <h1 className="text-3xl font-bold text-primary-green">
            Orders
          </h1>

          <p className="mt-2 text-secondary-green">
            Manage customer orders, payments and deliveries.
          </p>

        </div>

      </div>

      {/* Development Notice */}

      <p className="rounded-lg border border-light-green bg-cream p-3 text-sm text-secondary-green">

        Frontend testing only. Customer test orders are
        imported from this browser. No real payment or
        refund is performed.

      </p>

      {/* Statistics Cards */}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">

        {statistics.map(({ title, count, Icon }) => (

          <div
            key={title}
            className="flex items-center justify-between gap-3 rounded-xl border border-light-green bg-cream p-5"
          >

            <div>

              <p className="text-sm text-secondary-green">
                {title}
              </p>

              <p className="mt-2 text-3xl font-bold text-primary-green">
                {count}
              </p>

            </div>

            <div className="rounded-xl bg-light-green p-3 text-primary-green">

              <Icon size={25} />

            </div>

          </div>

        ))}

      </div>

      {/* Orders Table Panel */}

      <section
        aria-label="Order list"
        className="space-y-5 rounded-xl border border-light-green bg-cream p-5"
      >

        {/* Search and Filters */}

        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">

          {/* Search */}

          <div className="relative sm:col-span-2 xl:col-span-1">

            <label
              htmlFor="order-search"
              className="mb-1.5 block text-sm font-semibold"
            >
              Search
            </label>

            <Search
              size={18}
              className="absolute left-3 bottom-3 text-secondary-green"
            />

            <input
              id="order-search"
              value={search}
              onChange={(event) =>
                setSearch(event.target.value)
              }
              placeholder="Order ID or customer..."
              className={inputStyle + ' pl-10'}
            />

          </div>

          {/* Order Status Filter */}

          <Field
            label="Order Status"
            id="order-filter-status"
          >

            <select
              id="order-filter-status"
              value={statusFilter}
              onChange={(event) =>
                setStatusFilter(event.target.value)
              }
              className={inputStyle}
            >

              <option value="all">
                All Status
              </option>

              {Object.entries(STATUS).map(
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

          {/* Payment Filter */}

          <Field
            label="Payment Status"
            id="order-filter-payment"
          >

            <select
              id="order-filter-payment"
              value={paymentFilter}
              onChange={(event) =>
                setPaymentFilter(event.target.value)
              }
              className={inputStyle}
            >

              <option value="all">
                All Payments
              </option>

              {Object.entries(PAYMENT).map(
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

          {/* From Date */}

          <Field
            label="From Date"
            id="order-from"
          >

            <input
              id="order-from"
              type="date"
              value={dateFrom}
              max={dateTo || undefined}
              onChange={(event) =>
                setDateFrom(event.target.value)
              }
              className={inputStyle}
            />

          </Field>

          {/* To Date */}

          <Field
            label="To Date"
            id="order-to"
          >

            <input
              id="order-to"
              type="date"
              value={dateTo}
              min={dateFrom || undefined}
              onChange={(event) =>
                setDateTo(event.target.value)
              }
              className={inputStyle}
            />

          </Field>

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
            className="text-sm text-red-800"
          >
            Choose a valid date range.
          </p>

        )}

        {/* Orders Table */}

        <div className="overflow-x-auto">

          <table className="w-full text-left text-sm">

            <thead className="bg-light-green text-primary-green">

              <tr>

                {[
                  'Order ID',
                  'Customer',
                  'Order Date',
                  'Total Amount',
                  'Method',
                  'Payment',
                  'Order Status',
                  'Actions',
                ].map((title) => (

                  <th
                    key={title}
                    className="whitespace-nowrap p-4"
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

                    <ShoppingBag
                      className="mx-auto mb-3"
                      size={40}
                    />

                    <p className="font-semibold">
                      No orders found
                    </p>

                    <p className="mt-1 text-sm">
                      Try changing your filters.
                    </p>

                  </td>

                </tr>

              ) : (

                filteredOrders.map((order) => (

                  <tr
                    key={order.id}
                    className="border-b border-light-green hover:bg-beige"
                  >

                    <td className="p-4 font-bold whitespace-nowrap">

                      {order.orderNumber || order.id}

                      {(order.demo ||
                        order.id === 'SK-1005') && (

                        <p className="text-xs font-normal text-secondary-green">
                          Test order
                        </p>

                      )}

                    </td>

                    <td className="p-4 whitespace-nowrap">

                      <p className="font-medium">
                        {order.customer.name}
                      </p>

                      <p className="text-xs text-secondary-green">
                        {order.customer.city}
                      </p>

                    </td>

                    <td className="p-4 whitespace-nowrap">
                      {dateLabel(order.createdAt)}
                    </td>

                    <td className="p-4 font-semibold whitespace-nowrap">
                      {money(totalAmount(order))}
                    </td>

                    <td className="p-4">
                      {order.paymentMethod}
                    </td>

                    <td className="p-4">

                      <StatusBadge
                        value={order.paymentStatus}
                        payment
                      />

                    </td>

                    <td className="p-4">

                      <StatusBadge
                        value={order.status}
                      />

                    </td>

                    <td className="p-4">

                      <button
                        type="button"
                        onClick={() => openOrder(order)}
                        title="View Order Details"
                        aria-label={'View ' + order.id}
                        className="rounded-lg bg-light-green p-2 hover:bg-beige"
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

        <p className="text-sm text-secondary-green">

          Showing {filteredOrders.length} of{' '}
          {orders.length} orders

        </p>

      </section>

      {/* =====================================
          ORDER DETAILS MODAL
      ===================================== */}

      {selected && (

        showInvoice ? (

          <Invoice
            key="invoice"
            order={selected}
            onClose={() => setShowInvoice(false)}
          />

        ) : (

          <Modal
            key="details"
            title={
              'Order #' +
              (selected.orderNumber || selected.id)
            }
            onClose={closeOrder}
          >

            <div className="flex flex-wrap items-center justify-between gap-3">

              <p className="text-sm text-secondary-green">
                Placed on {dateLabel(selected.createdAt)}
              </p>

              <StatusBadge value={selected.status} />

            </div>

            {/* Customer and Delivery Address */}

            <div className="grid gap-4 sm:grid-cols-2">

              {/* Customer Details */}

              <section className="space-y-1 rounded-xl border border-light-green p-4">

                <h3 className="mb-2 flex items-center gap-2 font-semibold">

                  <UserRound size={18} />

                  Customer Details

                </h3>

                <p className="font-medium">
                  {selected.customer.name}
                </p>

                <p className="break-all text-sm">
                  {selected.customer.email}
                </p>

                {selected.customer.phone ? (

                  <a
                    href={`tel:${selected.customer.phone.replace(/[^\d+]/g, '')}`}
                    className="inline-flex items-center gap-2 text-primary-green hover:underline font-medium"
                  >

                    <Phone size={18} />

                    {selected.customer.phone}

                  </a>

                ) : (

                  <p className="text-sm text-secondary-green">
                    Phone number not provided
                  </p>

                )}

              </section>

              {/* Delivery Address */}

              <section className="space-y-1 rounded-xl border border-light-green p-4">

                <h3 className="mb-2 flex items-center gap-2 font-semibold">

                  <MapPin size={18} />

                  Delivery Address

                </h3>

                <p className="text-sm">
                  {customerAddress(selected.customer)}
                </p>

                {!isMeghalayaOrder(selected) && (

                  <p className="mt-2 text-sm text-red-700">
                    Outside delivery coverage.
                  </p>

                )}

              </section>

            </div>

            {/* Ordered Products */}

            <section className="space-y-3">

              <h3 className="font-bold">
                Ordered Products
              </h3>

              <OrderItems order={selected} />

              <OrderTotals order={selected} />

            </section>

            {/* Payment Information */}

            <section className="rounded-xl border border-light-green p-4">

              <h3 className="mb-3 flex items-center gap-2 font-bold">

                <CreditCard size={18} />

                Payment Information

              </h3>

              <div className="flex flex-wrap items-center justify-between gap-2">

                <div className="space-y-1 text-sm">

                  <p>
                    Method: {selected.paymentMethod}
                  </p>

                  <p>
                    Reference:{' '}

                    {selected.transactionReference ||
                      'Not available'}
                  </p>

                </div>

                <StatusBadge
                  value={selected.paymentStatus}
                  payment
                />

              </div>

              {/* Test Payment */}

              {selected.paymentStatus === 'simulated_success' && (

                <p className="mt-3 rounded-lg bg-light-green p-3 text-sm">

                  Simulated payment for testing only.
                  No money was collected.

                </p>

              )}

              {/* Unsupported Payment */}

              {selected.paymentMethod !== 'UPI' && (

                <p className="mt-3 rounded-lg bg-red-100 p-3 text-sm text-red-800">

                  This order uses an unsupported payment
                  method. Only UPI payments are supported.

                </p>

              )}

              {/* Pending Payment */}

              {selected.paymentStatus === 'pending' && (

                <p className="mt-3 rounded-lg bg-amber-100 p-3 text-sm text-amber-900">

                  Awaiting successful UPI payment.
                  The order cannot be confirmed or
                  processed yet.

                </p>

              )}

              {/* Failed Payment */}

              {selected.paymentStatus === 'failed' && (

                <p className="mt-3 rounded-lg bg-red-100 p-3 text-sm text-red-800">

                  Payment failed. A successful payment
                  is required before processing the order.

                </p>

              )}

              {/* Refund Information */}

              {selected.paymentStatus === 'refunded' && (

                <div className="mt-3 space-y-1 rounded-lg bg-beige p-3 text-sm">

                  <p className="font-semibold">
                    Refund Recorded
                  </p>

                  <p>
                    Refund Reference:{' '}

                    {selected.refundReference ||
                      'Not available'}
                  </p>

                  {selected.refundAmount != null && (

                    <p>
                      Refund Amount:{' '}
                      {money(selected.refundAmount)}
                    </p>

                  )}

                  {selected.refundedAt && (

                    <p>
                      Refund Date:{' '}
                      {dateLabel(selected.refundedAt)}
                    </p>

                  )}

                </div>

              )}

              {/* Cancelled Paid Order */}

              {selected.status === 'cancelled' &&
                selected.paymentStatus === 'paid' && (

                  <p className="mt-3 rounded-lg bg-amber-100 p-3 text-sm text-amber-900">

                    Refund required or to be reviewed
                    through the Payments module.
                    No real refund has been issued.

                  </p>

                )}

            </section>

            {/* =================================
                DELIVERY ASSIGNMENT
            ================================= */}

            <section className="space-y-4 rounded-xl border border-light-green p-4">

              <h3 className="flex items-center gap-2 font-bold">

                <Truck size={18} />

                Delivery Assignment

              </h3>

              <p className="text-sm">

                Current Assignment:{' '}

                <strong>
                  {deliveryDescription(selected.delivery)}
                </strong>

              </p>

              {/* Saved Delivery Assignment */}

              {selected.delivery?.staff && (

                <div className="space-y-2 rounded-lg bg-light-green p-4">

                  <p className="font-semibold">
                    Assigned Delivery Location
                  </p>

                  <div className="flex items-start gap-2">

                    <MapPin size={18} />

                    <p className="text-sm">

                      {selected.delivery.location ||
                        'Location not assigned'}

                    </p>

                  </div>

                  {selected.delivery.landmark && (

                    <div>

                      <p className="text-sm font-semibold">
                        Landmark
                      </p>

                      <p className="text-sm">
                        {selected.delivery.landmark}
                      </p>

                    </div>

                  )}

                  {selected.delivery.instructions && (

                    <div>

                      <p className="text-sm font-semibold">
                        Delivery Instructions
                      </p>

                      <p className="text-sm">
                        {selected.delivery.instructions}
                      </p>

                    </div>

                  )}

                </div>

              )}

              {/* Delivery Assignment Form */}

              {canAssign && isMeghalayaOrder(selected) ? (

                <form
                  onSubmit={saveDelivery}
                  className="space-y-4"
                >

                  {/* Registered Delivery Area */}

                  {selectedArea && (

                    <div className="rounded-lg bg-light-green p-3">

                      <p className="font-semibold text-primary-green">

                        {selectedArea.hub ||
                          selectedArea.townVillage}

                      </p>

                      <p className="mt-1 text-sm text-secondary-green">

                        {selectedArea.district}

                        {' · PIN Code: '}

                        {selectedArea.pincode}

                      </p>

                    </div>

                  )}

                  {/* Recommended and Available Staff */}

                  <div className="flex flex-wrap gap-2">

                    <button
                      type="button"
                      aria-pressed={!showAllStaff}
                      onClick={showRecommendedStaff}
                      className={`rounded-lg border px-4 py-2 text-sm font-medium ${
                        !showAllStaff
                          ? 'border-primary-green bg-primary-green text-white'
                          : 'border-light-green hover:bg-beige'
                      }`}
                    >

                      Recommended Staff ({recommendedStaff.length})

                    </button>

                    <button
                      type="button"
                      aria-pressed={showAllStaff}
                      onClick={() => setShowAllStaff(true)}
                      className={`rounded-lg border px-4 py-2 text-sm font-medium ${
                        showAllStaff
                          ? 'border-primary-green bg-primary-green text-white'
                          : 'border-light-green hover:bg-beige'
                      }`}
                    >

                      All Available Staff ({eligibleStaff.length})

                    </button>

                  </div>

                  {/* Select Delivery Staff */}

                  <Field
                    label="Delivery Staff *"
                    id="delivery-staff"
                  >

                    <select
                      id="delivery-staff"
                      required
                      value={
                        displayedStaff.some(
                          (staff) =>
                            staff.id === deliveryDraft.staffId
                        )
                          ? deliveryDraft.staffId
                          : ''
                      }
                      onChange={(event) =>
                        setDeliveryDraft((previous) => ({
                          ...previous,

                          staffId: event.target.value,
                        }))
                      }
                      className={inputStyle}
                    >

                      <option value="">
                        Select Delivery Staff
                      </option>

                      {displayedStaff.map((staff) => {

                        const districts = [
                          ...new Set(
                            getStaffAreas(staff).map(
                              (area) => area.district
                            )
                          ),
                        ].join(', ')

                        return (

                          <option
                            key={staff.id}
                            value={staff.id}
                          >

                            {staff.name}

                            {' — '}

                            {districts ||
                              'No preferred district'}

                            {' — '}

                            {staffWorkload(staff.id)} active orders

                            {isStaffDelivering(staff.id)
                              ? ' (On Delivery)'
                              : ''}

                          </option>

                        )
                      })}

                    </select>

                  </Field>

                  {/* Staff Availability Feedback */}

                  {!selectedArea ? (

                    <p className="text-sm text-red-600">

                      The customer's delivery area is
                      not registered.

                    </p>

                  ) : !selectedArea.active ? (

                    <p className="text-sm text-red-600">

                      This delivery area is currently inactive.

                    </p>

                  ) : displayedStaff.length === 0 ? (

                    <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">

                      {showAllStaff
                        ? 'No delivery staff are currently available.'
                        : 'No recommended staff found. Select All Available Staff to assign manually.'}

                    </p>

                  ) : (

                    <p className="text-sm text-secondary-green">

                      {displayedStaff.length} eligible
                      delivery staff found.

                    </p>

                  )}

                  {/* Manual Assignment Warning */}

                  {isOutsideZone && (

                    <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">

                      <p className="font-semibold">
                        Manual Assignment
                      </p>

                      <p className="mt-1">

                        This staff member is outside the
                        recommended delivery zone.
                        Please confirm that they can deliver
                        to the customer's location.

                      </p>

                    </div>

                  )}

                  {/* Customer Delivery Location */}

                  <Field
                    label="Delivery Location"
                    id="delivery-location"
                  >

                    <textarea
                      id="delivery-location"
                      value={customerAddress(selected.customer)}
                      readOnly
                      rows={3}
                      className={`${inputStyle} bg-beige`}
                    />

                    <p className="mt-1 text-xs text-secondary-green">

                      Location automatically taken from
                      the customer's delivery address.

                    </p>

                  </Field>

                  {/* Landmark */}

                  <Field
                    label="Landmark"
                    id="delivery-landmark"
                  >

                    <textarea
                      id="delivery-landmark"
                      value={
                        selected.customer.landmark ||
                        'Not provided by customer'
                      }
                      readOnly
                      rows={2}
                      className={`${inputStyle} bg-beige`}
                    />

                  </Field>

                  {/* Delivery Instructions */}

                  <Field
                    label="Customer Delivery Instructions"
                    id="delivery-instructions"
                  >

                    <textarea
                      id="delivery-instructions"
                      value={
                        selected.customer.deliveryInstructions ||
                        'No instructions provided'
                      }
                      readOnly
                      rows={3}
                      className={`${inputStyle} bg-beige`}
                    />

                    <p className="mt-1 text-xs text-secondary-green">

                      Landmark and instructions are
                      provided by the customer.

                    </p>

                  </Field>

                  {/* Save Delivery Assignment */}

                  <button
                    type="submit"
                    disabled={
                      !selectedDeliveryStaff ||

                      !displayedStaff.some(
                        (staff) =>
                          staff.id === deliveryDraft.staffId
                      )
                    }
                    className={primaryButton}
                  >

                    {selected.delivery?.staffId &&
                     selected.delivery.staffId !== deliveryDraft.staffId

                      ? 'Save Reassignment'

                      : 'Save Assignment'}

                  </button>

                </form>

              ) : (

                <p className="text-sm text-secondary-green">

                  {!isMeghalayaOrder(selected)

                    ? 'Delivery is available only within Meghalaya.'

                    : [
                        'out_for_delivery',
                        'delivered',
                        'cancelled',
                      ].includes(selected.status)

                      ? 'Assignment is locked after dispatch, delivery or cancellation.'

                      : !paymentReady

                        ? 'Successful UPI payment is required before assigning delivery staff.'

                        : selected.status === 'pending'

                          ? 'Confirm the order to assign delivery staff.'

                          : 'Delivery assignment is unavailable.'}

                </p>

              )}

            </section>

            {/* =================================
                ORDER HISTORY
            ================================= */}

            <section className="space-y-3">

              <h3 className="font-bold">
                Order History
              </h3>

              <ol className="space-y-3 border-l-2 border-light-green pl-4">

                {selected.history.map((entry, index) => (

                  <li
                    key={entry.at + index}
                    className="text-sm"
                  >

                    <div className="flex flex-wrap items-center gap-2">

                      <StatusBadge value={entry.status} />

                      <span className="text-xs text-secondary-green">

                        {dateLabel(entry.at)}

                      </span>

                    </div>

                    <p className="mt-1 break-words">
                      {entry.note}
                    </p>

                  </li>

                ))}

              </ol>

              {selected.cancellationReason && (

                <p className="rounded-lg bg-beige p-3 text-sm">

                  Cancellation Reason:{' '}

                  {selected.cancellationReason}

                </p>

              )}

            </section>

            {/* Feedback Message */}

            {message && (

              <p
                role="status"
                className="rounded-lg bg-light-green p-3 text-sm"
              >
                {message}
              </p>

            )}

            {/* =================================
                CANCELLATION FORM
            ================================= */}

            {cancelOpen && canCancel && (

              <form
                onSubmit={cancelOrder}
                className="space-y-3 rounded-xl border border-red-200 p-4"
              >

                <h3 className="font-bold text-red-800">
                  Cancel Order
                </h3>

                <Field
                  label="Cancellation Reason *"
                  id="cancel-reason"
                >

                  <textarea
                    id="cancel-reason"
                    required
                    rows={3}
                    maxLength={300}
                    value={cancelReason}
                    onChange={(event) =>
                      setCancelReason(event.target.value)
                    }
                    className={inputStyle}
                    placeholder="Enter the reason..."
                  />

                </Field>

                <p className="text-sm text-secondary-green">

                  The order record will be kept.
                  Payments will not be changed automatically.

                </p>

                <div className="flex flex-wrap gap-2">

                  <button
                    type="button"
                    onClick={() => setCancelOpen(false)}
                    className={secondaryButton}
                  >

                    Keep Order

                  </button>

                  <button
                    type="submit"
                    className="rounded-lg bg-red-700 px-4 py-2.5 text-white hover:bg-red-800"
                  >

                    Confirm Cancellation

                  </button>

                </div>

              </form>

            )}

            {/* Delivery Responsibility */}

            {[
              'processing',
              'packed',
              'out_for_delivery',
            ].includes(selected.status) && (

              <div className="rounded-lg border border-light-green bg-light-green p-4">

                <h3 className="font-semibold text-primary-green">
                  Delivery Responsibility
                </h3>

                <p className="mt-1 text-sm text-primary-green">

                  {!paymentReady

                    ? 'Review the payment status before proceeding with delivery.'

                    : hasDelivery(selected)

                      ? 'Further order status updates will be handled by the assigned delivery staff.'

                      : 'Please assign a delivery staff member to handle the remaining order updates.'}

                </p>

              </div>

            )}

            {/* =================================
                MODAL FOOTER
            ================================= */}

            <div className="flex flex-wrap justify-end gap-2 border-t border-light-green pt-4">

              {/* Invoice Button */}

              <button
                type="button"
                onClick={() => setShowInvoice(true)}
                className={secondaryButton}
              >

                <Printer size={17} />

                Invoice

              </button>

              {/* Cancel Order Button */}

              {canCancel && !cancelOpen && (

                <button
                  type="button"
                  onClick={() => {
                    setCancelOpen(true)
                    setMessage('')
                  }}
                  className="rounded-lg border border-red-200 px-4 py-2.5 text-red-800 hover:bg-red-50"
                >

                  Cancel Order

                </button>

              )}

              {/* Confirm or Process Order */}

              {nextStatus && !cancelOpen && (

                <button
                  type="button"
                  onClick={advanceOrder}
                  disabled={
                    !paymentReady ||
                    !isMeghalayaOrder(selected)
                  }
                  className={primaryButton}
                >

                  {nextStatus === 'confirmed'

                    ? 'Confirm Order'

                    : 'Mark as ' + STATUS[nextStatus]}

                </button>

              )}

              {/* Close Button */}

              <button
                type="button"
                onClick={closeOrder}
                className={secondaryButton}
              >

                Close

              </button>

            </div>

          </Modal>

        )

      )}

    </div>
  )
}

export default Orders