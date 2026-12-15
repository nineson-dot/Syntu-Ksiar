
import { useState, useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { customerService } from '../../services/customerService.js'

import {
  Users,
  UserCheck,
  UserX,
  UserPlus,
  Search,
  Eye,
  X,
  Mail,
  Phone,
  MapPin,
  ShoppingBag,
} from 'lucide-react'

const inputStyle =
  'w-full rounded-lg border border-light-green bg-cream px-4 py-3 outline-none focus:border-primary-green'

const money = (amount) =>
  Number(amount).toLocaleString('en-IN', {
    style: 'currency',
    currency: 'INR',
  })

const formatDate = (date) =>
  new Date(date).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })

function totalSpent(customer) {
  return customer.orders
    .filter(
      (order) =>
        order.paymentStatus === 'Paid' &&
        order.status !== 'Cancelled'
    )
    .reduce((total, order) => total + order.amount, 0)
}

function StatusBadge({ status }) {
  return (
    <span
      className={`inline-flex rounded-full px-3 py-1 text-xs font-medium ${status === 'active'
          ? 'bg-green-100 text-green-800'
          : 'bg-red-100 text-red-800'
        }`}
    >
      {status === 'active' ? 'Active' : 'Blocked'}
    </span>
  )
}

function CustomerDetails({ customer, onClose, onToggleStatus }) {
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
      aria-labelledby="customer-details-title"
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      className="fixed inset-0 m-auto max-h-[90vh] w-[calc(100%-2rem)] max-w-3xl overflow-y-auto rounded-2xl border border-light-green bg-cream p-0 text-primary-green shadow-xl backdrop:bg-black/40"
    >
      {/* Modal Header */}
      <div className="sticky top-0 z-10 flex items-center justify-between border-b border-light-green bg-cream p-6">
        <h2
          id="customer-details-title"
          className="text-2xl font-bold"
        >
          Customer Details
        </h2>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close customer details"
          className="rounded-lg p-2 hover:bg-light-green"
        >
          <X size={24} />
        </button>
      </div>

      <div className="space-y-6 p-6">

        {/* Customer Profile */}
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-light-green text-2xl font-bold">
            {customer.name.charAt(0).toUpperCase()}
          </div>

          <div className="flex-1">
            <h3 className="text-xl font-bold">
              {customer.name}
            </h3>

            <p className="text-sm text-secondary-green">
              {customer.id}
            </p>
          </div>

          <StatusBadge status={customer.status} />
        </div>

        {/* Customer Information */}
        <div className="rounded-xl border border-light-green p-5">
          <h3 className="mb-4 text-lg font-bold">
            Personal Information
          </h3>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <div>
              <p className="text-sm text-secondary-green">
                Full Name
              </p>
              <p className="font-medium">
                {customer.name}
              </p>
            </div>

            <div>
              <p className="text-sm text-secondary-green">
                Email Address
              </p>
              <p className="break-all font-medium">
                {customer.email}
              </p>
            </div>

            <div>
              <p className="text-sm text-secondary-green">
                Phone Number
              </p>
              <p className="font-medium">
                {customer.phone}
              </p>
            </div>

            <div>
              <p className="text-sm text-secondary-green">
                Joined Date
              </p>
              <p className="font-medium">
                {formatDate(customer.joinedAt)}
              </p>
            </div>
          </div>
        </div>

        {/* Purchase Summary */}
        <div className="grid grid-cols-2 gap-4">
          <div className="rounded-xl bg-light-green p-4">
            <p className="text-sm text-secondary-green">
              Total Orders
            </p>
            <h3 className="mt-2 text-2xl font-bold">
              {customer.orders.length}
            </h3>
          </div>

          <div className="rounded-xl bg-light-green p-4">
            <p className="text-sm text-secondary-green">
              Total Spent
            </p>
            <h3 className="mt-2 text-2xl font-bold">
              {money(totalSpent(customer))}
            </h3>
          </div>
        </div>

        {/* Delivery Addresses */}
        <div>
          <h3 className="mb-4 flex items-center gap-2 text-lg font-bold">
            <MapPin size={20} />
            Delivery Addresses
          </h3>

          {customer.addresses.length === 0 ? (
            <p className="text-secondary-green">
              No saved delivery addresses.
            </p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {customer.addresses.map((address) => (
                <div
                  key={address.id}
                  className="rounded-xl border border-light-green p-4"
                >
                  <h4 className="mb-2 font-semibold">
                    {address.type}
                  </h4>

                  <p>{address.address}</p>

                  <p>
                    {address.city}, {address.state}
                  </p>

                  <p>
                    {address.pincode}, {address.country}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Order History */}
        <div>
          <h3 className="mb-4 flex items-center gap-2 text-lg font-bold">
            <ShoppingBag size={20} />
            Order History
          </h3>

          <div className="overflow-x-auto rounded-lg border border-light-green">
            <table className="w-full whitespace-nowrap text-left text-sm">

              <thead className="bg-light-green">
                <tr>
                  <th className="p-3">Order ID</th>
                  <th className="p-3">Date</th>
                  <th className="p-3">Amount</th>
                  <th className="p-3">Payment</th>
                  <th className="p-3">Status</th>
                </tr>
              </thead>

              <tbody>
                {customer.orders.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="p-6 text-center text-secondary-green"
                    >
                      No orders found.
                    </td>
                  </tr>
                ) : (
                  customer.orders.map((order) => (
                    <tr
                      key={order.id}
                      className="border-b border-light-green"
                    >
                      <td className="p-3 font-semibold">
                        {order.id}
                      </td>

                      <td className="p-3">
                        {formatDate(order.date)}
                      </td>

                      <td className="p-3">
                        {money(order.amount)}
                      </td>

                      <td className="p-3">
                        {order.paymentStatus}
                      </td>

                      <td className="p-3">
                        {order.status}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>

            </table>
          </div>
        </div>

        {/* Account Management */}
        <div className="flex flex-wrap justify-end gap-3 border-t border-light-green pt-5">

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-light-green px-5 py-3 hover:bg-beige"
          >
            Close
          </button>

          <button
            type="button"
            onClick={() => onToggleStatus(customer)}
            className={`rounded-lg px-5 py-3 font-medium text-white ${customer.status === 'active'
                ? 'bg-red-600 hover:bg-red-700'
                : 'bg-primary-green hover:bg-secondary-green'
              }`}
          >
            {customer.status === 'active'
              ? 'Block Customer'
              : 'Unblock Customer'}
          </button>

        </div>
      </div>
    </dialog>,
    document.body
  )
}

function Customers() {

  const [customers, setCustomers] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busyId, setBusyId] = useState(null)

  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [selectedId, setSelectedId] = useState(null)

  useEffect(() => {
    let active = true

    async function loadCustomers() {
      try {
        const data = await customerService.listAdminCustomers()
        if (active) {
          setCustomers(data)
          setError('')
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : 'Unable to load customers.'
          )
        }
      } finally {
        if (active) setLoading(false)
      }
    }

    loadCustomers()

    return () => {
      active = false
    }
  }, [])

  const selectedCustomer = customers.find(
    (customer) => customer.id === selectedId
  )

  const now = new Date()

  // Customer Statistics
  const statistics = [
    {
      title: 'Total Customers',
      count: customers.length,
      Icon: Users,
    },
    {
      title: 'Active Customers',
      count: customers.filter(
        (customer) => customer.status === 'active'
      ).length,
      Icon: UserCheck,
    },
    {
      title: 'Blocked Customers',
      count: customers.filter(
        (customer) => customer.status === 'blocked'
      ).length,
      Icon: UserX,
    },
    {
      title: 'New This Month',
      count: customers.filter((customer) => {
        const joined = new Date(customer.joinedAt)

        return (
          joined.getMonth() === now.getMonth() &&
          joined.getFullYear() === now.getFullYear()
        )
      }).length,
      Icon: UserPlus,
    },
  ]

  // Search and Filter Customers
  const filteredCustomers = customers.filter((customer) => {

    const query = search.trim().toLowerCase()

    const matchesSearch = [
      customer.id,
      customer.name,
      customer.email,
      customer.phone,
    ].some((value) =>
      value.toLowerCase().includes(query)
    )

    const matchesStatus =
      statusFilter === 'all' ||
      customer.status === statusFilter

    return matchesSearch && matchesStatus
  })

  // Clear Filters
  function clearFilters() {
    setSearch('')
    setStatusFilter('all')
  }

  // Block or Unblock Customer
  async function toggleCustomerStatus(customer) {

    if (busyId === customer.id) return

    const nextActive = customer.status !== 'active'
    const action = nextActive ? 'unblock' : 'block'

    const confirmed = window.confirm(
      `Are you sure you want to ${action} ${customer.name}?`
    )

    if (!confirmed) return

    setBusyId(customer.id)
    setError('')
    try {
      const updated = await customerService.setCustomerActiveStatus(
        customer.id,
        nextActive
      )
      setCustomers((previous) =>
        previous.map((item) =>
          item.id === customer.id ? updated : item
        )
      )
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to update customer status.'
      )
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div className="space-y-6 text-primary-green">

      {/* Page Header */}
      <div>
        <h1 className="text-3xl font-bold">
          Customers
        </h1>

        <p className="mt-2 text-secondary-green">
          Manage customer accounts and view purchase history.
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      {/* Statistics Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">

        {statistics.map(({ title, count, Icon }) => (
          <div
            key={title}
            className="flex items-center justify-between gap-3 rounded-xl border border-light-green bg-cream p-5"
          >
            <div>
              <p className="text-sm text-secondary-green">
                {title}
              </p>

              <h2 className="mt-2 text-3xl font-bold">
                {count}
              </h2>
            </div>

            <div className="rounded-xl bg-light-green p-3">
              <Icon size={26} />
            </div>
          </div>
        ))}

      </div>

      {/* Customer Table Panel */}
      <div className="rounded-xl border border-light-green bg-cream p-5">

        {/* Search and Filters */}
        <div className="mb-6 flex flex-wrap items-end gap-4">

          <div className="min-w-[200px] flex-1">

            <label
              htmlFor="customer-search"
              className="mb-2 block text-sm font-semibold"
            >
              Search
            </label>

            <div className="relative">

              <Search
                size={20}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-secondary-green"
              />

              <input
                id="customer-search"
                type="text"
                value={search}
                onChange={(event) =>
                  setSearch(event.target.value)
                }
                placeholder="Search name, email or phone..."
                className={`${inputStyle} pl-10`}
              />

            </div>
          </div>

          <div className="min-w-[180px]">

            <label
              htmlFor="customer-status"
              className="mb-2 block text-sm font-semibold"
            >
              Account Status
            </label>

            <select
              id="customer-status"
              value={statusFilter}
              onChange={(event) =>
                setStatusFilter(event.target.value)
              }
              className={inputStyle}
            >
              <option value="all">All Status</option>
              <option value="active">Active</option>
              <option value="blocked">Blocked</option>
            </select>

          </div>

          <button
            type="button"
            onClick={clearFilters}
            className="rounded-lg border border-light-green px-4 py-3 hover:bg-beige"
          >
            Clear Filters
          </button>

        </div>

        {/* Customers Table */}
        <div className="overflow-x-auto">

          <table className="w-full whitespace-nowrap text-left text-sm">

            <thead className="bg-light-green">
              <tr>
                <th className="p-4">Customer ID</th>
                <th className="p-4">Customer</th>
                <th className="p-4">Contact</th>
                <th className="p-4">Total Orders</th>
                <th className="p-4">Total Spent</th>
                <th className="p-4">Joined Date</th>
                <th className="p-4">Status</th>
                <th className="p-4">Actions</th>
              </tr>
            </thead>

            <tbody>

              {loading ? (

                <tr>
                  <td colSpan={8} className="py-20 text-center text-secondary-green">
                    Loading customers...
                  </td>
                </tr>

              ) : filteredCustomers.length === 0 ? (

                <tr>
                  <td colSpan={8} className="py-20 text-center">

                    <Users
                      size={42}
                      className="mx-auto text-secondary-green"
                    />

                    <h3 className="mt-4 text-lg font-semibold text-secondary-green">
                      No customers found
                    </h3>

                    <p className="mt-2 text-sm text-secondary-green">
                      Registered customers will appear here.
                    </p>

                  </td>
                </tr>

              ) : (

                filteredCustomers.map((customer) => (

                  <tr
                    key={customer.id}
                    className="border-b border-light-green hover:bg-beige"
                  >

                    {/* Customer ID */}
                    <td className="p-4 font-semibold">
                      {customer.id}
                    </td>

                    {/* Customer Name */}
                    <td className="p-4">
                      <div className="flex items-center gap-3">

                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-light-green font-bold">
                          {customer.name.charAt(0).toUpperCase()}
                        </div>

                        <span className="font-medium">
                          {customer.name}
                        </span>

                      </div>
                    </td>

                    {/* Customer Contact */}
                    <td className="p-4">

                      <div className="flex items-center gap-2">
                        <Mail size={14} />
                        {customer.email}
                      </div>

                      <div className="mt-1 flex items-center gap-2 text-xs text-secondary-green">
                        <Phone size={14} />
                        {customer.phone}
                      </div>

                    </td>

                    {/* Total Orders */}
                    <td className="p-4">
                      {customer.orders.length}
                    </td>

                    {/* Total Spending */}
                    <td className="p-4 font-semibold">
                      {money(totalSpent(customer))}
                    </td>

                    {/* Joined Date */}
                    <td className="p-4">
                      {formatDate(customer.joinedAt)}
                    </td>

                    {/* Status */}
                    <td className="p-4">
                      <StatusBadge status={customer.status} />
                    </td>

                    {/* Actions */}
                    <td className="p-4">

                      <div className="flex items-center gap-2">

                        <button
                          type="button"
                          title="View Customer"
                          aria-label={`View ${customer.name}`}
                          onClick={() =>
                            setSelectedId(customer.id)
                          }
                          className="rounded-lg bg-light-green p-2 hover:bg-secondary-green hover:text-white"
                        >
                          <Eye size={18} />
                        </button>

                        <button
                          type="button"
                          title={
                            customer.status === 'active'
                              ? 'Block Customer'
                              : 'Unblock Customer'
                          }
                          aria-label={
                            customer.status === 'active'
                              ? `Block ${customer.name}`
                              : `Unblock ${customer.name}`
                          }
                          onClick={() =>
                            toggleCustomerStatus(customer)
                          }
                          className={`rounded-lg p-2 ${customer.status === 'active'
                              ? 'bg-red-100 text-red-700 hover:bg-red-200'
                              : 'bg-green-100 text-green-700 hover:bg-green-200'
                            }`}
                        >
                          {customer.status === 'active'
                            ? <UserX size={18} />
                            : <UserCheck size={18} />}
                        </button>

                      </div>

                    </td>

                  </tr>

                ))

              )}

            </tbody>

          </table>

        </div>

        {/* Table Footer */}
        <div className="mt-5 text-sm text-secondary-green">
          Showing {filteredCustomers.length} of {customers.length} customers
        </div>

      </div>

      {/* Customer Details Modal */}
      {selectedCustomer && (
        <CustomerDetails
          customer={selectedCustomer}
          onClose={() => setSelectedId(null)}
          onToggleStatus={toggleCustomerStatus}
        />
      )}

    </div>
  )
}

export default Customers
