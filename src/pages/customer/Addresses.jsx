import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'

import {
  MapPin,
  Plus,
  Pencil,
  Trash2,
  Home,
  Briefcase,
  CheckCircle,
  ArrowLeft,
  X,
} from 'lucide-react'

import { useAuth } from '../../hooks/useAuth.js'

import {
  loadCustomerAddresses,
  saveCustomerAddresses,
  normalizeDefaultAddress,
} from '../../data/customerAddresses.js'

import {
  loadDeliveryAreas,
  normalizeLocation,
  isValidPincode,
  getDeliveryZoneByDistrict,
  checkDeliveryAvailability,
} from '../../data/deliveryAreas.js'

const inputStyle =
  'w-full bg-cream text-primary-green border border-light-green rounded-lg px-4 py-3 outline-none focus:border-primary-green'

// Create Empty Address Form

function createEmptyForm(isDefault = false) {
  return {
    type: 'Home',
    fullName: '',
    phone: '',
    address: '',
    locality: '',
    townVillage: '',
    district: '',
    state: 'Meghalaya',
    pincode: '',
    landmark: '',
    deliveryInstructions: '',
    isDefault,
  }
}

// Format Delivery Charge

function formatMoney(value) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
  }).format(Number(value))
}

// Reusable Input Component

function AddressInput({
  label,
  name,
  value,
  onChange,
  placeholder,
  type = 'text',
  required = false,
  maxLength,
  inputMode,
}) {

  return (

    <label className="block">

      <span className="block font-semibold text-sm mb-2">
        {label}
        {required && ' *'}
      </span>

      <input
        type={type}
        name={name}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        required={required}
        maxLength={maxLength}
        inputMode={inputMode}
        className={inputStyle}
      />

    </label>

  )

}

// Reusable Delivery Availability Component

function DeliveryStatus({ result }) {

  if (!result) return null

  return (

    <div
      className={`rounded-lg border p-4 ${
        result.available
          ? 'bg-green-50 border-green-200 text-green-800'
          : 'bg-amber-50 border-amber-200 text-amber-800'
      }`}
    >

      <div className="flex items-center gap-2 font-semibold">

        {result.available ? (

          <CheckCircle size={19} />

        ) : (

          <MapPin size={19} />

        )}

        {result.available
          ? 'Delivery Available'
          : 'Delivery Unavailable'}

      </div>

      <p className="text-sm mt-2">

        {result.message}

      </p>

      {result.available && (

        <div className="space-y-1 text-sm mt-3">

          <p>
            Delivery Zone: {result.zoneName}
          </p>

          <p>
            Delivery Area: {result.area.locality}
          </p>

          <p className="font-semibold">
            Delivery Charge: {formatMoney(result.deliveryCharge)}
          </p>

        </div>

      )}

    </div>

  )

}

// Address Book

function AddressBook({ accountId }) {

  const [searchParams] = useSearchParams()

  const fromCheckout =
    searchParams.get('from') === 'checkout'

  const [addresses, setAddresses] = useState(
    () => loadCustomerAddresses(accountId)
  )

  const [showForm, setShowForm] = useState(false)

  const [editingId, setEditingId] = useState(null)

  const [form, setForm] = useState(createEmptyForm())

  const [error, setError] = useState('')

  const [message, setMessage] = useState('')

  // Load Current Delivery Areas

  const deliveryAreas = loadDeliveryAreas()

  // Check Delivery Availability While Filling Form

  const formDeliveryStatus =
    showForm &&
    form.locality.trim() &&
    form.townVillage.trim() &&
    form.district.trim() &&
    form.state.trim() &&
    form.pincode.length === 6

      ? checkDeliveryAvailability(form, deliveryAreas)

      : null

  // Handle Form Fields

  const handleChange = (event) => {

    const {
      name,
      value,
      type,
      checked,
    } = event.target

    setError('')

    setForm((previous) => ({
      ...previous,

      [name]:
        type === 'checkbox'
          ? checked
          : name === 'pincode'
            ? value.replace(/\D/g, '').slice(0, 6)
            : value,
    }))

  }

  // Open Add Address Form

  const openAddForm = () => {

    setError('')

    setMessage('')

    setEditingId(null)

    setForm(
      createEmptyForm(addresses.length === 0)
    )

    setShowForm(true)

  }

  // Open Edit Address Form

  const openEditForm = (address) => {

    setEditingId(address.id)

    setError('')

    setMessage('')

    setForm({
      ...createEmptyForm(),
      ...address,

      pincode: String(address.pincode || ''),

      locality: address.locality || '',

      state: address.state || 'Meghalaya',
    })

    setShowForm(true)

  }

  // Close Address Form

  const closeForm = () => {

    setShowForm(false)

    setEditingId(null)

    setError('')

    setForm(createEmptyForm())

  }

  // Save Addresses

  const persistAddresses = (
    updated,
    successMessage
  ) => {

    try {

      const normalized =
        normalizeDefaultAddress(updated)

      saveCustomerAddresses(
        accountId,
        normalized
      )

      setAddresses(normalized)

      setMessage(successMessage)

      setError('')

      return true

    } catch {

      setError(
        'Unable to save addresses in this browser.'
      )

      return false

    }

  }

  // Save New or Edited Address

  const handleSubmit = (event) => {

    event.preventDefault()

    setError('')

    setMessage('')

    // Validate Full Name

    if (!form.fullName.trim()) {

      setError('Please enter your full name.')

      return

    }

    // Validate Phone Number

    let phone = form.phone.replace(/\D/g, '')

    if (
      phone.length === 12 &&
      phone.startsWith('91')
    ) {

      phone = phone.slice(2)

    }

    if (!/^\d{10}$/.test(phone)) {

      setError(
        'Please enter a valid 10-digit phone number.'
      )

      return

    }

    // Validate Detailed Address

    if (!form.address.trim()) {

      setError('Please enter your detailed address.')

      return

    }

    // Validate Locality

    if (!form.locality.trim()) {

      setError('Please enter your locality.')

      return

    }

    // Validate Town or Village

    if (!form.townVillage.trim()) {

      setError('Please enter your town or village.')

      return

    }

    // Validate District

    if (!form.district.trim()) {

      setError('Please enter your district.')

      return

    }

    // Validate State

    if (
      normalizeLocation(form.state) !== 'meghalaya'
    ) {

      setError(
        'Delivery is currently available only within Meghalaya.'
      )

      return

    }

    // Identify Delivery Zone

    const deliveryZone =
      getDeliveryZoneByDistrict(form.district)

    if (!deliveryZone) {

      setError(
        'Please enter a valid district from our configured Meghalaya delivery zones.'
      )

      return

    }

    // Validate PIN Code Format

    if (!isValidPincode(form.pincode)) {

      setError(
        'Please enter a valid six-digit PIN code.'
      )

      return

    }

    // Check Delivery Availability

    const availability =
      checkDeliveryAvailability(form)

    // Create Address Record

    const newAddress = {

      id: editingId || crypto.randomUUID(),

      type: form.type,

      fullName: form.fullName.trim(),

      phone,

      address: form.address.trim(),

      locality: form.locality.trim(),

      townVillage: form.townVillage.trim(),

      district: form.district.trim(),

      state: 'Meghalaya',

      pincode: form.pincode,

      country: 'India',

      landmark: form.landmark.trim(),

      deliveryInstructions:
        form.deliveryInstructions.trim(),

      // Automatically Identify Delivery Zone

      zone: deliveryZone.id,

      // Save Area ID Only When Delivery Is Available

      deliveryAreaId: availability.available
        ? availability.area.id
        : null,

      isDefault:
        Boolean(form.isDefault) ||
        addresses.length === 0,

    }

    let updatedAddresses

    // Update Existing Address

    if (editingId) {

      updatedAddresses = addresses.map(
        (address) =>
          address.id === editingId
            ? newAddress
            : address
      )

    } else {

      // Add New Address

      updatedAddresses = [
        ...addresses,
        newAddress,
      ]

    }

    // Ensure Only One Default Address

    if (newAddress.isDefault) {

      updatedAddresses = updatedAddresses.map(
        (address) => ({
          ...address,

          isDefault:
            address.id === newAddress.id,
        })
      )

    }

    // Save Address Even If Delivery Is Unavailable

    const saved = persistAddresses(
      updatedAddresses,
      editingId
        ? 'Address updated successfully.'
        : 'Address added successfully.'
    )

    if (saved) {

      closeForm()

    }

  }

  // Delete Address

  const handleDelete = (addressId) => {

    if (
      !window.confirm(
        'Are you sure you want to delete this address?'
      )
    ) {

      return

    }

    const updatedAddresses = addresses.filter(
      (address) => address.id !== addressId
    )

    const saved = persistAddresses(
      updatedAddresses,
      'Address removed successfully.'
    )

    if (saved && editingId === addressId) {

      closeForm()

    }

  }

  // Set Default Address

  const handleSetDefault = (addressId) => {

    const updatedAddresses = addresses.map(
      (address) => ({
        ...address,

        isDefault: address.id === addressId,
      })
    )

    persistAddresses(
      updatedAddresses,
      'Default address updated.'
    )

  }

  return (

    <div className="max-w-screen-xl mx-auto text-primary-green">

      {/* Back Navigation */}

      <Link
        to={fromCheckout ? '/checkout' : '/shop'}
        className="inline-flex items-center gap-2 mb-6 text-secondary-green hover:text-primary-green transition"
      >

        <ArrowLeft size={20} />

        {fromCheckout
          ? 'Back to Checkout'
          : 'Continue Shopping'}

      </Link>

      {/* Page Heading */}

      <div className="flex flex-wrap items-center justify-between gap-4 mb-8">

        <div>

          <h1 className="text-3xl font-bold">

            My Addresses

          </h1>

          <p className="text-secondary-green mt-2">

            Manage your delivery addresses.

          </p>

        </div>

        <button
          type="button"
          onClick={openAddForm}
          className="flex items-center gap-2 bg-primary-green text-white px-5 py-3 rounded-lg hover:bg-secondary-green transition cursor-pointer"
        >

          <Plus size={20} />

          Add Address

        </button>

      </div>

      {/* Delivery Coverage Information */}

      <div className="flex items-center gap-3 bg-light-green rounded-xl p-4 mb-6">

        <MapPin size={22} className="shrink-0" />

        <p className="text-sm">

          Delivery is currently available only in
          registered delivery areas within Meghalaya.

        </p>

      </div>

      {/* Success Message */}

      {message && (

        <div
          role="status"
          className="bg-green-100 text-green-700 rounded-lg p-4 flex items-center gap-3 mb-6"
        >

          <CheckCircle size={20} />

          {message}

        </div>

      )}

      {/* Error Message */}

      {!showForm && error && (

        <div
          role="alert"
          className="bg-red-100 text-red-700 rounded-lg p-4 mb-6"
        >

          {error}

        </div>

      )}

      {/* Address Form */}

      {showForm && (

        <div className="bg-cream border border-light-green rounded-2xl p-6 mb-8">

          <div className="flex items-center justify-between mb-6">

            <h2 className="text-xl font-bold">

              {editingId
                ? 'Edit Address'
                : 'Add New Address'}

            </h2>

            <button
              type="button"
              onClick={closeForm}
              aria-label="Close address form"
              className="p-2 hover:bg-light-green rounded-lg cursor-pointer"
            >

              <X size={24} />

            </button>

          </div>

          <form
            onSubmit={handleSubmit}
            className="space-y-6"
          >

            {/* Address Type */}

            <div>

              <p className="text-sm font-semibold mb-3">

                Address Type

              </p>

              <div className="flex flex-wrap gap-3">

                {['Home', 'Work', 'Other'].map((type) => (

                  <button
                    key={type}
                    type="button"
                    onClick={() =>
                      setForm((previous) => ({
                        ...previous,
                        type,
                      }))
                    }
                    className={`flex items-center gap-2 px-5 py-3 rounded-lg border transition cursor-pointer ${
                      form.type === type
                        ? 'bg-primary-green text-white border-primary-green'
                        : 'bg-beige border-light-green'
                    }`}
                  >

                    {type === 'Home' ? (

                      <Home size={18} />

                    ) : type === 'Work' ? (

                      <Briefcase size={18} />

                    ) : (

                      <MapPin size={18} />

                    )}

                    {type}

                  </button>

                ))}

              </div>

            </div>

            {/* Contact Information */}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">

              <AddressInput
                label="Full Name"
                name="fullName"
                value={form.fullName}
                onChange={handleChange}
                placeholder="Recipient's full name"
                required
              />

              <AddressInput
                label="Phone Number"
                name="phone"
                value={form.phone}
                onChange={handleChange}
                placeholder="Enter phone number"
                type="tel"
                required
              />

            </div>

            {/* Delivery Address */}

            <div className="border-t border-light-green pt-6">

              <div className="flex items-center gap-2 mb-5">

                <MapPin size={23} />

                <h3 className="text-lg font-bold">

                  Delivery Address

                </h3>

              </div>

              {/* House Number and Street */}

              <label className="block mb-5">

                <span className="block text-sm font-semibold mb-2">

                  House Number / Building / Street *

                </span>

                <textarea
                  required
                  rows="3"
                  name="address"
                  value={form.address}
                  onChange={handleChange}
                  placeholder="Enter your complete house or street address..."
                  className={inputStyle}
                />

              </label>

              {/* Manual Location Fields */}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">

                <AddressInput
                  label="Locality"
                  name="locality"
                  value={form.locality}
                  onChange={handleChange}
                  placeholder="Enter locality or village name"
                  required
                />

                <AddressInput
                  label="Town / Village"
                  name="townVillage"
                  value={form.townVillage}
                  onChange={handleChange}
                  placeholder="Enter town or village"
                  required
                />

                <AddressInput
                  label="District"
                  name="district"
                  value={form.district}
                  onChange={handleChange}
                  placeholder="Enter district"
                  required
                />

                <AddressInput
                  label="State"
                  name="state"
                  value={form.state}
                  onChange={handleChange}
                  placeholder="Enter state"
                  required
                />

                <AddressInput
                  label="PIN Code"
                  name="pincode"
                  value={form.pincode}
                  onChange={handleChange}
                  placeholder="Enter six-digit PIN code"
                  maxLength={6}
                  inputMode="numeric"
                  required
                />

                {/* Country */}

                <label className="block">

                  <span className="block text-sm font-semibold mb-2">

                    Country

                  </span>

                  <input
                    value="India"
                    readOnly
                    className={`${inputStyle} bg-beige`}
                  />

                </label>

              </div>

            </div>

            {/* Delivery Availability Preview */}

            {formDeliveryStatus && (

              <DeliveryStatus
                result={formDeliveryStatus}
              />

            )}

            {/* Landmark */}

            <AddressInput
              label="Nearby Landmark"
              name="landmark"
              value={form.landmark}
              onChange={handleChange}
              placeholder="Example: Near a church, school or shop"
            />

            {/* Delivery Instructions */}

            <label className="block">

              <span className="block font-semibold text-sm mb-2">

                Delivery Instructions

              </span>

              <textarea
                rows="2"
                name="deliveryInstructions"
                value={form.deliveryInstructions}
                onChange={handleChange}
                placeholder="Example: Please call before delivery."
                className={inputStyle}
              />

            </label>

            {/* Default Address */}

            <label className="flex items-center gap-3 cursor-pointer">

              <input
                type="checkbox"
                name="isDefault"
                checked={
                  form.isDefault ||
                  addresses.length === 0
                }
                disabled={addresses.length === 0}
                onChange={handleChange}
                className="w-5 h-5 accent-primary-green"
              />

              Set as my default delivery address

            </label>

            {/* Form Error */}

            {error && (

              <div
                role="alert"
                className="bg-red-100 text-red-700 rounded-lg p-3"
              >

                {error}

              </div>

            )}

            {/* Form Buttons */}

            <div className="flex justify-end gap-3 border-t border-light-green pt-5">

              <button
                type="button"
                onClick={closeForm}
                className="px-5 py-3 border border-light-green rounded-lg hover:bg-beige cursor-pointer"
              >

                Cancel

              </button>

              <button
                type="submit"
                className="bg-primary-green text-white px-6 py-3 rounded-lg hover:bg-secondary-green transition cursor-pointer"
              >

                {editingId
                  ? 'Save Changes'
                  : 'Save Address'}

              </button>

            </div>

          </form>

        </div>

      )}

      {/* Empty Address State */}

      {!showForm && addresses.length === 0 && (

        <div className="bg-cream border border-light-green rounded-2xl py-20 px-6 text-center">

          <div className="w-24 h-24 mx-auto bg-light-green rounded-full flex items-center justify-center mb-6">

            <MapPin
              size={45}
              className="text-secondary-green"
            />

          </div>

          <h2 className="text-2xl font-bold">

            No Saved Addresses

          </h2>

          <p className="text-secondary-green mt-3">

            Add your delivery address to make checkout
            faster and easier.

          </p>

          <button
            type="button"
            onClick={openAddForm}
            className="bg-primary-green text-white px-6 py-3 rounded-lg mt-6 hover:bg-secondary-green transition cursor-pointer"
          >

            Add Delivery Address

          </button>

        </div>

      )}

      {/* Saved Addresses */}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">

        {addresses.map((address) => {

          // Check Current Availability Instead of Using Old Charges

          const availability =
            checkDeliveryAvailability(
              address,
              deliveryAreas
            )

          return (

            <div
              key={address.id}
              className={`bg-cream border rounded-2xl p-6 ${
                address.isDefault
                  ? 'border-primary-green'
                  : 'border-light-green'
              }`}
            >

              {/* Address Heading */}

              <div className="flex items-center justify-between gap-3 mb-5">

                <div className="flex items-center gap-3">

                  <div className="bg-light-green p-3 rounded-lg">

                    {address.type === 'Home' ? (

                      <Home size={23} />

                    ) : address.type === 'Work' ? (

                      <Briefcase size={23} />

                    ) : (

                      <MapPin size={23} />

                    )}

                  </div>

                  <h2 className="text-lg font-bold">

                    {address.type}

                  </h2>

                </div>

                {address.isDefault && (

                  <span className="bg-light-green text-xs font-semibold px-3 py-1.5 rounded-full">

                    Default

                  </span>

                )}

              </div>

              {/* Saved Address Information */}

              <h3 className="font-bold mb-2">

                {address.fullName}

              </h3>

              <div className="text-sm text-secondary-green leading-relaxed">

                <p className="whitespace-pre-wrap">

                  {address.address}

                </p>

                <p>

                  {[
                    ...new Set(
                      [
                        address.locality,
                        address.townVillage,
                        address.district,
                      ].filter(Boolean)
                    ),
                  ].join(', ')}

                </p>

                <p>

                  {address.state} - {address.pincode}

                </p>

                <p>

                  {address.country || 'India'}

                </p>

                <p className="mt-3 text-primary-green">

                  Phone: +91 {address.phone}

                </p>

                {address.landmark && (

                  <p className="mt-2">

                    <span className="font-medium">

                      Landmark:

                    </span>{' '}

                    {address.landmark}

                  </p>

                )}

                {address.deliveryInstructions && (

                  <p className="mt-2">

                    <span className="font-medium">

                      Instructions:

                    </span>{' '}

                    {address.deliveryInstructions}

                  </p>

                )}

              </div>

              {/* Delivery Availability */}

              <div className="mt-5">

                <DeliveryStatus
                  result={availability}
                />

              </div>

              {/* Address Actions */}

              <div className="flex flex-wrap gap-3 mt-5 pt-5 border-t border-light-green">

                {!address.isDefault && (

                  <button
                    type="button"
                    onClick={() =>
                      handleSetDefault(address.id)
                    }
                    className="text-sm px-3 py-2 border border-light-green rounded-lg hover:bg-light-green cursor-pointer"
                  >

                    Set as Default

                  </button>

                )}

                <button
                  type="button"
                  onClick={() =>
                    openEditForm(address)
                  }
                  className="flex items-center gap-2 bg-light-green p-2.5 rounded-lg cursor-pointer"
                >

                  <Pencil size={17} />

                  Edit

                </button>

                <button
                  type="button"
                  onClick={() =>
                    handleDelete(address.id)
                  }
                  className="flex items-center gap-2 bg-red-100 text-red-600 p-2.5 rounded-lg cursor-pointer"
                >

                  <Trash2 size={17} />

                  Delete

                </button>

              </div>

            </div>

          )

        })}

      </div>

    </div>

  )

}

// Main Addresses Component

function Addresses() {

  const { user, session, profile } = useAuth()

  const accountId =
    user?.id ||
    session?.user?.id ||
    profile?.user_id ||
    profile?.id

  if (!accountId) {

    return (

      <div className="bg-cream border border-light-green rounded-xl p-8 text-center text-primary-green">

        Unable to identify your account.
        Please sign in again.

      </div>

    )

  }

  return (

    <AddressBook
      key={accountId}
      accountId={accountId}
    />

  )

}

export default Addresses