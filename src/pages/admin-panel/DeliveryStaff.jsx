import { useState, useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'

import { deliveryStaffService } from '../../services/deliveryStaffService.js'
import { deliveryAreaService } from '../../services/deliveryAreaService.js'

import { getZoneName } from '../../data/deliveryAreas.js'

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
  RefreshCw,
} from 'lucide-react'

// =========================================
// INITIAL FORM AND STYLES
// =========================================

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

// =========================================
// DATE FORMAT
// =========================================

function formatDate(date) {
  if (!date) return 'Not recorded'

  const value = new Date(date)

  if (Number.isNaN(value.getTime())) {
    return 'Not recorded'
  }

  return value.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

// =========================================
// DELIVERY AREA HELPERS
// =========================================

function isAssignableArea(area) {
  return (
    area?.coverageType === 'pincode' &&
    area.active === true
  )
}

function areaStatus(area) {
  if (!area || area.missing) {
    return 'Unavailable area'
  }

  if (area.coverageType !== 'pincode') {
    return 'Previous coverage'
  }

  if (!area.active) {
    return 'Inactive delivery area'
  }

  return ''
}

function formatPreferredArea(area, id) {
  if (!area) {
    return `${id} (Unavailable area)`
  }

  const location = [
    area.hub || area.locality || area.townVillage,
    area.district,
    area.pincode,
  ]
    .filter(Boolean)
    .join(' - ')

  const status = areaStatus(area)

  return location + (status ? ` (${status})` : '')
}

// =========================================
// REAL DELIVERY STATISTICS
// =========================================

function assignedOrders(staff) {
  return (staff.deliveries || []).filter(
    (delivery) =>
      ['assigned', 'accepted', 'in_transit']
        .includes(delivery.status) &&
      delivery.orderStatus !== 'cancelled'
  )
}

function completedOrders(staff) {
  return (staff.deliveries || []).filter(
    (delivery) =>
      delivery.status === 'delivered'
  )
}

function getAvailability(staff) {

  if (staff.status === 'inactive') {
    return 'inactive'
  }

  const currentlyDelivering =
    (staff.deliveries || []).some(
      (delivery) =>
        delivery.status === 'in_transit' &&
        delivery.orderStatus !== 'cancelled'
    )

  if (currentlyDelivering) {
    return 'on_delivery'
  }

  if (staff.availability === 'available') {
    return 'available'
  }

  if (staff.availability === 'off_duty') {
    return 'off_duty'
  }

  return 'not_configured'
}

// =========================================
// AVAILABILITY BADGE
// =========================================

function AvailabilityBadge({ value }) {

  const styles = {
    available: 'bg-green-100 text-green-800',
    on_delivery: 'bg-blue-100 text-blue-800',
    off_duty: 'bg-gray-100 text-gray-700',
    inactive: 'bg-red-100 text-red-800',
    not_configured: 'bg-amber-100 text-amber-800',
  }

  const labels = {
    available: 'Available',
    on_delivery: 'On Delivery',
    off_duty: 'Off Duty',
    inactive: 'Inactive',
    not_configured: 'Not Configured',
  }

  return (
    <span
      className={`inline-flex rounded-full px-3 py-1 text-xs font-medium ${
        styles[value] || styles.not_configured
      }`}
    >
      {labels[value] || 'Not Configured'}
    </span>
  )
}

// =========================================
// ACCOUNT STATUS BADGE
// =========================================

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

// =========================================
// DELIVERY STATUS BADGE
// =========================================

function DeliveryStatusBadge({ status }) {

  const styles = {
    assigned: 'bg-amber-100 text-amber-800',
    accepted: 'bg-blue-100 text-blue-800',
    in_transit: 'bg-purple-100 text-purple-800',
    delivered: 'bg-green-100 text-green-800',
    rejected: 'bg-red-100 text-red-800',
    failed: 'bg-red-100 text-red-800',
    cancelled: 'bg-red-100 text-red-800',
  }

  const labels = {
    assigned: 'Awaiting Acceptance',
    accepted: 'Accepted',
    in_transit: 'Out for Delivery',
    delivered: 'Delivered',
    rejected: 'Rejected',
    failed: 'Failed',
    cancelled: 'Cancelled',
  }

  return (
    <span
      className={`inline-flex rounded-full px-3 py-1 text-xs font-medium ${
        styles[status] || 'bg-gray-100 text-gray-700'
      }`}
    >
      {labels[status] || status || 'Unknown'}
    </span>
  )
}

// =========================================
// STAFF AVATAR
// =========================================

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
        (staff.name || 'S')
          .charAt(0)
          .toUpperCase()
      )}
    </div>
  )
}

// =========================================
// MODAL COMPONENT
// =========================================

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

// =========================================
// ADD AND EDIT STAFF FORM
// =========================================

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

          availability:
            staff.availability || 'off_duty',
        }
      : { ...emptyForm }
  )

  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const savingRef = useRef(false)

  const [readingImage, setReadingImage] =
    useState(false)

  const [imageFile, setImageFile] =
    useState(null)

  const [removeAvatar, setRemoveAvatar] =
    useState(false)

  const [temporaryPassword, setTemporaryPassword] =
    useState('')

  const [confirmPassword, setConfirmPassword] =
    useState('')

  const [showPassword, setShowPassword] =
    useState(false)

  // Existing assigned areas

  const originalAreaIds = staff?.areaIds || []

  // Actual delivery areas loaded from Supabase

  const visibleAreas = [
    ...deliveryAreas.filter(
      (area) =>
        area &&
        (
          isAssignableArea(area) ||
          originalAreaIds.includes(area.id)
        )
    ),

    ...originalAreaIds
      .filter(
        (id) =>
          !deliveryAreas.some(
            (area) => area.id === id
          )
      )
      .map((id) => ({
        id,
        missing: true,
      })),
  ]

  const selectedActiveCount = visibleAreas.filter(
    (area) =>
      isAssignableArea(area) &&
      form.areaIds.includes(area.id)
  ).length

  // =========================================
  // UPDATE FORM FIELD
  // =========================================

  function updateField(event) {
    const { name, value } = event.target

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }))
  }

  // =========================================
  // SELECT DELIVERY AREAS
  // =========================================

  function toggleDeliveryArea(areaId) {

    setForm((previous) => ({
      ...previous,

      areaIds: previous.areaIds.includes(areaId)
        ? previous.areaIds.filter(
            (id) => id !== areaId
          )
        : [...previous.areaIds, areaId],
    }))

  }

  // =========================================
  // PROFILE PHOTO
  // =========================================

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
      setError(
        'Image must be smaller than 2 MB.'
      )
      return
    }

    setError('')
    setReadingImage(true)
    setImageFile(file)
    setRemoveAvatar(false)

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

  // =========================================
  // VALIDATE AND SUBMIT FORM
  // =========================================

  async function handleSubmit(event) {

    event.preventDefault()

    if (savingRef.current || readingImage) {
      return
    }

    setError('')

    const cleanedForm = {
      name: form.name.trim(),
      email: form.email.trim().toLowerCase(),
      phone: form.phone.trim(),
      areaIds: [...new Set(form.areaIds)],
      image: form.image,
      imageFile,
      removeAvatar,
      availability: form.availability,
    }

    if (!cleanedForm.name || !cleanedForm.email) {

      setError(
        'Please complete all required fields.'
      )

      return
    }

    if (
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(
        cleanedForm.email
      )
    ) {

      setError(
        'Please enter a valid email address.'
      )

      return
    }

    // Password validation for new accounts

    if (!staff) {

      if (temporaryPassword.length < 12) {

        setError(
          'Temporary password must be at least 12 characters.'
        )

        return

      }

      if (temporaryPassword !== confirmPassword) {

        setError(
          'The temporary passwords do not match.'
        )

        return
      }

    }

    // Validate delivery area selection

    const invalidAreaSelection =
      cleanedForm.areaIds.some(
        (id) =>
          !originalAreaIds.includes(id) &&
          !deliveryAreas.some(
            (area) =>
              area.id === id &&
              isAssignableArea(area)
          )
      )

    if (invalidAreaSelection) {

      setError(
        'One or more selected delivery areas are unavailable.'
      )

      return
    }

    // Validate availability

    if (
      !['available', 'off_duty']
        .includes(cleanedForm.availability)
    ) {

      setError(
        'Please select a valid availability status.'
      )

      return
    }

    // Validate phone number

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

    savingRef.current = true
    setSaving(true)

    try {

      const saveError = await onSave(
        cleanedForm,
        staff ? undefined : temporaryPassword
      )

      if (saveError) {
        setError(saveError)
        return
      }

      setTemporaryPassword('')
      setConfirmPassword('')
      setShowPassword(false)

    } catch (err) {

      setError(
        err instanceof Error
          ? err.message
          : 'Unable to save delivery staff.'
      )

    } finally {

      savingRef.current = false
      setSaving(false)

    }

  }

  // =========================================
  // FORM INTERFACE
  // =========================================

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

      {/* Existing Staff Profile */}

      {staff && (

        <div className="flex items-center gap-4">

          <Avatar staff={staff} large />

          <div>

            <h3 className="text-lg font-bold">
              {staff.name}
            </h3>

            <p className="text-sm text-secondary-green">
              Delivery Staff
            </p>

          </div>

        </div>

      )}

      {/* New Staff Profile Photo */}

      {!staff && (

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
                disabled={readingImage || saving}
                aria-label="Upload staff photo"
                className="file:mr-3 file:rounded-lg file:border-0 file:bg-primary-green file:px-4 file:py-2 file:text-white"
              />

              <p className="mt-2 text-xs text-secondary-green">
                JPG, PNG or WEBP. Maximum 2 MB.
              </p>

              <p className="mt-1 text-xs text-secondary-green">
                Optional profile photo is stored securely in Supabase Storage.
              </p>

              {form.image && (

                <button
                  type="button"
                  disabled={readingImage || saving}
                  onClick={() => {
                    setImageFile(null)
                    setRemoveAvatar(true)
                    setForm((previous) => ({
                      ...previous,
                      image: '',
                    }))
                  }}
                  className="mt-2 text-sm text-red-600"
                >
                  Remove photo
                </button>

              )}

            </div>

          </div>

        </div>

      )}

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
          disabled={saving}
          className={inputStyle}
        />

      </div>

      {/* Contact Information */}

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
            readOnly={Boolean(staff)}
            required
            disabled={saving}
            placeholder="Enter email address"
            className={`${inputStyle} ${
              staff ? 'opacity-70 cursor-not-allowed' : ''
            }`}
          />

          {staff && (

            <p className="mt-2 text-xs text-secondary-green">
              Email is linked to the staff login account.
            </p>

          )}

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
            disabled={saving}
            placeholder="Enter phone number"
            className={inputStyle}
          />

        </div>

      </div>

      {/* Login Credentials - New Accounts Only */}

      {!staff && (

        <section className="space-y-4 rounded-xl border border-light-green p-4">

          <div>

            <h3 className="font-bold">
              Login Credentials
            </h3>

            <p className="mt-1 text-sm text-secondary-green">
              Set a temporary password for the delivery staff
              member to use when signing in.
            </p>

          </div>

          <p className="rounded-lg bg-light-green p-3 text-sm text-primary-green">
            A real login account will be created.
            Share the temporary password privately.
          </p>

          <div className="grid gap-4 sm:grid-cols-2">

            <div>

              <label
                htmlFor="staff-temp-password"
                className="mb-2 block font-semibold"
              >
                Temporary Password *
              </label>

              <input
                id="staff-temp-password"
                type={showPassword ? 'text' : 'password'}
                value={temporaryPassword}
                onChange={(event) =>
                  setTemporaryPassword(
                    event.target.value
                  )
                }
                autoComplete="new-password"
                placeholder="Enter temporary password"
                minLength={12}
                required
                disabled={saving}
                className={inputStyle}
              />

            </div>

            <div>

              <label
                htmlFor="staff-confirm-password"
                className="mb-2 block font-semibold"
              >
                Confirm Password *
              </label>

              <input
                id="staff-confirm-password"
                type={showPassword ? 'text' : 'password'}
                value={confirmPassword}
                onChange={(event) =>
                  setConfirmPassword(
                    event.target.value
                  )
                }
                autoComplete="new-password"
                placeholder="Confirm temporary password"
                minLength={12}
                required
                disabled={saving}
                className={inputStyle}
              />

            </div>

          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">

            <p className="text-xs text-secondary-green">
              Minimum 12 characters.
            </p>

            <button
              type="button"
              aria-pressed={showPassword}
              onClick={() =>
                setShowPassword(
                  (previous) => !previous
                )
              }
              className="text-sm font-semibold hover:underline"
            >
              {showPassword
                ? 'Hide passwords'
                : 'Show passwords'}
            </button>

          </div>

        </section>

      )}

      {/* Real Preferred Delivery Areas */}

      <fieldset disabled={saving}>

        <legend className="mb-2 flex items-center gap-2 font-semibold">

          <MapPin size={18} />

          Preferred Delivery Areas

        </legend>

        <p className="mb-3 text-sm text-secondary-green">

          Select the registered delivery areas assigned
          to this staff member.

        </p>

        <div className="max-h-60 space-y-2 overflow-y-auto rounded-lg border border-light-green p-3">

          {visibleAreas.map((area) => (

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

                <p className="font-medium">

                  {area.missing
                    ? `Unavailable area (${area.id})`
                    : area.hub ||
                      area.locality ||
                      area.townVillage ||
                      area.district}

                </p>

                {!area.missing && (

                  <p className="text-sm text-secondary-green">

                    {getZoneName(area.zone)}
                    {' - '}
                    {area.district}

                  </p>

                )}

                {!area.missing && area.pincode && (

                  <p className="text-sm text-secondary-green">
                    PIN Code: {area.pincode}
                  </p>

                )}

                {areaStatus(area) && (

                  <p className="mt-1 text-xs text-red-600">
                    {areaStatus(area)}
                  </p>

                )}

              </div>

            </label>

          ))}

          {visibleAreas.length === 0 && (

            <div className="py-6 text-center text-secondary-green">

              <MapPin
                size={32}
                className="mx-auto mb-2"
              />

              <p>
                No active delivery areas available.
              </p>

              <p className="mt-1 text-sm">
                Add delivery areas from the Delivery Areas page.
              </p>

            </div>

          )}

        </div>

        <p className="mt-2 text-sm text-secondary-green">

          {selectedActiveCount} active delivery area(s) selected.

          {form.areaIds.length > selectedActiveCount && (

            <>
              {' '}
              {form.areaIds.length - selectedActiveCount}
              {' '}previous or inactive area(s) retained.
            </>

          )}

        </p>

      </fieldset>

      {/* Real Staff Availability */}

      <div>

        <label
          htmlFor="staff-availability"
          className="mb-2 block font-semibold"
        >
          Availability
        </label>

        {staff && !staff.availability && (

          <p className="mb-3 rounded-lg bg-amber-100 p-3 text-sm text-amber-800">
            Availability has not been configured.
            Select the appropriate status and save your changes.
          </p>

        )}

        <select
          id="staff-availability"
          name="availability"
          value={form.availability}
          onChange={updateField}
          disabled={saving}
          className={inputStyle}
        >

          <option value="available">
            Available
          </option>

          <option value="off_duty">
            Off Duty
          </option>

        </select>

        <p className="mt-2 text-sm text-secondary-green">
          Availability and preferred areas are saved permanently.
          Automatic assignment restrictions will be connected separately.
        </p>

      </div>

      {/* Form Buttons */}

      <div className="flex flex-wrap justify-end gap-3 border-t border-light-green pt-5">

        <button
          type="button"
          onClick={onClose}
          disabled={saving}
          className={`${secondaryButton} disabled:opacity-50`}
        >
          Cancel
        </button>

        <button
          type="submit"
          disabled={saving || readingImage}
          className={`${primaryButton} disabled:opacity-50`}
        >

          {saving
            ? staff
              ? 'Saving...'
              : 'Creating account...'
            : readingImage
              ? 'Reading image...'
              : staff
                ? 'Save Changes'
                : 'Add Staff'}

        </button>

      </div>

    </form>

  )

}

// =========================================
// STAFF DETAILS
// =========================================

function StaffDetails({ staff, onClose }) {

  return (

    <div className="space-y-6">

      {/* Staff Header */}

      <div className="flex flex-wrap items-center gap-4">

        <Avatar staff={staff} large />

        <div className="flex-1">

          <h3 className="text-xl font-bold">
            {staff.name}
          </h3>

          <p className="break-all text-secondary-green">
            {staff.id}
          </p>

        </div>

        <StatusBadge status={staff.status} />

      </div>

      {/* Staff Information */}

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

            {staff.phone ? (

              <a
                href={`tel:${staff.phone}`}
                className="hover:underline"
              >
                {staff.phone}
              </a>

            ) : (

              <p>Not provided</p>

            )}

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

      {/* Real Delivery History */}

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

                    No delivery records available.

                  </td>

                </tr>

              ) : (

                staff.deliveries.map((order) => (

                  <tr
                    key={order.deliveryId || order.id}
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

                      <DeliveryStatusBadge
                        status={
                          order.orderStatus === 'cancelled' &&
                          order.status !== 'delivered'
                            ? 'cancelled'
                            : order.status
                        }
                      />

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

// =========================================
// MAIN DELIVERY STAFF COMPONENT
// =========================================

function DeliveryStaff() {

  // Real Supabase records

  const [databaseStaff, setDatabaseStaff] =
    useState([])

  const [deliveryAreas, setDeliveryAreas] =
    useState([])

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

  const [loadingStaff, setLoadingStaff] =
    useState(true)

  const [staffLoadError, setStaffLoadError] =
    useState('')

    const [statusUpdatingId, setStatusUpdatingId] =
  useState(null)

const statusUpdateRef = useRef(false)

  const [refreshKey, setRefreshKey] =
    useState(0)

  // =========================================
  // LOAD STAFF AND REAL DELIVERY AREAS
  // =========================================

  useEffect(() => {

    let cancelled = false

    async function loadData() {

      setLoadingStaff(true)
      setStaffLoadError('')

      try {

        const [staffRecords, areaRecords] =
          await Promise.all([

            deliveryStaffService.listStaff(),

            deliveryAreaService.listDeliveryAreas(),

          ])

        if (!cancelled) {

          setDatabaseStaff(staffRecords)

          setDeliveryAreas(areaRecords)

        }

      } catch (error) {

        if (!cancelled) {

          setStaffLoadError(
            error instanceof Error
              ? error.message
              : 'Unable to load delivery staff.'
          )

        }

      } finally {

        if (!cancelled) {
          setLoadingStaff(false)
        }

      }

    }

    loadData()

    return () => {
      cancelled = true
    }

  }, [refreshKey])

  // =========================================
  // REFRESH STAFF
  // =========================================

  function refreshStaff() {

    setModal(null)

    setRefreshKey(
      (previous) => previous + 1
    )

  }

  // =========================================
  // OPEN STAFF FORM
  // =========================================

  function openStaffForm(nextModal) {

    setMessage('')

    setModal(nextModal)

  }

  // =========================================
  // UPDATE STAFF STATE
  // =========================================

  function mergeStaff(staffId, changes) {

    setDatabaseStaff((previous) =>
      previous.map((staff) =>
        staff.id === staffId

          ? {
              ...staff,
              ...changes,
            }

          : staff
      )
    )

  }

  // =========================================
  // PREPARE REAL STAFF RECORDS
  // =========================================

  const currentStaff = databaseStaff.map((profile) => {

    // Actual assigned area IDs from Supabase

    const areaIds = profile.areaIds || []

    const assignedAreas = areaIds.map((id) => {

      const area = deliveryAreas.find(
        (item) => item.id === id
      )

      return formatPreferredArea(area, id)

    })

    return {

      id: profile.id,

      name: profile.full_name || profile.email,

      email: profile.email,

      phone: profile.phone || '',

      image: profile.avatar_url || '',

      status: profile.is_active
        ? 'active'
        : 'inactive',

      // Real availability from Supabase

      availability:
        profile.availability ?? null,

      // Real preferred delivery areas

      areaIds,

      area:
        assignedAreas.join(', ') ||
        'Not assigned',

      joinedAt: profile.created_at,

      accountCreated: true,

      // Real delivery history

      deliveries:
        profile.deliveries || [],

    }

  })

  const selectedStaff = currentStaff.find(
    (staff) => staff.id === modal?.id
  )

  // =========================================
  // STATISTICS CARDS
  // =========================================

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
        (staff) =>
          staff.status === 'inactive'
      ).length,

      Icon: UserX,
    },

  ]

  // =========================================
  // SEARCH AND FILTER
  // =========================================

  const filteredStaff = currentStaff.filter(
    (staff) => {

      const query =
        search.trim().toLowerCase()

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

    }
  )

  function clearFilters() {

    setSearch('')

    setStatusFilter('all')

    setAvailabilityFilter('all')

  }

  // =========================================
  // RELOAD SAVED PREFERENCES
  // =========================================

  async function reloadPreferences(staffId) {

    try {

      const preferences =
        await deliveryStaffService.getStaffPreferences(
          staffId
        )

      mergeStaff(staffId, preferences)

      return true

    } catch {

      return false

    }

  }

  // =========================================
  // SAVE STAFF INFORMATION AND PREFERENCES
  // =========================================

  async function saveStaff(form, temporaryPassword) {

    const currentModal = modal

    // =========================================
    // EDIT EXISTING STAFF
    // =========================================

    if (currentModal?.type === 'edit') {

      if (!selectedStaff) {
        return 'Delivery staff member not found.'
      }

      const staffId = selectedStaff.id

      let profileSaved = false
      let uploadedAvatarUrl = null
      const previousAvatarUrl = selectedStaff.image || ''

      try {
        let nextAvatarUrl = undefined

        if (form.imageFile) {
          const uploaded =
            await deliveryStaffService.uploadStaffAvatar(
              form.imageFile
            )
          uploadedAvatarUrl = uploaded.publicUrl
          nextAvatarUrl = uploaded.publicUrl
        } else if (form.removeAvatar) {
          nextAvatarUrl = null
        }

        // Update main profile

        const updatedStaff =
          await deliveryStaffService.updateStaff(
            staffId,
            {
              fullName: form.name,
              phone: form.phone,
              avatarUrl: nextAvatarUrl,
            }
          )

        mergeStaff(staffId, updatedStaff)

        profileSaved = true

        // Clean up replaced or removed Storage avatar best-effort
        if (
          previousAvatarUrl &&
          (uploadedAvatarUrl || form.removeAvatar) &&
          previousAvatarUrl !== uploadedAvatarUrl
        ) {
          deliveryStaffService
            .deleteStaffAvatarByUrl(previousAvatarUrl)
            .catch(() => {})
        }

        // Save preferred areas and availability

        const preferences =
          await deliveryStaffService.saveStaffPreferences(
            staffId,
            {
              availability: form.availability,
              areaIds: form.areaIds,
            }
          )

        mergeStaff(staffId, preferences)

        setMessage(
          'Delivery staff information and preferences updated successfully.'
        )

        setModal((current) =>
          current === currentModal
            ? null
            : current
        )

        return null

      } catch (error) {

        const message =
          error instanceof Error
            ? error.message
            : 'Unable to update delivery staff.'

        if (profileSaved) {

          const preferencesReloaded =
            await reloadPreferences(staffId)

          return (
            `Staff information was saved, but preferences could not be fully saved. ${
              preferencesReloaded
                ? 'The latest saved preferences have been loaded in the staff list.'
                : 'Refresh the page to check the saved preferences.'
            } ${message}`
          )

        }

        return message

      }

    }

    // =========================================
    // ADD NEW STAFF ACCOUNT
    // =========================================

    if (currentModal?.type !== 'add') {
      return 'Invalid staff operation.'
    }

    let createdStaff

    try {

      // Create real login account

      createdStaff =
        await deliveryStaffService.createStaff({

          fullName: form.name,

          email: form.email,

          phone: form.phone,

          password: temporaryPassword,

        })

      if (!createdStaff?.id) {
        throw new Error(
          'Account response did not contain a staff ID. Check the staff list before retrying.'
        )
      }

    } catch (error) {

      return error instanceof Error
        ? error.message
        : 'Unable to create delivery staff account.'

    }

    // Add the newly created account immediately

    setDatabaseStaff((previous) => [

      {
        ...createdStaff,

        created_at:
          createdStaff.created_at ||
          new Date().toISOString(),

        availability: null,

        areaIds: [],

        deliveries: [],
      },

      ...previous.filter(
        (staff) => staff.id !== createdStaff.id
      ),

    ])

    // Upload optional profile photo to Supabase Storage & save to profiles.avatar_url

    if (form.imageFile) {
      try {
        const uploaded =
          await deliveryStaffService.uploadStaffAvatar(
            form.imageFile
          )
        const withAvatar =
          await deliveryStaffService.updateStaff(
            createdStaff.id,
            {
              fullName: form.name,
              phone: form.phone,
              avatarUrl: uploaded.publicUrl,
            }
          )
        mergeStaff(createdStaff.id, withAvatar)
      } catch {
        // Account was already created; allow preferences save to continue
      }
    }

    // Save the new staff preferences separately

    try {

      const preferences =
        await deliveryStaffService.saveStaffPreferences(
          createdStaff.id,
          {
            availability: form.availability,
            areaIds: form.areaIds,
          }
        )

      mergeStaff(
        createdStaff.id,
        preferences
      )

      setMessage(
        'Delivery staff account created successfully. Delivery areas and availability have been saved.'
      )

    } catch (error) {

      const preferencesReloaded =
        await reloadPreferences(createdStaff.id)

      const reason = error instanceof Error
        ? error.message
        : 'Unable to save staff preferences.'

      // Keep the real account instead of trying to create it again

      setMessage(
        `The login account was created, but preferences could not be fully saved. ${
          preferencesReloaded
            ? 'Open Edit Staff to configure the remaining preferences.'
            : 'Refresh the page, then open Edit Staff to configure preferences.'
        } ${reason}`
      )

    }

    setModal((current) =>
      current === currentModal
        ? null
        : current
    )

    return null

  }

  // =========================================
  // ACTIVATION AND DEACTIVATION
  // =========================================

  // =========================================
// ACTIVATE OR DEACTIVATE REAL STAFF
// =========================================

async function toggleStatus(staff) {

  if (!staff || statusUpdateRef.current) {
    return
  }

  const nextActive =
    staff.status !== 'active'

  const action = nextActive
    ? 'reactivate'
    : 'deactivate'

  // Check unfinished deliveries

  if (
    !nextActive &&
    assignedOrders(staff).length > 0
  ) {

    setMessage(
      'Cannot deactivate this staff member. Reassign or complete unfinished deliveries first.'
    )

    return

  }

  // Request confirmation

  const confirmed = window.confirm(
    `Are you sure you want to ${action} ${staff.name}?`
  )

  if (!confirmed) {
    return
  }

  statusUpdateRef.current = true

  setStatusUpdatingId(staff.id)

  setMessage('')

  try {

    const updatedStaff =
      await deliveryStaffService.setStaffActive(
        staff.id,
        nextActive
      )

    mergeStaff(
      staff.id,
      updatedStaff
    )

    setMessage(

      nextActive

        ? `${staff.name}'s account has been reactivated successfully.`

        : `${staff.name}'s account has been deactivated successfully.`

    )

  } catch (error) {

    setMessage(

      error instanceof Error

        ? error.message

        : 'Unable to update staff account status.'

    )

  } finally {

    statusUpdateRef.current = false

    setStatusUpdatingId(null)

  }

}

  // =========================================
  // REMOVE STAFF
  // =========================================

  function removeStaff() {

    setMessage(
      'Removal of real staff accounts will be connected later.'
    )

  }

  // =========================================
  // LOADING STATE
  // =========================================

  if (loadingStaff) {

    return (

      <div className="rounded-xl border border-light-green bg-cream p-10 text-center text-primary-green">

        <RefreshCw
          size={28}
          className="mx-auto mb-3 animate-spin"
        />

        Loading delivery staff...

      </div>

    )

  }

  // =========================================
  // ERROR STATE
  // =========================================

  if (staffLoadError) {

    return (

      <div className="space-y-4 rounded-xl border border-light-green bg-cream p-6">

        <p className="text-red-700">
          {staffLoadError}
        </p>

        <button
          type="button"
          onClick={refreshStaff}
          className={primaryButton}
        >
          Try Again
        </button>

      </div>

    )

  }

  // =========================================
  // MAIN PAGE
  // =========================================

  return (

    <div className="space-y-6 text-primary-green">

      {/* Page Header */}

      <div className="flex flex-wrap items-center justify-between gap-4">

        <div>

          <h1 className="text-3xl font-bold">
            Delivery Staff
          </h1>

          <p className="mt-2 text-secondary-green">
            Manage delivery staff accounts, preferred areas,
            availability and delivery history.
          </p>

        </div>

        <div className="flex flex-wrap gap-3">

          <button
            type="button"
            onClick={refreshStaff}
            className="inline-flex items-center gap-2 rounded-lg border border-light-green bg-cream px-4 py-3 hover:bg-beige"
          >

            <RefreshCw size={19} />

            Refresh

          </button>

          <button
            type="button"
            onClick={() =>
              openStaffForm({ type: 'add' })
            }
            className={primaryButton}
          >

            <Plus size={22} />

            Add Staff

          </button>

        </div>

      </div>

      {/* Success or Information Message */}

      {message && (

        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-lg border border-light-green bg-cream p-4"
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

      {/* Staff Table */}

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

              <option value="not_configured">
                Not Configured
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

        {/* Staff Listing */}

        <div className="overflow-x-auto">

          <table className="w-full whitespace-nowrap text-left text-sm">

            <thead className="bg-light-green">

              <tr>
                <th className="p-4">Staff ID</th>
                <th className="p-4">Staff Name</th>
                <th className="p-4">Contact</th>
                <th className="p-4">Preferred Areas</th>
                <th className="p-4">Assigned</th>
                <th className="p-4">Completed</th>
                <th className="p-4">Availability</th>
                <th className="p-4">Status</th>
                <th className="p-4">Actions</th>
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

                        {staff.phone ? (

                          <a
                            href={`tel:${staff.phone}`}
                            className="hover:underline"
                          >
                            {staff.phone}
                          </a>

                        ) : (

                          'Not provided'

                        )}

                      </div>

                    </td>

                    {/* Real Preferred Areas */}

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

                    {/* Assigned Orders */}

                    <td className="p-4">

                      {assignedOrders(staff).length}

                    </td>

                    {/* Completed Deliveries */}

                    <td className="p-4">

                      {completedOrders(staff).length}

                    </td>

                    {/* Real Availability */}

                    <td className="p-4">

                      <AvailabilityBadge
                        value={getAvailability(staff)}
                      />

                    </td>

                    {/* Account Status */}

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
                            openStaffForm({
                              type: 'edit',
                              id: staff.id,
                            })
                          }
                          className="rounded-lg bg-light-green p-2 hover:bg-secondary-green hover:text-white"
                        >

                          <Pencil size={18} />

                        </button>

                        {/* Activate or Deactivate */}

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
                          onClick={() => toggleStatus(staff)}
                          disabled={statusUpdatingId !== null}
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
                          onClick={removeStaff}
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

        <div className="mt-5 text-sm text-secondary-green">

          Showing {filteredStaff.length} of{' '}
          {currentStaff.length} staff members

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