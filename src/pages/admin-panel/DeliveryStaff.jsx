import { useState, useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { loadDeliveryAreas } from '../../data/deliveryAreas.js'

import {
  STAFF_KEY,
  ORDER_KEY,
  loadRecords,
  useSavedRecords,
  getStaffDeliveries,
} from '../../data/deliveryWorkflow.js'

import {
  Users,
  UserCheck,
  UserX,
  Truck,
  Search,
  Plus,
  Eye,
  Pencil,
  X,
  Phone,
  Mail,
  MapPin,
  ImagePlus,
  Trash2,
} from 'lucide-react'

// Initial Staff

const initialStaff = [
  {
    id: 'DS-1001',
    name: 'Demo Staff',
    email: 'staff@example.com',
    phone: '',
    areaIds: [],
    image: '',
    status: 'active',
    availability: 'available',
    joinedAt: new Date().toISOString(),
    deliveries: [],
  },
]

const emptyForm = {
  name: '',
  email: '',
  phone: '',
  areaIds: [],
  image: '',
  availability: 'available',
}

const inputStyle =
  'w-full rounded-lg border border-light-green bg-cream px-4 py-3 outline-none focus:border-primary-green'

const primaryButton =
  'inline-flex items-center justify-center gap-2 rounded-lg bg-primary-green px-5 py-3 font-medium text-white hover:bg-secondary-green'

const secondaryButton =
  'rounded-lg border border-light-green px-5 py-3 hover:bg-beige'

// Format Date

function formatDate(date) {
  return new Date(date).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

// Active Assigned Orders

function assignedOrders(staff) {
  return (staff.deliveries || []).filter(
    (order) =>
      order.status !== 'delivered' &&
      order.status !== 'cancelled'
  )
}

// Completed Deliveries

function completedOrders(staff) {
  return (staff.deliveries || []).filter(
    (order) => order.status === 'delivered'
  )
}

// Determine Actual Availability

function getAvailability(staff) {
  if (staff.status === 'inactive') {
    return 'inactive'
  }

  if (staff.availability === 'off_duty') {
    return 'off_duty'
  }

  const currentlyDelivering = (
    staff.deliveries || []
  ).some(
    (order) => order.status === 'out_for_delivery'
  )

  if (currentlyDelivering) {
    return 'on_delivery'
  }

  return 'available'
}

// Availability Badge

function AvailabilityBadge({ value }) {
  const styles = {
    available: 'bg-green-100 text-green-800',
    on_delivery: 'bg-amber-100 text-amber-800',
    off_duty: 'bg-gray-100 text-gray-700',
    inactive: 'bg-red-100 text-red-800',
  }

  const labels = {
    available: 'Available',
    on_delivery: 'On Delivery',
    off_duty: 'Off Duty',
    inactive: 'Inactive',
  }

  return (
    <span
      className={`inline-flex rounded-full px-3 py-1 text-xs font-medium ${
        styles[value]
      }`}
    >
      {labels[value]}
    </span>
  )
}

// Account Status Badge

function StatusBadge({ status }) {
  return (
    <span
      className={`rounded-full px-3 py-1 text-xs font-medium ${
        status === 'active'
          ? 'bg-green-100 text-green-800'
          : 'bg-red-100 text-red-800'
      }`}
    >
      {status === 'active' ? 'Active' : 'Inactive'}
    </span>
  )
}

// Staff Profile Photo

function Avatar({ staff, large = false }) {
  return (
    <div
      className={`flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-light-green font-bold text-primary-green ${
        large
          ? 'h-20 w-20 text-2xl'
          : 'h-11 w-11'
      }`}
    >
      {staff.image ? (
        <img
          src={staff.image}
          alt={staff.name}
          className="h-full w-full object-cover"
        />
      ) : (
        staff.name.charAt(0).toUpperCase()
      )}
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
      aria-labelledby="staff-modal-title"
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      className="fixed inset-0 m-auto max-h-[90vh] w-[calc(100%_-_2rem)] max-w-3xl overflow-y-auto rounded-2xl border border-light-green bg-cream p-0 text-primary-green shadow-xl backdrop:bg-black/40"
    >
      <div className="sticky top-0 z-10 flex items-center justify-between border-b border-light-green bg-cream p-6">

        <h2
          id="staff-modal-title"
          className="text-2xl font-bold"
        >
          {title}
        </h2>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close dialog"
          className="rounded-lg p-2 hover:bg-light-green"
        >
          <X size={24} />
        </button>

      </div>

      <div className="p-6">
        {children}
      </div>

    </dialog>,
    document.body
  )
}

// Add and Edit Staff Form

function StaffForm({
  staff,
  deliveryAreas,
  onSave,
  onClose,
}) {
  const [form, setForm] = useState(
    staff
      ? {
          name: staff.name,
          email: staff.email,
          phone: staff.phone || '',
          areaIds: staff.areaIds || [],
          image: staff.image || '',
          availability: staff.availability,
        }
      : emptyForm
  )

  const [error, setError] = useState('')
  const [readingImage, setReadingImage] = useState(false)

  // Update Form Fields

  function updateField(event) {
    const { name, value } = event.target

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }))
  }

  // Select or Remove Preferred Delivery Area

  function toggleDeliveryArea(areaId) {
    setForm((previous) => {
      const alreadySelected =
        previous.areaIds.includes(areaId)

      return {
        ...previous,

        areaIds: alreadySelected
          ? previous.areaIds.filter(
              (id) => id !== areaId
            )
          : [...previous.areaIds, areaId],
      }
    })
  }

  // Upload Profile Photo

  function handleImage(event) {
    const file = event.target.files?.[0]

    if (!file) return

    const allowedTypes = [
      'image/jpeg',
      'image/png',
      'image/webp',
    ]

    if (!allowedTypes.includes(file.type)) {
      setError(
        'Please select a JPG, PNG or WEBP image.'
      )
      return
    }

    if (file.size > 2 * 1024 * 1024) {
      setError('Image must be smaller than 2 MB.')
      return
    }

    setError('')
    setReadingImage(true)

    const reader = new FileReader()

    reader.onload = () => {
      setForm((previous) => ({
        ...previous,
        image: String(reader.result),
      }))

      setReadingImage(false)
    }

    reader.onerror = () => {
      setError('Unable to read the image.')
      setReadingImage(false)
    }

    reader.readAsDataURL(file)
  }

  // Save Staff Form

  function handleSubmit(event) {
    event.preventDefault()

    const cleanedForm = {
      ...form,

      name: form.name.trim(),

      email: form.email.trim().toLowerCase(),

      phone: form.phone.trim(),

      areaIds: form.areaIds.filter((id) =>
        deliveryAreas.some(
          (area) => area.id === id
        )
      ),
    }

    if (
      !cleanedForm.name ||
      !cleanedForm.email
    ) {
      setError(
        'Please complete all required fields.'
      )
      return
    }

    if (cleanedForm.areaIds.length === 0) {
      setError(
        'Please select at least one preferred delivery area.'
      )
      return
    }

    if (cleanedForm.phone) {
      const digits =
        cleanedForm.phone.replace(/\D/g, '')

      if (
        !/^[+\d\s()-]+$/.test(cleanedForm.phone) ||
        digits.length < 7 ||
        digits.length > 15
      ) {
        setError(
          'Please enter a valid phone number.'
        )
        return
      }
    }

    const saveError = onSave(cleanedForm)

    if (saveError) {
      setError(saveError)
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-5"
    >

      {/* Error Message */}

      {error && (
        <div
          role="alert"
          className="rounded-lg bg-red-100 p-3 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      {/* Profile Photo */}

      <div>

        <label className="mb-3 block font-semibold">
          Profile Photo
        </label>

        <div className="flex flex-wrap items-center gap-4">

          <div className="flex h-24 w-24 items-center justify-center overflow-hidden rounded-full bg-light-green">

            {form.image ? (
              <img
                src={form.image}
                alt="Staff profile preview"
                className="h-full w-full object-cover"
              />
            ) : (
              <ImagePlus
                size={30}
                className="text-secondary-green"
              />
            )}

          </div>

          <div>

            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleImage}
              disabled={readingImage}
              aria-label="Upload staff profile photo"
              className="file:mr-3 file:rounded-lg file:border-0 file:bg-primary-green file:px-4 file:py-2 file:text-white"
            />

            <p className="mt-2 text-xs text-secondary-green">
              JPG, PNG or WEBP. Maximum 2 MB.
            </p>

            {form.image && (
              <button
                type="button"
                disabled={readingImage}
                onClick={() =>
                  setForm((previous) => ({
                    ...previous,
                    image: '',
                  }))
                }
                className="mt-2 text-sm text-red-600"
              >
                Remove photo
              </button>
            )}

          </div>

        </div>

      </div>

      {/* Full Name */}

      <div>

        <label
          htmlFor="staff-name"
          className="mb-2 block font-semibold"
        >
          Full Name *
        </label>

        <input
          id="staff-name"
          type="text"
          name="name"
          value={form.name}
          onChange={updateField}
          placeholder="Enter full name"
          required
          maxLength={100}
          className={inputStyle}
        />

      </div>

      {/* Email and Phone */}

      <div className="grid gap-4 sm:grid-cols-2">

        <div>

          <label
            htmlFor="staff-email"
            className="mb-2 block font-semibold"
          >
            Email Address *
          </label>

          <input
            id="staff-email"
            type="email"
            name="email"
            value={form.email}
            onChange={updateField}
            required
            placeholder="Enter email address"
            className={inputStyle}
          />

        </div>

        <div>

          <label
            htmlFor="staff-phone"
            className="mb-2 block font-semibold"
          >
            Phone Number
          </label>

          <input
            id="staff-phone"
            type="tel"
            name="phone"
            value={form.phone}
            onChange={updateField}
            placeholder="Enter phone number"
            className={inputStyle}
          />

        </div>

      </div>

      {/* Preferred Delivery Areas */}

      <fieldset>

        <legend className="mb-2 font-semibold">
          Preferred Delivery Areas *
        </legend>

        <p className="mb-3 text-sm text-secondary-green">
          These areas are used to recommend delivery staff
          for nearby orders. The admin can also assign orders
          outside these preferred areas when necessary.
        </p>

        <div className="max-h-60 space-y-2 overflow-y-auto rounded-lg border border-light-green p-3">

          {deliveryAreas
            .filter(
              (area) =>
                area.active ||
                form.areaIds.includes(area.id)
            )
            .map((area) => (

              <label
                key={area.id}
                className="flex cursor-pointer items-start gap-3 rounded-lg border border-light-green p-3 hover:bg-beige"
              >

                <input
                  type="checkbox"
                  checked={
                    form.areaIds.includes(area.id)
                  }
                  onChange={() =>
                    toggleDeliveryArea(area.id)
                  }
                  className="mt-1 h-4 w-4 accent-primary-green"
                />

                <div className="flex-1">

                  <p className="font-medium text-primary-green">
                    {area.locality || area.townVillage}
                  </p>

                  <p className="text-sm text-secondary-green">
                    {area.townVillage} - {area.district}
                  </p>

                  <p className="text-sm text-secondary-green">
                    PIN Code: {area.pincode}
                  </p>

                  {!area.active && (

                    <p className="mt-1 text-xs text-red-600">
                      Inactive delivery area
                    </p>

                  )}

                </div>

              </label>

            ))}

          {!deliveryAreas.some(
            (area) =>
              area.active ||
              form.areaIds.includes(area.id)
          ) && (

            <div className="py-5 text-center text-secondary-green">

              <MapPin
                size={32}
                className="mx-auto mb-2"
              />

              <p>
                No active delivery areas available.
              </p>

              <p className="mt-1 text-sm">
                Add or activate a delivery area first.
              </p>

            </div>

          )}

        </div>

        <p className="mt-2 text-sm text-secondary-green">
          {form.areaIds.length} preferred delivery area(s) selected.
        </p>

      </fieldset>

      {/* Availability */}

      <div>

        <label
          htmlFor="staff-availability"
          className="mb-2 block font-semibold"
        >
          Availability
        </label>

        <select
          id="staff-availability"
          name="availability"
          value={form.availability}
          onChange={updateField}
          className={inputStyle}
        >

          <option value="available">
            Available
          </option>

          <option value="off_duty">
            Off Duty
          </option>

        </select>

        {form.availability === 'off_duty' && (

          <p className="mt-2 text-sm text-secondary-green">
            Off-duty staff will not be available for new
            order assignments. Existing assigned orders
            must be completed or reassigned.
          </p>

        )}

      </div>

      {/* Form Buttons */}

      <div className="flex flex-wrap justify-end gap-3 border-t border-light-green pt-5">

        <button
          type="button"
          onClick={onClose}
          className={secondaryButton}
        >
          Cancel
        </button>

        <button
          type="submit"
          disabled={readingImage}
          className={`${primaryButton} disabled:opacity-50`}
        >
          {readingImage
            ? 'Reading image...'
            : staff
              ? 'Save Changes'
              : 'Add Staff'}
        </button>

      </div>

    </form>
  )
}

// Delivery Staff Details

function StaffDetails({ staff, onClose }) {
  return (
    <div className="space-y-6">

      {/* Staff Profile */}

      <div className="flex flex-wrap items-center gap-4">

        <Avatar staff={staff} large />

        <div className="flex-1">

          <h3 className="text-xl font-bold">
            {staff.name}
          </h3>

          <p className="text-secondary-green">
            {staff.id}
          </p>

        </div>

        <StatusBadge status={staff.status} />

      </div>

      {/* Personal Information */}

      <div className="rounded-xl border border-light-green p-5">

        <h3 className="mb-4 text-lg font-bold">
          Staff Information
        </h3>

        <div className="grid gap-5 sm:grid-cols-2">

          <div>

            <p className="text-sm text-secondary-green">
              Email Address
            </p>

            <p className="break-all">
              {staff.email}
            </p>

          </div>

          <div>

            <p className="text-sm text-secondary-green">
              Phone Number
            </p>

            <p>
              {staff.phone || 'Not provided'}
            </p>

          </div>

          <div>

            <p className="text-sm text-secondary-green">
              Preferred Delivery Areas
            </p>

            <p>{staff.area}</p>

          </div>

          <div>

            <p className="text-sm text-secondary-green">
              Joined Date
            </p>

            <p>
              {formatDate(staff.joinedAt)}
            </p>

          </div>

          <div>

            <p className="mb-2 text-sm text-secondary-green">
              Availability
            </p>

            <AvailabilityBadge
              value={getAvailability(staff)}
            />

          </div>

        </div>

      </div>

      {/* Delivery Statistics */}

      <div className="grid grid-cols-2 gap-4">

        <div className="rounded-xl bg-light-green p-4">

          <p className="text-sm text-secondary-green">
            Assigned Orders
          </p>

          <h3 className="mt-2 text-2xl font-bold">
            {assignedOrders(staff).length}
          </h3>

        </div>

        <div className="rounded-xl bg-light-green p-4">

          <p className="text-sm text-secondary-green">
            Completed Deliveries
          </p>

          <h3 className="mt-2 text-2xl font-bold">
            {completedOrders(staff).length}
          </h3>

        </div>

      </div>

      {/* Delivery History */}

      <div>

        <h3 className="mb-4 flex items-center gap-2 text-lg font-bold">
          <Truck size={22} />
          Delivery History
        </h3>

        <div className="overflow-x-auto rounded-lg border border-light-green">

          <table className="w-full whitespace-nowrap text-left text-sm">

            <thead className="bg-light-green">

              <tr>
                <th className="p-3">Order ID</th>
                <th className="p-3">Customer</th>
                <th className="p-3">Date</th>
                <th className="p-3">Status</th>
              </tr>

            </thead>

            <tbody>

              {staff.deliveries.length === 0 ? (

                <tr>

                  <td
                    colSpan={4}
                    className="p-10 text-center text-secondary-green"
                  >

                    <Truck
                      size={36}
                      className="mx-auto mb-3"
                    />

                    No deliveries assigned yet.

                  </td>

                </tr>

              ) : (

                staff.deliveries.map((order) => (

                  <tr
                    key={order.id}
                    className="border-b border-light-green"
                  >

                    <td className="p-3 font-medium">
                      {order.id}
                    </td>

                    <td className="p-3">
                      {order.customer}
                    </td>

                    <td className="p-3">
                      {formatDate(order.date)}
                    </td>

                    <td className="p-3">

                      <span className="capitalize">
                        {order.status.replaceAll('_', ' ')}
                      </span>

                    </td>

                  </tr>

                ))

              )}

            </tbody>

          </table>

        </div>

      </div>

      <div className="flex justify-end">

        <button
          type="button"
          onClick={onClose}
          className={secondaryButton}
        >
          Close
        </button>

      </div>

    </div>
  )
}

// Main Delivery Staff Component

function DeliveryStaff() {

  // Load Saved Staff Records

  const [staffList, setStaffList] =
    useSavedRecords(STAFF_KEY, initialStaff)

  // Load Existing Orders

  const [orderRecords] = useState(
    () => loadRecords(ORDER_KEY)
  )

  // Load Delivery Areas

  const [deliveryAreas] =
    useState(loadDeliveryAreas)

  const [search, setSearch] =
    useState('')

  const [statusFilter, setStatusFilter] =
    useState('all')

  const [availabilityFilter, setAvailabilityFilter] =
    useState('all')

  const [modal, setModal] =
    useState(null)

  const [message, setMessage] =
    useState('')

  // Current Staff, Preferred Areas and Assigned Orders

  const currentStaff = staffList
    .filter((staff) => !staff.removedAt)
    .map((staff) => {

      const assignedAreas =
        (staff.areaIds || []).map((id) => {

          const area = deliveryAreas.find(
            (item) => item.id === id
          )

          if (!area) {
            return 'Unavailable area'
          }

          const location = [
            area.townVillage,
            area.locality,
            area.pincode,
          ]
            .filter(Boolean)
            .join(' - ')

          return location +
            (area.active ? '' : ' (Inactive)')

        })

      return {
        ...staff,

        area:
          assignedAreas.join(', ') ||
          'Not assigned',

        // Retrieve actual assignments from Orders

        deliveries: getStaffDeliveries(
          orderRecords,
          staff.id
        ),
      }

    })

  const selectedStaff = currentStaff.find(
    (staff) => staff.id === modal?.id
  )

  // Dashboard Statistics

  const statistics = [
    {
      title: 'Total Staff',
      count: currentStaff.length,
      Icon: Users,
    },
    {
      title: 'Available Staff',

      count: currentStaff.filter(
        (staff) =>
          getAvailability(staff) === 'available'
      ).length,

      Icon: UserCheck,
    },
    {
      title: 'On Delivery',

      count: currentStaff.filter(
        (staff) =>
          getAvailability(staff) === 'on_delivery'
      ).length,

      Icon: Truck,
    },
    {
      title: 'Inactive Staff',

      count: currentStaff.filter(
        (staff) => staff.status === 'inactive'
      ).length,

      Icon: UserX,
    },
  ]

  // Search and Filters

  const filteredStaff = currentStaff.filter((staff) => {

    const query = search.trim().toLowerCase()

    const matchesSearch = [
      staff.id,
      staff.name,
      staff.email,
      staff.phone,
      staff.area,
    ].some((value) =>
      String(value || '')
        .toLowerCase()
        .includes(query)
    )

    const matchesStatus =
      statusFilter === 'all' ||
      staff.status === statusFilter

    const matchesAvailability =
      availabilityFilter === 'all' ||
      getAvailability(staff) === availabilityFilter

    return (
      matchesSearch &&
      matchesStatus &&
      matchesAvailability
    )

  })

  // Clear Filters

  function clearFilters() {
    setSearch('')
    setStatusFilter('all')
    setAvailabilityFilter('all')
  }

  // Add or Update Staff

  function saveStaff(form) {

    const duplicateEmail = staffList.some(
      (staff) =>
        staff.email.toLowerCase() === form.email &&
        staff.id !== selectedStaff?.id
    )

    if (duplicateEmail) {
      return 'A staff member with this email already exists.'
    }

    // Update Existing Staff

    if (modal.type === 'edit' && selectedStaff) {

      setStaffList((previous) =>
        previous.map((staff) =>
          staff.id === selectedStaff.id
            ? {
                ...staff,
                ...form,
              }
            : staff
        )
      )

      setMessage('Staff information updated.')

    } else {

      // Add New Staff

      setStaffList((previous) => {

        const nextNumber =
          Math.max(
            1000,

            ...previous.map((staff) =>
              Number(staff.id.split('-')[1])
            )

          ) + 1

        const newStaff = {
          id: `DS-${nextNumber}`,

          ...form,

          status: 'active',

          joinedAt: new Date().toISOString(),

          deliveries: [],
        }

        return [...previous, newStaff]

      })

      setMessage('Staff record added.')

    }

    setModal(null)

    return null
  }

  // Activate or Deactivate Staff

  function toggleStatus(staff) {

    if (
      staff.status === 'active' &&
      assignedOrders(staff).length > 0
    ) {

      setMessage(
        'Reassign or complete active deliveries before deactivating this staff member.'
      )

      return
    }

    const action =
      staff.status === 'active'
        ? 'deactivate'
        : 'activate'

    const confirmed = window.confirm(
      `Are you sure you want to ${action} ${staff.name}?`
    )

    if (!confirmed) return

    setStaffList((previous) =>
      previous.map((item) =>

        item.id === staff.id

          ? {
              ...item,

              status:
                item.status === 'active'
                  ? 'inactive'
                  : 'active',
            }

          : item

      )
    )

    setMessage(
      staff.status === 'active'
        ? 'Staff record deactivated.'
        : 'Staff record activated.'
    )
  }

  // Remove Staff

  function removeStaff(staff) {

    if (assignedOrders(staff).length > 0) {

      setMessage(
        'Cannot remove this staff member. Reassign or complete their active deliveries first.'
      )

      return
    }

    const confirmed = window.confirm(
      `Are you sure you want to remove ${staff.name} from the delivery staff?`
    )

    if (!confirmed) return

    const removedAt =
      new Date().toISOString()

    setStaffList((previous) =>
      previous.map((item) =>

        item.id === staff.id

          ? {
              ...item,
              status: 'inactive',
              removedAt,
            }

          : item

      )
    )

    setMessage(
      'Staff member removed successfully.'
    )
  }

  return (
    <div className="space-y-6 text-primary-green">

      {/* Page Header */}

      <div className="flex flex-wrap items-center justify-between gap-4">

        <div>

          <h1 className="text-3xl font-bold">
            Delivery Staff
          </h1>

          <p className="mt-2 text-secondary-green">
            Manage delivery staff, availability and assigned deliveries.
          </p>

        </div>

        <button
          type="button"
          onClick={() =>
            setModal({ type: 'add' })
          }
          className={primaryButton}
        >
          <Plus size={22} />
          Add Staff
        </button>

      </div>

      {/* Feedback Message */}

      {message && (

        <div
          role="status"
          className="flex items-center justify-between rounded-lg border border-light-green bg-cream p-4"
        >

          <p>{message}</p>

          <button
            type="button"
            onClick={() => setMessage('')}
            aria-label="Dismiss message"
          >
            <X size={20} />
          </button>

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

      {/* Main Table Panel */}

      <div className="rounded-xl border border-light-green bg-cream p-5">

        {/* Search and Filters */}

        <div className="mb-6 flex flex-wrap items-end gap-4">

          <div className="min-w-[200px] flex-1">

            <label
              htmlFor="staff-search"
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
                id="staff-search"
                type="text"
                value={search}
                onChange={(event) =>
                  setSearch(event.target.value)
                }
                placeholder="Search staff name, email or area..."
                className={`${inputStyle} pl-10`}
              />

            </div>

          </div>

          {/* Account Status Filter */}

          <div>

            <label
              htmlFor="staff-status-filter"
              className="mb-2 block text-sm font-semibold"
            >
              Account Status
            </label>

            <select
              id="staff-status-filter"
              value={statusFilter}
              onChange={(event) =>
                setStatusFilter(event.target.value)
              }
              className={inputStyle}
            >

              <option value="all">
                All Status
              </option>

              <option value="active">
                Active
              </option>

              <option value="inactive">
                Inactive
              </option>

            </select>

          </div>

          {/* Availability Filter */}

          <div>

            <label
              htmlFor="staff-availability-filter"
              className="mb-2 block text-sm font-semibold"
            >
              Availability
            </label>

            <select
              id="staff-availability-filter"
              value={availabilityFilter}
              onChange={(event) =>
                setAvailabilityFilter(event.target.value)
              }
              className={inputStyle}
            >

              <option value="all">
                All Availability
              </option>

              <option value="available">
                Available
              </option>

              <option value="on_delivery">
                On Delivery
              </option>

              <option value="off_duty">
                Off Duty
              </option>

              <option value="inactive">
                Inactive
              </option>

            </select>

          </div>

          <button
            type="button"
            onClick={clearFilters}
            className={secondaryButton}
          >
            Clear Filters
          </button>

        </div>

        {/* Staff Table */}

        <div className="overflow-x-auto">

          <table className="w-full whitespace-nowrap text-left text-sm">

            <thead className="bg-light-green">

              <tr>

                <th className="p-4">
                  Staff ID
                </th>

                <th className="p-4">
                  Staff Name
                </th>

                <th className="p-4">
                  Contact
                </th>

                <th className="p-4">
                  Preferred Areas
                </th>

                <th className="p-4">
                  Assigned
                </th>

                <th className="p-4">
                  Completed
                </th>

                <th className="p-4">
                  Availability
                </th>

                <th className="p-4">
                  Status
                </th>

                <th className="p-4">
                  Actions
                </th>

              </tr>

            </thead>

            <tbody>

              {filteredStaff.length === 0 ? (

                <tr>

                  <td
                    colSpan={9}
                    className="py-20 text-center"
                  >

                    <Users
                      size={42}
                      className="mx-auto text-secondary-green"
                    />

                    <h3 className="mt-4 text-lg font-semibold">
                      No delivery staff found
                    </h3>

                    <p className="mt-2 text-secondary-green">
                      Add a staff member or change your filters.
                    </p>

                  </td>

                </tr>

              ) : (

                filteredStaff.map((staff) => (

                  <tr
                    key={staff.id}
                    className="border-b border-light-green hover:bg-beige"
                  >

                    {/* Staff ID */}

                    <td className="p-4 font-semibold">
                      {staff.id}
                    </td>

                    {/* Staff Name */}

                    <td className="p-4">

                      <div className="flex items-center gap-3">

                        <Avatar staff={staff} />

                        <div>

                          <p className="font-medium">
                            {staff.name}
                          </p>

                          <p className="text-xs text-secondary-green">
                            Joined {formatDate(staff.joinedAt)}
                          </p>

                        </div>

                      </div>

                    </td>

                    {/* Contact */}

                    <td className="p-4">

                      <div className="flex items-center gap-2">

                        <Mail size={14} />

                        {staff.email}

                      </div>

                      <div className="mt-1 flex items-center gap-2 text-xs text-secondary-green">

                        <Phone size={14} />

                        {staff.phone || 'Not provided'}

                      </div>

                    </td>

                    {/* Preferred Delivery Areas */}

                    <td className="p-4">

                      <div className="flex items-start gap-2">

                        <MapPin
                          size={16}
                          className="mt-0.5 shrink-0"
                        />

                        <span className="max-w-64 whitespace-normal">

                          {staff.area}

                        </span>

                      </div>

                    </td>

                    {/* Active Assigned Orders */}

                    <td className="p-4">

                      {assignedOrders(staff).length}

                    </td>

                    {/* Completed Deliveries */}

                    <td className="p-4">

                      {completedOrders(staff).length}

                    </td>

                    {/* Availability */}

                    <td className="p-4">

                      <AvailabilityBadge
                        value={getAvailability(staff)}
                      />

                    </td>

                    {/* Status */}

                    <td className="p-4">

                      <StatusBadge
                        status={staff.status}
                      />

                    </td>

                    {/* Actions */}

                    <td className="p-4">

                      <div className="flex items-center gap-2">

                        {/* View Staff */}

                        <button
                          type="button"
                          title="View Staff"
                          aria-label={`View ${staff.name}`}
                          onClick={() =>
                            setModal({
                              type: 'view',
                              id: staff.id,
                            })
                          }
                          className="rounded-lg bg-light-green p-2 hover:bg-secondary-green hover:text-white"
                        >

                          <Eye size={18} />

                        </button>

                        {/* Edit Staff */}

                        <button
                          type="button"
                          title="Edit Staff"
                          aria-label={`Edit ${staff.name}`}
                          onClick={() =>
                            setModal({
                              type: 'edit',
                              id: staff.id,
                            })
                          }
                          className="rounded-lg bg-light-green p-2 hover:bg-secondary-green hover:text-white"
                        >

                          <Pencil size={18} />

                        </button>

                        {/* Activate or Deactivate Staff */}

                        <button
                          type="button"
                          title={
                            staff.status === 'active'
                              ? 'Deactivate Staff'
                              : 'Activate Staff'
                          }
                          aria-label={
                            staff.status === 'active'
                              ? `Deactivate ${staff.name}`
                              : `Activate ${staff.name}`
                          }
                          onClick={() =>
                            toggleStatus(staff)
                          }
                          className={`rounded-lg p-2 ${
                            staff.status === 'active'
                              ? 'bg-red-100 text-red-700 hover:bg-red-200'
                              : 'bg-green-100 text-green-700 hover:bg-green-200'
                          }`}
                        >

                          {staff.status === 'active'
                            ? <UserX size={18} />
                            : <UserCheck size={18} />}

                        </button>

                        {/* Remove Staff */}

                        <button
                          type="button"
                          title="Remove Staff"
                          aria-label={`Remove ${staff.name}`}
                          onClick={() =>
                            removeStaff(staff)
                          }
                          className="rounded-lg bg-red-100 p-2 text-red-700 hover:bg-red-200"
                        >

                          <Trash2 size={18} />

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

          Showing {filteredStaff.length} of {currentStaff.length} staff members

        </div>

      </div>

      {/* Add Staff Modal */}

      {modal?.type === 'add' && (

        <Modal
          title="Add Delivery Staff"
          onClose={() => setModal(null)}
        >

          <StaffForm
            deliveryAreas={deliveryAreas}
            onSave={saveStaff}
            onClose={() => setModal(null)}
          />

        </Modal>

      )}

      {/* Edit Staff Modal */}

      {modal?.type === 'edit' && selectedStaff && (

        <Modal
          title="Edit Delivery Staff"
          onClose={() => setModal(null)}
        >

          <StaffForm
            key={selectedStaff.id}
            staff={selectedStaff}
            deliveryAreas={deliveryAreas}
            onSave={saveStaff}
            onClose={() => setModal(null)}
          />

        </Modal>

      )}

      {/* Staff Details Modal */}

      {modal?.type === 'view' && selectedStaff && (

        <Modal
          title="Delivery Staff Details"
          onClose={() => setModal(null)}
        >

          <StaffDetails
            staff={selectedStaff}
            onClose={() => setModal(null)}
          />

        </Modal>

      )}

    </div>
  )
}

export default DeliveryStaff