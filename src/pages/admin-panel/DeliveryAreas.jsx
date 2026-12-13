
import { useState, useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'

import {
  MapPin,
  Layers,
  CircleCheck,
  CircleX,
  Search,
  Plus,
  Pencil,
  Power,
  X,
} from 'lucide-react'

import {
  DELIVERY_ZONES,
  loadDeliveryAreas,
  saveDeliveryAreas,
  getZoneName,
  
} from '../../data/deliveryAreas.js'

const inputStyle =
  'w-full rounded-lg border border-light-green bg-cream px-4 py-3 outline-none focus:border-primary-green'

const primaryButton =
  'inline-flex items-center justify-center gap-2 rounded-lg bg-primary-green px-5 py-3 font-medium text-white hover:bg-secondary-green cursor-pointer'

const secondaryButton =
  'rounded-lg border border-light-green px-5 py-3 hover:bg-beige cursor-pointer'

const emptyForm = {
  zone: '',
  district: '',
  settlementType: 'town',
  townVillage: '',
  locality: '',
  pincode: '',
  deliveryCharge: '',
  active: true,
}

function money(amount) {
  return Number(amount).toLocaleString('en-IN', {
    style: 'currency',
    currency: 'INR',
  })
}

// Status Badge
function StatusBadge({ active }) {
  return (
    <span
      className={`rounded-full px-3 py-1 text-xs font-medium ${
        active
          ? 'bg-green-100 text-green-800'
          : 'bg-red-100 text-red-800'
      }`}
    >
      {active ? 'Active' : 'Inactive'}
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
      if (dialog?.open) dialog.close()
    }
  }, [])

  return createPortal(
    <dialog
      ref={dialogRef}
      aria-labelledby="area-modal-title"
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      className="fixed inset-0 m-auto max-h-[90vh] w-[calc(100%_-_2rem)] max-w-2xl overflow-y-auto rounded-2xl border border-light-green bg-cream p-0 text-primary-green shadow-xl backdrop:bg-black/40"
    >

      <div className="sticky top-0 z-10 flex items-center justify-between border-b border-light-green bg-cream p-6">

        <h2
          id="area-modal-title"
          className="text-2xl font-bold"
        >
          {title}
        </h2>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close dialog"
          className="cursor-pointer rounded-lg p-2 hover:bg-light-green"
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

// Add and Edit Delivery Area
function AreaForm({ area, onSave, onClose }) {

  const [form, setForm] = useState(
    area
      ? {
          ...area,
          deliveryCharge: String(area.deliveryCharge),
        }
      : emptyForm
  )

  const [error, setError] = useState('')

  const selectedZone = DELIVERY_ZONES.find(
    (zone) => zone.id === form.zone
  )

  // Update Form
  function updateField(event) {

    const { name, value } = event.target

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }))
  }

  // Change Delivery Zone
  function changeZone(event) {

    setForm((previous) => ({
      ...previous,
      zone: event.target.value,
      district: '',
    }))
  }

  // Save Area
  function handleSubmit(event) {

    event.preventDefault()

    setError('')

    const deliveryCharge = Number(form.deliveryCharge)

    const cleanedForm = {
      zone: form.zone,
      district: form.district,
      settlementType: form.settlementType,
      townVillage: form.townVillage.trim(),
      locality: form.locality.trim(),
      pincode: form.pincode.trim(),
      deliveryCharge,
      active: form.active,
    }

    if (
      !cleanedForm.zone ||
      !cleanedForm.district ||
      !cleanedForm.townVillage
    ) {
      setError('Please complete all required fields.')
      return
    }

    if (
      !selectedZone?.districts.includes(
        cleanedForm.district
      )
    ) {
      setError('Please select a valid district.')
      return
    }

    if (!/^[1-9]\d{5}$/.test(cleanedForm.pincode)) {
      setError('PIN code must contain six valid digits.')
      return
    }

    if (
      form.deliveryCharge.trim() === '' ||
      !Number.isFinite(deliveryCharge) ||
      deliveryCharge < 0
    ) {
      setError('Please enter a valid delivery charge.')
      return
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

      {error && (
        <div
          role="alert"
          className="rounded-lg bg-red-100 p-3 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      {/* State */}
      <Field label="State" id="area-state">

        <input
          id="area-state"
          value="Meghalaya"
          readOnly
          className={`${inputStyle} bg-beige`}
        />

      </Field>

      {/* Zone */}
      <Field
        label="Delivery Zone *"
        id="area-zone"
      >

        <select
          id="area-zone"
          name="zone"
          value={form.zone}
          onChange={changeZone}
          required
          className={inputStyle}
        >

          <option value="">
            Select Delivery Zone
          </option>

          {DELIVERY_ZONES.map((zone) => (
            <option
              key={zone.id}
              value={zone.id}
            >
              {zone.name} — {zone.hub}
            </option>
          ))}

        </select>

      </Field>

      {/* District */}
      <Field
        label="District *"
        id="area-district"
      >

        <select
          id="area-district"
          name="district"
          value={form.district}
          onChange={updateField}
          disabled={!selectedZone}
          required
          className={inputStyle}
        >

          <option value="">
            Select District
          </option>

          {selectedZone?.districts.map((district) => (
            <option
              key={district}
              value={district}
            >
              {district}
            </option>
          ))}

        </select>

      </Field>

      {/* Settlement Type */}
      <Field
        label="Settlement Type *"
        id="settlement-type"
      >

        <select
          id="settlement-type"
          name="settlementType"
          value={form.settlementType}
          onChange={updateField}
          className={inputStyle}
        >
          <option value="town">City / Town</option>
          <option value="village">Village</option>
        </select>

      </Field>

      {/* Town or Village */}
      <Field
        label="Town / Village Name *"
        id="town-village"
      >

        <input
          id="town-village"
          type="text"
          name="townVillage"
          value={form.townVillage}
          onChange={updateField}
          placeholder="Enter town or village name"
          maxLength={100}
          required
          className={inputStyle}
        />

      </Field>

      {/* Locality */}
      <Field
        label="Locality / Neighbourhood"
        id="area-locality"
      >

        <input
          id="area-locality"
          type="text"
          name="locality"
          value={form.locality}
          onChange={updateField}
          placeholder="Enter locality name"
          maxLength={100}
          className={inputStyle}
        />

      </Field>

      <div className="grid gap-4 sm:grid-cols-2">

        {/* PIN Code */}
        <Field
          label="PIN Code *"
          id="area-pincode"
        >

          <input
            id="area-pincode"
            type="text"
            inputMode="numeric"
            name="pincode"
            value={form.pincode}
            onChange={updateField}
            placeholder="Enter six digits"
            maxLength={6}
            pattern="[1-9][0-9]{5}"
            required
            className={inputStyle}
          />

        </Field>

        {/* Delivery Charge */}
        <Field
          label="Delivery Charge (₹) *"
          id="area-charge"
        >

          <input
            id="area-charge"
            type="number"
            name="deliveryCharge"
            value={form.deliveryCharge}
            onChange={updateField}
            placeholder="0.00"
            min={0}
            step="0.01"
            required
            className={inputStyle}
          />

        </Field>

      </div>

      {/* Active Area */}
      <label className="flex cursor-pointer items-center gap-3 rounded-lg border border-light-green p-4">

        <input
          type="checkbox"
          checked={form.active}
          onChange={(event) =>
            setForm((previous) => ({
              ...previous,
              active: event.target.checked,
            }))
          }
          className="h-5 w-5 accent-green-800"
        />

        <div>
          <p className="font-medium">
            Active Delivery Area
          </p>

          <p className="text-sm text-secondary-green">
            Enable delivery to this location.
          </p>
        </div>

      </label>

      {/* Form Buttons */}
      <div className="flex justify-end gap-3 border-t border-light-green pt-5">

        <button
          type="button"
          onClick={onClose}
          className={secondaryButton}
        >
          Cancel
        </button>

        <button
          type="submit"
          className={primaryButton}
        >
          {area ? 'Save Changes' : 'Add Delivery Area'}
        </button>

      </div>

    </form>
  )
}

// Main Settings Component
function DeliveryAreas() {

  const [areas, setAreas] = useState(loadDeliveryAreas)

  const [search, setSearch] = useState('')
  const [zoneFilter, setZoneFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState('all')

  const [modal, setModal] = useState(null)
  const [message, setMessage] = useState('')

  const selectedArea = areas.find(
    (area) => area.id === modal?.id
  )

  // Statistics
  const statistics = [
    {
      title: 'Delivery Zones',
      count: DELIVERY_ZONES.length,
      Icon: Layers,
    },
    {
      title: 'Total Areas',
      count: areas.length,
      Icon: MapPin,
    },
    {
      title: 'Active Areas',
      count: areas.filter(
        (area) => area.active
      ).length,
      Icon: CircleCheck,
    },
    {
      title: 'Inactive Areas',
      count: areas.filter(
        (area) => !area.active
      ).length,
      Icon: CircleX,
    },
  ]

  // Save Changes to Local Storage
  function commitAreas(updatedAreas, successMessage) {
    try {
      saveDeliveryAreas(updatedAreas)
      setAreas(updatedAreas)
      setMessage(successMessage)
      return null
    } catch {
      return 'Unable to save delivery areas in this browser.'
    }
  }

  // Add or Edit Delivery Area
  function saveArea(form) {

    const duplicate = areas.some((area) =>
      area.id !== selectedArea?.id &&
      area.zone === form.zone &&
      area.district === form.district &&
      area.townVillage.toLowerCase() ===
        form.townVillage.toLowerCase() &&
      area.locality.toLowerCase() ===
        form.locality.toLowerCase() &&
      area.pincode === form.pincode
    )

    if (duplicate) {
      return 'This delivery area already exists.'
    }

    let updatedAreas
    let successMessage

    if (modal.type === 'edit' && selectedArea) {

      updatedAreas = areas.map((area) =>
        area.id === selectedArea.id
          ? { ...area, ...form }
          : area
      )

      successMessage = 'Delivery area updated.'

    } else {

      const nextNumber =
        Math.max(
          1000,
          ...areas.map((area) =>
            Number(area.id.split('-')[1])
          )
        ) + 1

      const newArea = {
        id: `AREA-${nextNumber}`,
        ...form,
      }

      updatedAreas = [...areas, newArea]

      successMessage = 'Delivery area added successfully.'
    }

    const error = commitAreas(
      updatedAreas,
      successMessage
    )

    if (error) return error

    setModal(null)

    return null
  }

  // Activate or Deactivate Delivery Area
  function toggleArea(area) {

    const action = area.active
      ? 'deactivate'
      : 'activate'

    const confirmed = window.confirm(
      `Are you sure you want to ${action} ${area.locality || area.townVillage}?`
    )

    if (!confirmed) return

    const updatedAreas = areas.map((item) =>
      item.id === area.id
        ? {
            ...item,
            active: !item.active,
          }
        : item
    )

    const error = commitAreas(
      updatedAreas,
      area.active
        ? 'Delivery area deactivated.'
        : 'Delivery area activated.'
    )

    if (error) {
      setMessage(error)
    }
  }

  // Search and Filters
  const filteredAreas = areas.filter((area) => {

    const query = search.trim().toLowerCase()

    const matchesSearch = [
      getZoneName(area.zone),
      area.district,
      area.townVillage,
      area.locality,
      area.pincode,
    ].some((value) =>
      value.toLowerCase().includes(query)
    )

    const matchesZone =
      zoneFilter === 'all' ||
      area.zone === zoneFilter

    const matchesStatus =
      statusFilter === 'all' ||
      (statusFilter === 'active' && area.active) ||
      (statusFilter === 'inactive' && !area.active)

    return (
      matchesSearch &&
      matchesZone &&
      matchesStatus
    )
  })

  // Clear Filters
  function clearFilters() {
    setSearch('')
    setZoneFilter('all')
    setStatusFilter('all')
  }

  return (
    <div className="space-y-6 text-primary-green">

      {/* Main Header */}


      {/* Delivery Area Heading */}
      <div className="flex flex-wrap items-center justify-between gap-4">

        <div>

          <h2 className="text-2xl font-bold">
            Delivery Areas
          </h2>

          <p className="mt-1 text-secondary-green">
            Manage serviceable locations across Meghalaya.
          </p>

        </div>

        <button
          type="button"
          onClick={() => setModal({ type: 'add' })}
          className={primaryButton}
        >
          <Plus size={22} />
          Add Delivery Area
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
            className="cursor-pointer"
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
            className="flex items-center justify-between rounded-xl border border-light-green bg-cream p-5"
          >

            <div>
              <p className="text-sm text-secondary-green">
                {title}
              </p>

              <h3 className="mt-2 text-3xl font-bold">
                {count}
              </h3>
            </div>

            <div className="rounded-xl bg-light-green p-3">
              <Icon size={26} />
            </div>

          </div>

        ))}

      </div>

      {/* Regional Delivery Zones */}
      <div className="grid gap-4 md:grid-cols-3">

        {DELIVERY_ZONES.map((zone) => {

          const zoneAreas = areas.filter(
            (area) => area.zone === zone.id
          )

          return (
            <div
              key={zone.id}
              className="rounded-xl border border-light-green bg-cream p-5"
            >

              <div className="mb-3 flex items-center gap-3">

                <div className="rounded-lg bg-light-green p-3">
                  <MapPin size={23} />
                </div>

                <div>

                  <h3 className="text-lg font-bold">
                    {zone.name}
                  </h3>

                  <p className="text-sm text-secondary-green">
                    {zone.hub} Hub
                  </p>

                </div>

              </div>

              <p className="text-sm">
                Total Areas: {zoneAreas.length}
              </p>

              <p className="mt-1 text-sm text-secondary-green">
                Active Areas:{' '}
                {zoneAreas.filter(
                  (area) => area.active
                ).length}
              </p>

              <button
                type="button"
                onClick={() => setZoneFilter(zone.id)}
                className="mt-4 cursor-pointer text-sm font-semibold text-primary-green underline"
              >
                View Delivery Areas
              </button>

            </div>
          )
        })}

      </div>

      {/* Delivery Area Table */}
      <div className="rounded-xl border border-light-green bg-cream p-5">

        {/* Search and Filters */}
        <div className="mb-6 flex flex-wrap items-end gap-4">

          <div className="min-w-[200px] flex-1">

            <label
              htmlFor="search-area"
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
                id="search-area"
                value={search}
                onChange={(event) =>
                  setSearch(event.target.value)
                }
                placeholder="Search area, district or PIN code..."
                className={`${inputStyle} pl-10`}
              />

            </div>

          </div>

          {/* Zone Filter */}
          <Field
            label="Delivery Zone"
            id="zone-filter"
          >

            <select
              id="zone-filter"
              value={zoneFilter}
              onChange={(event) =>
                setZoneFilter(event.target.value)
              }
              className={inputStyle}
            >

              <option value="all">All Zones</option>

              {DELIVERY_ZONES.map((zone) => (
                <option
                  key={zone.id}
                  value={zone.id}
                >
                  {zone.name}
                </option>
              ))}

            </select>

          </Field>

          {/* Status Filter */}
          <Field
            label="Status"
            id="status-filter"
          >

            <select
              id="status-filter"
              value={statusFilter}
              onChange={(event) =>
                setStatusFilter(event.target.value)
              }
              className={inputStyle}
            >
              <option value="all">All Status</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>

          </Field>

          <button
            type="button"
            onClick={clearFilters}
            className={secondaryButton}
          >
            Clear Filters
          </button>

        </div>

        {/* Table */}
        <div className="overflow-x-auto">

          <table className="w-full whitespace-nowrap text-left text-sm">

            <thead className="bg-light-green">

              <tr>
                <th className="p-4">Zone</th>
                <th className="p-4">District</th>
                <th className="p-4">Town / Village</th>
                <th className="p-4">Locality</th>
                <th className="p-4">PIN Code</th>
                <th className="p-4">Delivery Charge</th>
                <th className="p-4">Status</th>
                <th className="p-4">Actions</th>
              </tr>

            </thead>

            <tbody>

              {filteredAreas.length === 0 ? (

                <tr>

                  <td
                    colSpan={8}
                    className="py-16 text-center text-secondary-green"
                  >

                    <MapPin
                      size={42}
                      className="mx-auto mb-3"
                    />

                    <p className="text-lg font-semibold">
                      No delivery areas found
                    </p>

                    <p className="mt-2 text-sm">
                      Add a new area or change your filters.
                    </p>

                  </td>

                </tr>

              ) : (

                filteredAreas.map((area) => (

                  <tr
                    key={area.id}
                    className="border-b border-light-green hover:bg-beige"
                  >

                    <td className="p-4 font-medium">
                      {getZoneName(area.zone)}
                    </td>

                    <td className="p-4">
                      {area.district}
                    </td>

                    <td className="p-4">

                      <p className="font-medium">
                        {area.townVillage}
                      </p>

                      <p className="text-xs capitalize text-secondary-green">
                        {area.settlementType}
                      </p>

                    </td>

                    <td className="p-4">
                      {area.locality || '—'}
                    </td>

                    <td className="p-4 font-medium">
                      {area.pincode}
                    </td>

                    <td className="p-4 font-semibold">
                      {money(area.deliveryCharge)}
                    </td>

                    <td className="p-4">

                      <StatusBadge active={area.active} />

                    </td>

                    {/* Actions */}
                    <td className="p-4">

                      <div className="flex items-center gap-2">

                        {/* Edit */}
                        <button
                          type="button"
                          title="Edit Delivery Area"
                          aria-label={`Edit ${area.townVillage}`}
                          onClick={() =>
                            setModal({
                              type: 'edit',
                              id: area.id,
                            })
                          }
                          className="cursor-pointer rounded-lg bg-light-green p-2 hover:bg-secondary-green hover:text-white"
                        >
                          <Pencil size={18} />
                        </button>

                        {/* Activate / Deactivate */}
                        <button
                          type="button"
                          title={
                            area.active
                              ? 'Deactivate Area'
                              : 'Activate Area'
                          }
                          aria-label={
                            area.active
                              ? `Deactivate ${area.townVillage}`
                              : `Activate ${area.townVillage}`
                          }
                          onClick={() => toggleArea(area)}
                          className={`cursor-pointer rounded-lg p-2 ${
                            area.active
                              ? 'bg-red-100 text-red-700 hover:bg-red-200'
                              : 'bg-green-100 text-green-700 hover:bg-green-200'
                          }`}
                        >
                          <Power size={18} />
                        </button>

                      </div>

                    </td>

                  </tr>

                ))

              )}

            </tbody>

          </table>

        </div>

        <p className="mt-5 text-sm text-secondary-green">
          Showing {filteredAreas.length} of {areas.length} delivery areas
        </p>

      </div>

      {/* Add or Edit Modal */}
      {modal && (

        <Modal
          title={
            modal.type === 'edit'
              ? 'Edit Delivery Area'
              : 'Add Delivery Area'
          }
          onClose={() => setModal(null)}
        >

          <AreaForm
            key={selectedArea?.id || 'new'}
            area={selectedArea}
            onSave={saveArea}
            onClose={() => setModal(null)}
          />

        </Modal>

      )}

    </div>
  )
}

export default DeliveryAreas
