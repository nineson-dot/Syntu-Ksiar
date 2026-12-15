import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  MapPin,
  Plus,
  Pencil,
  Trash2,
  Home,
  Briefcase,
  CheckCircle2,
  ArrowLeft,
  X,
  AlertCircle,
  Star,
} from 'lucide-react'
import { useAuth } from '../../hooks/useAuth.js'
import {
  addressService,
  MEGHALAYA_DISTRICTS,
} from '../../services/addressService.js'
import { storeSettingsService } from '../../services/storeSettingsService.js'
import { deliveryAreaService } from '../../services/deliveryAreaService.js'

const inputStyle =
  'w-full bg-cream text-primary-green border border-light-green rounded-lg px-4 py-3 outline-none focus:border-primary-green'

const emptyForm = {
  label: 'Home',
  recipient_name: '',
  phone: '',
  address_line1: '',
  address_line2: '',
  locality: '',
  city: '',
  district: 'East Khasi Hills',
  state: 'Meghalaya',
  postal_code: '',
  landmark: '',
  delivery_instructions: '',
  is_default: false,
}

function Addresses() {
  const { user } = useAuth()
  const [searchParams] = useSearchParams()
  const fromCheckout = searchParams.get('from') === 'checkout'

  const [addresses, setAddresses] = useState([])
  const [storeSettings, setStoreSettings] = useState(null)
  const [deliveryAreas, setDeliveryAreas] = useState([])
  const [loading, setLoading] = useState(true)
  const [pageError, setPageError] = useState('')
  const [pageSuccess, setPageSuccess] = useState('')

  const [showModal, setShowModal] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [form, setForm] = useState(emptyForm)
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)
  const [busyId, setBusyId] = useState(null)

  useEffect(() => {
    let active = true
    async function loadData() {
      if (!user?.id) return
      try {
        const [addrList, settings, areasList] = await Promise.all([
          addressService.listAddresses(user.id),
          storeSettingsService.getPublicStoreSettings().catch(() => null),
          deliveryAreaService.listDeliveryAreas().catch(() => []),
        ])
        if (active) {
          setAddresses(addrList)
          setStoreSettings(settings)
          setDeliveryAreas(areasList)
          setPageError('')
        }
      } catch (err) {
        if (active) {
          setPageError(
            err instanceof Error ? err.message : 'Unable to load addresses.'
          )
        }
      } finally {
        if (active) setLoading(false)
      }
    }
    loadData()
    return () => {
      active = false
    }
  }, [user?.id])

  const openAddModal = () => {
    setEditingId(null)
    setForm({
      ...emptyForm,
      is_default: addresses.length === 0,
    })
    setFormError('')
    setPageSuccess('')
    setShowModal(true)
  }

  const openEditModal = (addr) => {
    setEditingId(addr.id)
    setForm({
      label: addr.label || 'Home',
      recipient_name: addr.recipient_name || '',
      phone: addr.phone || '',
      address_line1: addr.address_line1 || '',
      address_line2: addr.address_line2 || '',
      locality: addr.locality || '',
      city: addr.city || '',
      district: addr.district || '',
      state: addr.state || 'Meghalaya',
      postal_code: addr.postal_code || '',
      landmark: addr.landmark || '',
      delivery_instructions: addr.delivery_instructions || '',
      is_default: Boolean(addr.is_default),
    })
    setFormError('')
    setPageSuccess('')
    setShowModal(true)
  }

  const updateField = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }))
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (saving || !user?.id) return

    setSaving(true)
    setFormError('')
    try {
      if (editingId) {
        await addressService.updateAddress(user.id, editingId, form)
        setPageSuccess('Delivery address updated successfully.')
      } else {
        await addressService.createAddress(user.id, form)
        setPageSuccess('Delivery address added successfully.')
      }
      const updated = await addressService.listAddresses(user.id)
      setAddresses(updated)
      setShowModal(false)
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Unable to save address.'
      )
    } finally {
      setSaving(false)
    }
  }

  const handleSetDefault = async (addressId) => {
    if (!user?.id) return
    setBusyId(addressId)
    setPageError('')
    setPageSuccess('')
    try {
      await addressService.setDefaultAddress(user.id, addressId)
      const updated = await addressService.listAddresses(user.id)
      setAddresses(updated)
      setPageSuccess('Default delivery address updated.')
    } catch (err) {
      setPageError(
        err instanceof Error ? err.message : 'Unable to update default address.'
      )
    } finally {
      setBusyId(null)
    }
  }

  const handleDelete = async (addr) => {
    if (!user?.id) return
    if (
      !window.confirm(
        `Delete address for "${addr.recipient_name}" (${addr.postal_code})?`
      )
    ) {
      return
    }
    setBusyId(addr.id)
    setPageError('')
    setPageSuccess('')
    try {
      await addressService.deleteAddress(user.id, addr.id)
      const updated = await addressService.listAddresses(user.id)
      setAddresses(updated)
      setPageSuccess('Address deleted successfully.')
    } catch (err) {
      setPageError(
        err instanceof Error ? err.message : 'Unable to delete address.'
      )
    } finally {
      setBusyId(null)
    }
  }

  const livePreviewCoverage = storeSettings
    ? storeSettingsService.evaluateDelivery(
        form,
        storeSettings,
        0,
        'cod',
        deliveryAreas
      )
    : null

  return (
    <div className="max-w-4xl mx-auto text-primary-green space-y-6">
      <Link
        to={fromCheckout ? '/checkout' : '/profile'}
        className="inline-flex items-center gap-2 text-secondary-green hover:text-primary-green transition"
      >
        <ArrowLeft size={18} />
        {fromCheckout ? 'Back to Checkout' : 'Back to My Profile'}
      </Link>

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-2.5">
            <MapPin size={28} />
            My Delivery Addresses
          </h1>
          <p className="text-secondary-green mt-1">
            Manage saved delivery addresses for faster checkout.
          </p>
        </div>

        <button
          type="button"
          onClick={openAddModal}
          className="flex items-center gap-2 bg-primary-green text-cream px-5 py-3 rounded-lg font-semibold hover:bg-secondary-green transition cursor-pointer"
        >
          <Plus size={19} />
          Add New Address
        </button>
      </div>

      {pageError && (
        <div
          role="alert"
          className="bg-red-50 border border-red-200 text-red-700 rounded-xl p-4 flex items-center justify-between gap-3 text-sm"
        >
          <span className="flex items-center gap-2">
            <AlertCircle size={18} />
            {pageError}
          </span>
          <button
            type="button"
            onClick={() => setPageError('')}
            aria-label="Dismiss error"
            className="cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {pageSuccess && (
        <div
          role="status"
          className="bg-light-green text-primary-green rounded-xl p-4 flex items-center justify-between gap-3 text-sm font-medium"
        >
          <span className="flex items-center gap-2">
            <CheckCircle2 size={18} />
            {pageSuccess}
          </span>
          <button
            type="button"
            onClick={() => setPageSuccess('')}
            aria-label="Dismiss success"
            className="cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {loading ? (
        <div className="bg-cream border border-light-green rounded-2xl p-12 text-center text-secondary-green">
          Loading saved addresses...
        </div>
      ) : addresses.length === 0 ? (
        <div className="bg-cream border border-light-green rounded-2xl py-16 px-6 text-center space-y-4">
          <div className="w-16 h-16 mx-auto rounded-full bg-light-green flex items-center justify-center text-secondary-green">
            <MapPin size={30} />
          </div>
          <h2 className="text-xl font-bold">No Saved Addresses Yet</h2>
          <p className="text-sm text-secondary-green max-w-md mx-auto">
            Add your Meghalaya delivery address so you can place orders smoothly
            at checkout.
          </p>
          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex items-center gap-2 bg-primary-green text-cream px-5 py-3 rounded-lg font-semibold hover:bg-secondary-green transition cursor-pointer"
          >
            <Plus size={18} />
            Add Your First Address
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {addresses.map((addr) => {
            const coverage = storeSettings
              ? storeSettingsService.evaluateDelivery(
                  addr,
                  storeSettings,
                  0,
                  'cod',
                  deliveryAreas
                )
              : null

            return (
              <div
                key={addr.id}
                className={`bg-cream rounded-2xl border p-5 flex flex-col justify-between gap-4 ${
                  addr.is_default
                    ? 'border-primary-green ring-1 ring-primary-green'
                    : 'border-light-green'
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full bg-light-green text-primary-green">
                      {addr.label === 'Work' ? (
                        <Briefcase size={13} />
                      ) : (
                        <Home size={13} />
                      )}
                      {addr.label || 'Home'}
                    </span>

                    {addr.is_default && (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full bg-primary-green text-cream">
                        <Star size={12} fill="currentColor" />
                        Default
                      </span>
                    )}
                  </div>

                  <h3 className="font-bold text-lg">{addr.recipient_name}</h3>
                  <p className="text-sm text-secondary-green">{addr.phone}</p>

                  <p className="text-sm leading-relaxed">
                    {addr.address_line1}
                    {addr.address_line2 ? `, ${addr.address_line2}` : ''}
                    {addr.locality ? `, ${addr.locality}` : ''}
                    <br />
                    {addr.city}
                    {addr.district ? `, ${addr.district}` : ''}, {addr.state} –{' '}
                    {addr.postal_code}
                    {addr.landmark ? (
                      <>
                        <br />
                        <span className="text-secondary-green">
                          Landmark: {addr.landmark}
                        </span>
                      </>
                    ) : null}
                  </p>

                  {coverage && (
                    <p
                      className={`text-xs rounded-lg px-3 py-2 ${
                        coverage.available
                          ? 'bg-green-50 text-green-800 border border-green-200'
                          : 'bg-amber-50 text-amber-800 border border-amber-200'
                      }`}
                    >
                      {coverage.message}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-light-green">
                  {!addr.is_default ? (
                    <button
                      type="button"
                      disabled={busyId === addr.id}
                      onClick={() => handleSetDefault(addr.id)}
                      className="text-xs font-semibold text-primary-green underline cursor-pointer disabled:opacity-50"
                    >
                      Set as Default
                    </button>
                  ) : (
                    <span className="text-xs text-secondary-green">
                      Default delivery address
                    </span>
                  )}

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openEditModal(addr)}
                      aria-label="Edit address"
                      className="p-2 rounded-lg bg-light-green text-primary-green cursor-pointer"
                    >
                      <Pencil size={16} />
                    </button>
                    <button
                      type="button"
                      disabled={busyId === addr.id}
                      onClick={() => handleDelete(addr)}
                      aria-label="Delete address"
                      className="p-2 rounded-lg bg-red-50 border border-red-200 text-red-600 cursor-pointer disabled:opacity-50"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Add / Edit Address Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="address-modal-title"
            className="bg-cream w-full max-w-2xl rounded-2xl shadow-xl p-6 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between mb-5">
              <h2 id="address-modal-title" className="text-2xl font-bold">
                {editingId ? 'Edit Delivery Address' : 'Add Delivery Address'}
              </h2>
              <button
                type="button"
                disabled={saving}
                onClick={() => setShowModal(false)}
                aria-label="Close modal"
                className="cursor-pointer"
              >
                <X size={24} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="flex gap-2">
                {['Home', 'Work', 'Other'].map((labelOpt) => (
                  <button
                    key={labelOpt}
                    type="button"
                    onClick={() => updateField('label', labelOpt)}
                    className={`px-4 py-2 rounded-lg text-sm font-semibold border cursor-pointer ${
                      form.label === labelOpt
                        ? 'bg-primary-green text-cream border-primary-green'
                        : 'bg-beige text-primary-green border-light-green'
                    }`}
                  >
                    {labelOpt}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold mb-1.5">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.recipient_name}
                    onChange={(e) =>
                      updateField('recipient_name', e.target.value)
                    }
                    placeholder="e.g. Banshan Nongrum"
                    className={inputStyle}
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold mb-1.5">
                    Phone Number *
                  </label>
                  <input
                    type="tel"
                    required
                    maxLength={20}
                    value={form.phone}
                    onChange={(e) => updateField('phone', e.target.value)}
                    placeholder="e.g. +91 98765 43210"
                    className={inputStyle}
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-semibold mb-1.5">
                  Address Line 1 *
                </label>
                <input
                  type="text"
                  required
                  value={form.address_line1}
                  onChange={(e) => updateField('address_line1', e.target.value)}
                  placeholder="House no., building, street"
                  className={inputStyle}
                />
              </div>

              <div>
                <label className="block text-sm font-semibold mb-1.5">
                  Address Line 2 (Optional)
                </label>
                <input
                  type="text"
                  value={form.address_line2}
                  onChange={(e) => updateField('address_line2', e.target.value)}
                  placeholder="Apartment, floor, compound"
                  className={inputStyle}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold mb-1.5">
                    Locality / Village *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.locality}
                    onChange={(e) => updateField('locality', e.target.value)}
                    placeholder="e.g. Laitumkhrah"
                    className={inputStyle}
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold mb-1.5">
                    City / Town *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.city}
                    onChange={(e) => updateField('city', e.target.value)}
                    placeholder="e.g. Shillong"
                    className={inputStyle}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-semibold mb-1.5">
                    District *
                  </label>
                  <select
                    required
                    value={form.district}
                    onChange={(e) => updateField('district', e.target.value)}
                    className={inputStyle}
                  >
                    <option value="">Select District</option>
                    {MEGHALAYA_DISTRICTS.map((dist) => (
                      <option key={dist} value={dist}>
                        {dist}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-semibold mb-1.5">
                    State *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.state}
                    onChange={(e) => updateField('state', e.target.value)}
                    placeholder="Meghalaya"
                    className={inputStyle}
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold mb-1.5">
                    PIN Code *
                  </label>
                  <input
                    type="text"
                    required
                    inputMode="numeric"
                    maxLength={6}
                    value={form.postal_code}
                    onChange={(e) =>
                      updateField(
                        'postal_code',
                        e.target.value.replace(/\D/g, '').slice(0, 6)
                      )
                    }
                    placeholder="793001"
                    className={inputStyle}
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-semibold mb-1.5">
                  Landmark (Optional)
                </label>
                <input
                  type="text"
                  value={form.landmark}
                  onChange={(e) => updateField('landmark', e.target.value)}
                  placeholder="Near church, school, or junction"
                  className={inputStyle}
                />
              </div>

              {livePreviewCoverage && (
                <div
                  className={`rounded-lg border p-3 text-xs ${
                    livePreviewCoverage.available
                      ? 'bg-green-50 border-green-200 text-green-800'
                      : 'bg-amber-50 border-amber-200 text-amber-800'
                  }`}
                >
                  {livePreviewCoverage.message}
                </div>
              )}

              <label className="flex items-center gap-2.5 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={form.is_default}
                  onChange={(e) => updateField('is_default', e.target.checked)}
                  className="h-4 w-4 accent-primary-green"
                />
                <span className="text-sm font-medium">
                  Set as default delivery address
                </span>
              </label>

              {formError && (
                <div
                  role="alert"
                  className="bg-red-50 border border-red-200 text-red-700 rounded-lg p-3 text-sm font-medium"
                >
                  {formError}
                </div>
              )}

              <div className="flex justify-end gap-3 pt-4 border-t border-light-green">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setShowModal(false)}
                  className="border border-light-green rounded-lg px-5 py-3 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="bg-primary-green text-cream rounded-lg px-5 py-3 font-semibold hover:bg-secondary-green cursor-pointer disabled:opacity-50"
                >
                  {saving
                    ? 'Saving...'
                    : editingId
                      ? 'Update Address'
                      : 'Save Address'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

export default Addresses
