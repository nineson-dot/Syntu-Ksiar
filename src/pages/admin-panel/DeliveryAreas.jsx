import { useState, useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'

import {
  MapPin,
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
  DELIVERY_DISTRICTS,
  loadDeliveryAreas,
  saveDeliveryAreas,
  getPincodeDeliveryAreas,
  getDeliveryZoneByDistrict,
  getZoneName,
  normalizeDistrict,
  isValidPincode,
} from '../../data/deliveryAreas.js'

// =========================================
// COMMON STYLES
// =========================================

const inputStyle =
  'w-full rounded-lg border border-light-green bg-cream px-4 py-3 outline-none focus:border-primary-green'

const primaryButton =
  'inline-flex items-center justify-center gap-2 rounded-lg bg-primary-green px-5 py-3 font-medium text-white hover:bg-secondary-green transition cursor-pointer'

const secondaryButton =
  'rounded-lg border border-light-green px-5 py-3 hover:bg-beige transition cursor-pointer'

// Format Currency

function money(amount) {
  if (
    amount == null ||
    String(amount).trim() === '' ||
    !Number.isFinite(Number(amount))
  ) {
    return '—'
  }

  return Number(amount).toLocaleString('en-IN', {
    style: 'currency',
    currency: 'INR',
  })
}

// =========================================
// STATUS BADGE
// =========================================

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

// =========================================
// REUSABLE FORM FIELD
// =========================================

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

// =========================================
// REUSABLE MODAL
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
      aria-labelledby="delivery-area-title"
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      className="fixed inset-0 m-auto max-h-[90vh] w-[calc(100%_-_2rem)] max-w-xl overflow-y-auto rounded-2xl border border-light-green bg-cream p-0 text-primary-green shadow-xl backdrop:bg-black/40"
    >
      {/* Modal Header */}

      <div className="sticky top-0 z-10 flex items-center justify-between border-b border-light-green bg-cream p-6">
        <h2
          id="delivery-area-title"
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

      {/* Modal Content */}

      <div className="p-6">
        {children}
      </div>
    </dialog>,

    document.body
  )
}

// =========================================
// ADD / EDIT DELIVERY AREA FORM
// =========================================

function AreaForm({ area, onSave, onClose }) {
  const [form, setForm] = useState({
    district: area?.district || '',

    hub: area?.hub || area?.townVillage || '',

    pincode: area?.pincode || '',

    deliveryCharge:
      area?.deliveryCharge == null
        ? ''
        : String(area.deliveryCharge),

    active: area?.active === true,
  })

  const [error, setError] = useState('')

  // Automatically Determine Delivery Zone

  const selectedZone =
    getDeliveryZoneByDistrict(form.district)

  // Update Form Field

  function updateField(event) {
    const { name, value } = event.target

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }))
  }

  // Handle Save

  function handleSubmit(event) {
    event.preventDefault()

    setError('')

    const hub = form.hub.trim()

    const pincode = form.pincode.trim()

    const charge = Number(form.deliveryCharge)

    // Validate District

    if (!selectedZone) {
      setError('Please select a valid district.')
      return
    }

    // Validate Delivery Hub

    if (!hub) {
      setError('Please enter a delivery hub.')
      return
    }

    // Validate PIN Code

    if (!isValidPincode(pincode)) {
      setError('Please enter a valid six-digit PIN code.')
      return
    }

    // Validate Delivery Charge

    if (
      form.deliveryCharge.trim() === '' ||
      !Number.isFinite(charge) ||
      charge < 0
    ) {
      setError('Please enter a valid delivery charge.')
      return
    }

    const saveError = onSave({
      zone: selectedZone.id,
      district: form.district,
      hub,
      pincode,
      deliveryCharge: charge,
      active: form.active,
    })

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
          required
          className={inputStyle}
        >
          <option value="">
            Select District
          </option>

          {DELIVERY_DISTRICTS.map((district) => (
            <option
              key={district.district}
              value={district.district}
            >
              {district.district}
            </option>
          ))}
        </select>

        {/* Automatic Delivery Zone */}

        {selectedZone && (
          <p className="mt-2 text-sm text-secondary-green">
            Delivery Zone: {selectedZone.name}
          </p>
        )}
      </Field>

      {/* Delivery Hub */}

      <Field
        label="Delivery Hub *"
        id="area-hub"
      >
        <input
          id="area-hub"
          type="text"
          name="hub"
          value={form.hub}
          onChange={updateField}
          placeholder="Enter delivery hub"
          maxLength={100}
          required
          className={inputStyle}
        />
      </Field>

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
          placeholder="Enter six-digit PIN code"
          pattern="[1-9][0-9]{5}"
          maxLength={6}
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
          min={0}
          step="0.01"
          placeholder="Enter delivery charge"
          required
          className={inputStyle}
        />
      </Field>

      {/* Active Status */}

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

          <p className="mt-1 text-sm text-secondary-green">
            Enable delivery for this district and PIN code.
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
          {area
            ? 'Save Changes'
            : 'Add Delivery Area'}
        </button>
      </div>
    </form>
  )
}

// =========================================
// MAIN DELIVERY AREAS PAGE
// =========================================

function DeliveryAreas() {
  const [areas, setAreas] =
    useState(loadDeliveryAreas)

  const [search, setSearch] =
    useState('')

  const [statusFilter, setStatusFilter] =
    useState('all')

  const [zoneFilter, setZoneFilter] =
    useState('all')

  const [modal, setModal] =
    useState(null)

  const [message, setMessage] =
    useState('')

  // Get Only PIN-Based Delivery Areas

  const deliveryAreas =
    getPincodeDeliveryAreas(areas)

  // Previously Saved Delivery Records

  const legacyCount =
    areas.length - deliveryAreas.length

  // Selected Area for Editing

  const selectedArea = deliveryAreas.find(
    (area) => area.id === modal?.id
  )

  // =========================================
  // STATISTICS
  // =========================================

  const activeCount = deliveryAreas.filter(
    (area) => area.active === true
  ).length

  const inactiveCount =
    deliveryAreas.length - activeCount

  const statistics = [
    {
      title: 'Total Delivery Areas',
      count: deliveryAreas.length,
      Icon: MapPin,
    },
    {
      title: 'Active Areas',
      count: activeCount,
      Icon: CircleCheck,
    },
    {
      title: 'Inactive Areas',
      count: inactiveCount,
      Icon: CircleX,
    },
  ]

  // =========================================
  // SAVE DATA TO LOCAL STORAGE
  // =========================================

  function commitAreas(
    updatedAreas,
    successMessage
  ) {
    try {
      saveDeliveryAreas(updatedAreas)

      setAreas(updatedAreas)

      setMessage(successMessage)

      return null
    } catch {
      return 'Unable to save delivery areas in this browser.'
    }
  }

  // =========================================
  // ADD OR EDIT DELIVERY AREA
  // =========================================

  function saveArea(form) {
    const latestAreas = loadDeliveryAreas()

    const currentPinAreas =
      getPincodeDeliveryAreas(latestAreas)

    const existingArea =
      modal?.type === 'edit'
        ? currentPinAreas.find(
            (area) => area.id === modal.id
          )
        : null

    // Verify Existing Area

    if (
      modal?.type === 'edit' &&
      !existingArea
    ) {
      return 'This delivery area no longer exists.'
    }

    // Prevent Duplicate District and PIN Code

    const duplicate = currentPinAreas.some(
      (area) =>
        area.id !== existingArea?.id &&
        normalizeDistrict(area.district) ===
          normalizeDistrict(form.district) &&
        String(area.pincode ?? '').trim() ===
          form.pincode
    )

    if (duplicate) {
      return 'This PIN code is already registered for the selected district.'
    }

    // Check Whether District or PIN Code Has Changed

    const coverageChanged =
      Boolean(existingArea) &&
      (
        normalizeDistrict(existingArea.district) !==
          normalizeDistrict(form.district) ||

        String(existingArea.pincode).trim() !==
          form.pincode
      )

    // Preserve Old References

    if (coverageChanged) {
      const confirmed = window.confirm(
        'Changing the district or PIN code will deactivate the old area and create a new delivery area. Existing staff assignments will remain attached to the old area. Continue?'
      )

      if (!confirmed) {
        return 'Changes cancelled.'
      }
    }

    // Generate Delivery Area ID

    const numbers = latestAreas
      .map((area) => {
        const match = String(
          area?.id ?? ''
        ).match(/^AREA-(\d+)$/)

        return match
          ? Number(match[1])
          : 0
      })
      .filter(Number.isSafeInteger)

    const nextNumber =
      Math.max(1000, ...numbers) + 1

    // Prepare Delivery Area

    const newArea = {
      id:
        existingArea && !coverageChanged
          ? existingArea.id
          : `AREA-${nextNumber}`,

      coverageType: 'pincode',

      state: 'Meghalaya',

      zone: form.zone,

      district: form.district,

      hub: form.hub,

      pincode: form.pincode,

      deliveryCharge: form.deliveryCharge,

      active: form.active === true,

      // Compatibility with Existing Modules

      settlementType: 'pincode',

      townVillage: form.hub,

      locality: '',
    }

    let updatedAreas

    let successMessage

    // Add New Area

    if (!existingArea) {
      updatedAreas = [
        ...latestAreas,
        newArea,
      ]

      successMessage =
        'Delivery area added successfully.'

    } else if (coverageChanged) {

      // Keep Previous Area for Existing References

      updatedAreas = [
        ...latestAreas.map((area) =>
          area.id === existingArea.id
            ? {
                ...area,
                active: false,
              }
            : area
        ),
        newArea,
      ]

      successMessage =
        'New delivery coverage saved. Previous area deactivated.'

    } else {

      // Edit Existing Delivery Area

      updatedAreas = latestAreas.map((area) =>
        area.id === existingArea.id
          ? {
              ...area,
              ...newArea,
            }
          : area
      )

      successMessage =
        'Delivery area updated successfully.'
    }

    const error = commitAreas(
      updatedAreas,
      successMessage
    )

    if (error) return error

    setModal(null)

    return null
  }

  // =========================================
  // ACTIVATE / DEACTIVATE AREA
  // =========================================

  function toggleArea(area) {
    const latestAreas = loadDeliveryAreas()

    const currentArea =
      getPincodeDeliveryAreas(latestAreas).find(
        (item) => item.id === area.id
      )

    if (!currentArea) {
      setMessage(
        'This delivery area no longer exists.'
      )

      setAreas(latestAreas)

      return
    }

    const nextActive =
      currentArea.active !== true

    // Validate Area Before Activation

    if (nextActive) {
      const duplicate =
        getPincodeDeliveryAreas(latestAreas).some(
          (item) =>
            item.id !== currentArea.id &&

            normalizeDistrict(item.district) ===
              normalizeDistrict(currentArea.district) &&

            String(item.pincode).trim() ===
              String(currentArea.pincode).trim()
        )

      const zone = getDeliveryZoneByDistrict(
        currentArea.district
      )

      if (
        duplicate ||
        !zone ||
        currentArea.zone !== zone.id ||
        !isValidPincode(currentArea.pincode) ||

        !String(
          currentArea.hub ??
          currentArea.townVillage ??
          ''
        ).trim() ||

        currentArea.deliveryCharge == null ||

        String(
          currentArea.deliveryCharge
        ).trim() === '' ||

        !Number.isFinite(
          Number(currentArea.deliveryCharge)
        ) ||

        Number(currentArea.deliveryCharge) < 0
      ) {
        setMessage(
          'Please correct this delivery area before activating it.'
        )

        return
      }
    }

    const action =
      nextActive
        ? 'activate'
        : 'deactivate'

    const confirmed = window.confirm(
      `Are you sure you want to ${action} delivery for PIN code ${currentArea.pincode}?`
    )

    if (!confirmed) return

    const updatedAreas = latestAreas.map((item) =>
      item.id === currentArea.id
        ? {
            ...item,
            active: nextActive,
          }
        : item
    )

    const error = commitAreas(
      updatedAreas,
      nextActive
        ? 'Delivery area activated.'
        : 'Delivery area deactivated.'
    )

    if (error) {
      setMessage(error)
    }
  }

  // =========================================
  // SEARCH AND FILTERS
  // =========================================

  const filteredAreas = deliveryAreas.filter(
    (area) => {
      const query =
        search.trim().toLowerCase()

      const matchesSearch = [
        area.district,
        area.hub,
        area.townVillage,
        area.pincode,
        getZoneName(area.zone),
      ].some((value) =>
        String(value ?? '')
          .toLowerCase()
          .includes(query)
      )

      // Filter by Delivery Zone

      const matchesZone =
        zoneFilter === 'all' ||
        area.zone === zoneFilter

      // Filter by Status

      const matchesStatus =
        statusFilter === 'all' ||

        (
          statusFilter === 'active' &&
          area.active === true
        ) ||

        (
          statusFilter === 'inactive' &&
          area.active !== true
        )

      return (
        matchesSearch &&
        matchesZone &&
        matchesStatus
      )
    }
  )

  // Clear All Filters

  function clearFilters() {
    setSearch('')

    setStatusFilter('all')

    setZoneFilter('all')
  }

  return (
    <div className="space-y-6 text-primary-green">

      {/* =========================================
          MAIN HEADER
          ========================================= */}

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold">
            Delivery Areas
          </h2>

          <p className="mt-1 text-secondary-green">
            Manage delivery PIN codes, hubs and charges.
          </p>
        </div>

        <button
          type="button"
          onClick={() =>
            setModal({
              type: 'add',
            })
          }
          className={primaryButton}
        >
          <Plus size={20} />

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

      {/* Previous Delivery Coverage Notice */}

      {legacyCount > 0 && (
        <div className="rounded-lg border border-light-green bg-cream p-4 text-sm text-secondary-green">
          Previous delivery records are retained for
          existing references. Register the PIN codes
          you want to serve under the new delivery system.
        </div>
      )}

      {/* =========================================
          STATISTICS CARDS
          ========================================= */}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">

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

      {/* =========================================
          DELIVERY ZONE CARDS
          KHASI / JAINTIA / GARO
          ========================================= */}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">

        {DELIVERY_ZONES.map((zone) => {

          const zoneAreas = deliveryAreas.filter(
            (area) => area.zone === zone.id
          )

          const activeAreas = zoneAreas.filter(
            (area) => area.active === true
          ).length

          const inactiveAreas =
            zoneAreas.length - activeAreas

          const selected =
            zoneFilter === zone.id

          return (

            <div
              key={zone.id}
              className={`rounded-xl border bg-cream p-5 transition ${
                selected
                  ? 'border-primary-green ring-1 ring-primary-green'
                  : 'border-light-green'
              }`}
            >

              {/* Zone Name */}

              <div className="mb-4 flex items-center gap-3">

                <div className="rounded-xl bg-light-green p-3">
                  <MapPin size={24} />
                </div>

                <h3 className="text-xl font-bold">
                  {zone.name}
                </h3>

              </div>

              {/* Zone Statistics */}

              <div className="space-y-2 text-sm text-secondary-green">

                <p>
                  Total Delivery Areas:{' '}
                  <span className="font-semibold text-primary-green">
                    {zoneAreas.length}
                  </span>
                </p>

                <p>
                  Active Areas:{' '}
                  <span className="font-semibold text-primary-green">
                    {activeAreas}
                  </span>
                </p>

                <p>
                  Inactive Areas:{' '}
                  <span className="font-semibold text-primary-green">
                    {inactiveAreas}
                  </span>
                </p>

              </div>

              {/* View Delivery Areas Button */}

              <button
                type="button"
                aria-pressed={selected}
                onClick={() =>
                  setZoneFilter(
                    selected
                      ? 'all'
                      : zone.id
                  )
                }
                className="mt-5 cursor-pointer font-semibold text-primary-green underline hover:text-secondary-green"
              >
                {selected
                  ? 'Show All Delivery Areas'
                  : 'View Delivery Areas'}
              </button>

            </div>

          )
        })}

      </div>

      {/* =========================================
          DELIVERY AREA TABLE
          ========================================= */}

      <div className="rounded-xl border border-light-green bg-cream p-5">

        {/* Selected Delivery Zone */}

        {zoneFilter !== 'all' && (
          <h3 className="mb-4 text-lg font-semibold">
            {getZoneName(zoneFilter)} Delivery Areas
          </h3>
        )}

        {/* Search and Filters */}

        <div className="mb-6 flex flex-wrap items-end gap-4">

          {/* Search */}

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
                placeholder="Search district, hub or PIN code..."
                className={`${inputStyle} pl-10`}
              />

            </div>

          </div>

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
          </Field>

          {/* Clear Filters */}

          <button
            type="button"
            onClick={clearFilters}
            className={secondaryButton}
          >
            Clear Filters
          </button>

        </div>

        {/* Delivery Areas Table */}

        <div className="overflow-x-auto">

          <table className="w-full whitespace-nowrap text-left text-sm">

            <thead className="bg-light-green">

              <tr>

                <th className="p-4">
                  District
                </th>

                <th className="p-4">
                  Delivery Hub
                </th>

                <th className="p-4">
                  PIN Code
                </th>

                <th className="p-4">
                  Delivery Charge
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

              {filteredAreas.length === 0 ? (

                <tr>

                  <td
                    colSpan={6}
                    className="py-16 text-center text-secondary-green"
                  >

                    <MapPin
                      size={45}
                      className="mx-auto mb-3"
                    />

                    <h3 className="text-lg font-semibold">
                      No Delivery Areas Found
                    </h3>

                    <p className="mt-2 text-sm">
                      {deliveryAreas.length === 0
                        ? 'Add your first delivery area to begin.'
                        : 'Try changing your search or filters.'}
                    </p>

                    {deliveryAreas.length === 0 && (

                      <button
                        type="button"
                        onClick={() =>
                          setModal({
                            type: 'add',
                          })
                        }
                        className={`${primaryButton} mt-5`}
                      >

                        <Plus size={18} />

                        Add Delivery Area

                      </button>

                    )}

                  </td>

                </tr>

              ) : (

                filteredAreas.map((area) => (

                  <tr
                    key={area.id}
                    className="border-b border-light-green hover:bg-beige"
                  >

                    {/* District and Zone */}

                    <td className="p-4">

                      <p className="font-medium">
                        {area.district}
                      </p>

                      <p className="mt-1 text-xs text-secondary-green">
                        {getZoneName(area.zone)}
                      </p>

                    </td>

                    {/* Delivery Hub */}

                    <td className="p-4">
                      {area.hub || area.townVillage}
                    </td>

                    {/* PIN Code */}

                    <td className="p-4 font-medium">
                      {area.pincode}
                    </td>

                    {/* Delivery Charge */}

                    <td className="p-4 font-semibold">
                      {money(area.deliveryCharge)}
                    </td>

                    {/* Status */}

                    <td className="p-4">
                      <StatusBadge
                        active={area.active === true}
                      />
                    </td>

                    {/* Actions */}

                    <td className="p-4">

                      <div className="flex items-center gap-2">

                        {/* Edit Button */}

                        <button
                          type="button"
                          title="Edit Delivery Area"
                          aria-label={`Edit delivery area ${area.district} ${area.pincode}`}
                          onClick={() =>
                            setModal({
                              type: 'edit',
                              id: area.id,
                            })
                          }
                          className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-light-green px-3 py-2 hover:bg-secondary-green hover:text-white transition"
                        >

                          <Pencil size={16} />

                          Edit

                        </button>

                        {/* Activate / Deactivate Button */}

                        <button
                          type="button"
                          title={
                            area.active
                              ? 'Deactivate Area'
                              : 'Activate Area'
                          }
                          aria-label={`${
                            area.active
                              ? 'Deactivate'
                              : 'Activate'
                          } ${area.district} ${area.pincode}`}
                          onClick={() =>
                            toggleArea(area)
                          }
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

        {/* Total Displayed Records */}

        <p className="mt-5 text-sm text-secondary-green">

          Showing {filteredAreas.length} of{' '}
          {deliveryAreas.length} delivery areas

        </p>

      </div>

      {/* =========================================
          ADD / EDIT DELIVERY AREA MODAL
          ========================================= */}

      {modal && (
        modal.type === 'add' ||
        selectedArea
      ) && (

        <Modal

          title={
            modal.type === 'edit'
              ? 'Edit Delivery Area'
              : 'Add Delivery Area'
          }

          onClose={() =>
            setModal(null)
          }

        >

          <AreaForm
            key={selectedArea?.id || 'new'}
            area={selectedArea}
            onSave={saveArea}
            onClose={() =>
              setModal(null)
            }
          />

        </Modal>

      )}

    </div>
  )
}

export default DeliveryAreas