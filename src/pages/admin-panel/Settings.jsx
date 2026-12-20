import { useEffect, useState } from 'react'

import {
  Store,
  Settings as SettingsIcon,
  CreditCard,
  Truck,
  Package,
  Save,
  RefreshCw,
  CircleCheck,
  CircleAlert,
} from 'lucide-react'

import {
  PAYMENT_METHODS,
  VALID_PAYMENT_METHOD_IDS,
  storeSettingsService,
} from '../../services/storeSettingsService.js'

const inputStyle =
  'w-full rounded-lg border border-light-green bg-cream px-4 py-3 outline-none transition focus:border-primary-green focus:ring-1 focus:ring-primary-green disabled:opacity-60'

const secondaryButton =
  'inline-flex items-center justify-center gap-2 rounded-lg border border-light-green px-5 py-3 hover:bg-beige disabled:opacity-50'

function toFormState(data) {
  return {
    store_name: data.store_name || 'Syntu Ksiar',
    tagline: data.tagline || '',
    contact_email: data.contact_email || '',
    contact_phone: data.contact_phone || '',
    store_address: data.store_address || '',
    delivery_fee: String(data.delivery_fee ?? 0),
    free_delivery_threshold:
      data.free_delivery_threshold !== null &&
      data.free_delivery_threshold !== undefined
        ? String(data.free_delivery_threshold)
        : '',
    tax_rate: String(data.tax_rate ?? 0),
    low_stock_threshold: String(data.low_stock_threshold ?? 5),
    is_store_open: Boolean(data.is_store_open),
    enabled_payment_methods: Array.isArray(data.enabled_payment_methods)
      ? [...data.enabled_payment_methods]
      : [...VALID_PAYMENT_METHOD_IDS],
    allowed_delivery_states: Array.isArray(data.allowed_delivery_states)
      ? data.allowed_delivery_states.join(', ')
      : 'Meghalaya',
  }
}

function SettingsSection({
  title,
  description,
  Icon,
  children,
}) {
  return (
    <section className="rounded-xl border border-light-green bg-cream p-6">
      <div className="mb-6 flex items-start gap-4 border-b border-light-green pb-5">
        <div className="rounded-xl bg-light-green p-3 text-primary-green">
          <Icon size={24} />
        </div>

        <div>
          <h2 className="text-xl font-bold text-primary-green">
            {title}
          </h2>
          <p className="mt-1 text-sm text-secondary-green">
            {description}
          </p>
        </div>
      </div>

      <div className="space-y-5">
        {children}
      </div>
    </section>
  )
}

function Field({
  label,
  name,
  value,
  onChange,
  type = 'text',
  placeholder = '',
  required = false,
  readOnly = false,
  disabled = false,
  min,
  max,
  step,
}) {
  return (
    <div>
      <label
        htmlFor={name}
        className="mb-2 block text-sm font-semibold"
      >
        {label}
        {required && ' *'}
      </label>

      <input
        id={name}
        name={name}
        type={type}
        value={value}
        required={required}
        readOnly={readOnly}
        disabled={disabled}
        min={min}
        max={max}
        step={step}
        placeholder={placeholder}
        onChange={(event) => onChange(name, event.target.value)}
        className={`${inputStyle} ${
          readOnly ? 'cursor-not-allowed bg-beige' : ''
        }`}
      />
    </div>
  )
}

function TextArea({
  label,
  name,
  value,
  onChange,
  placeholder = '',
  rows = 3,
  disabled = false,
}) {
  return (
    <div>
      <label
        htmlFor={name}
        className="mb-2 block text-sm font-semibold"
      >
        {label}
      </label>

      <textarea
        id={name}
        name={name}
        value={value}
        rows={rows}
        disabled={disabled}
        placeholder={placeholder}
        onChange={(event) => onChange(name, event.target.value)}
        className={inputStyle}
      />
    </div>
  )
}

function Toggle({
  label,
  description,
  checked,
  onChange,
  disabled = false,
}) {
  return (
    <div className="flex items-center justify-between gap-5 rounded-lg border border-light-green p-4">
      <div>
        <p className="font-semibold text-primary-green">
          {label}
        </p>
        <p className="mt-1 text-sm text-secondary-green">
          {description}
        </p>
      </div>

      <button
        type="button"
        role="switch"
        aria-label={label}
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={`relative h-7 w-12 shrink-0 rounded-full transition-colors disabled:opacity-50 ${
          checked ? 'bg-primary-green' : 'bg-gray-300'
        }`}
      >
        <span
          className={`absolute left-1 top-1 h-5 w-5 rounded-full bg-white shadow transition-transform ${
            checked ? 'translate-x-5' : ''
          }`}
        />
      </button>
    </div>
  )
}

function Settings() {
  const [savedSettings, setSavedSettings] = useState(null)
  const [form, setForm] = useState(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [loadError, setLoadError] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  const [refreshKey, setRefreshKey] = useState(0)

  function refreshSettings() {
    setLoading(true)
    setLoadError('')
    setRefreshKey((k) => k + 1)
  }

  useEffect(() => {
    let active = true

    async function loadSettings() {
      try {
        const data = await storeSettingsService.getAdminStoreSettings()
        if (!active) return
        const mapped = toFormState(data)
        setSavedSettings(mapped)
        setForm(mapped)
        setLoadError('')
      } catch (err) {
        if (!active) return
        setLoadError(
          err instanceof Error ? err.message : 'Unable to load store settings.'
        )
      } finally {
        if (active) {
          setLoading(false)
        }
      }
    }

    loadSettings()

    return () => {
      active = false
    }
  }, [refreshKey])

  const hasChanges =
    Boolean(form && savedSettings) &&
    JSON.stringify(form) !== JSON.stringify(savedSettings)

  function updateField(name, value) {
    setForm((prev) => ({ ...prev, [name]: value }))
    setMessage('')
    setError('')
  }

  function togglePaymentMethod(methodId, enabled) {
    setForm((prev) => {
      const current = new Set(prev.enabled_payment_methods || [])
      if (enabled) {
        current.add(methodId)
      } else {
        current.delete(methodId)
      }
      const ordered = VALID_PAYMENT_METHOD_IDS.filter((id) => current.has(id))
      return { ...prev, enabled_payment_methods: ordered }
    })
    setMessage('')
    setError('')
  }

  async function saveSettings(event) {
    event.preventDefault()
    if (!form || saving) return

    setError('')
    setMessage('')
    setSaving(true)

    try {
      const updated = await storeSettingsService.updateAdminStoreSettings({
        store_name: form.store_name,
        tagline: form.tagline,
        contact_email: form.contact_email,
        contact_phone: form.contact_phone,
        store_address: form.store_address,
        delivery_fee: form.delivery_fee,
        free_delivery_threshold: form.free_delivery_threshold,
        tax_rate: form.tax_rate,
        low_stock_threshold: form.low_stock_threshold,
        is_store_open: form.is_store_open,
        enabled_payment_methods: form.enabled_payment_methods,
      })

      const mapped = toFormState(updated)
      setSavedSettings(mapped)
      setForm(mapped)
      setMessage('Store settings saved to Supabase successfully.')
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to save store settings.'
      )
    } finally {
      setSaving(false)
    }
  }

  function discardChanges() {
    if (!savedSettings) return
    setForm({
      ...savedSettings,
      enabled_payment_methods: [...savedSettings.enabled_payment_methods],
    })
    setError('')
    setMessage('Unsaved changes discarded.')
  }

  if (loading) {
    return (
      <div className="space-y-6 text-primary-green">
        <div>
          <h1 className="text-3xl font-bold">Settings</h1>
          <p className="mt-2 text-secondary-green">
            Loading store settings from Supabase...
          </p>
        </div>
        <div className="rounded-xl border border-light-green bg-cream p-10 text-center text-secondary-green">
          Loading configuration...
        </div>
      </div>
    )
  }

  if (loadError || !form || !savedSettings) {
    return (
      <div className="space-y-6 text-primary-green">
        <div>
          <h1 className="text-3xl font-bold">Settings</h1>
          <p className="mt-2 text-secondary-green">
            Manage your business and online store preferences.
          </p>
        </div>

        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-800"
        >
          <div className="flex items-center gap-3">
            <CircleAlert size={20} className="shrink-0" />
            <span>{loadError || 'Store settings could not be loaded.'}</span>
          </div>

          <button
            type="button"
            onClick={refreshSettings}
            className="inline-flex items-center gap-2 rounded-lg border border-red-300 bg-white px-4 py-2 font-medium text-red-800 hover:bg-red-50"
          >
            <RefreshCw size={16} />
            Retry
          </button>
        </div>
      </div>
    )
  }

  const savedEnabledCount = savedSettings.enabled_payment_methods.length
  const formEnabledCount = form.enabled_payment_methods.length

  return (
    <div className="space-y-6 text-primary-green">
      {/* Page Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Settings</h1>
          <p className="mt-2 text-secondary-green">
            Manage your business identity, delivery rules, and checkout payment methods.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {hasChanges && (
            <span className="rounded-full bg-amber-100 px-4 py-2 text-sm text-amber-800">
              Unsaved Changes
            </span>
          )}

          <button
            type="button"
            onClick={refreshSettings}
            disabled={loading || saving}
            className={secondaryButton}
          >
            <RefreshCw size={16} />
            Refresh
          </button>
        </div>
      </div>

      {/* Store Status Overview */}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex items-center justify-between gap-3 rounded-xl border border-light-green bg-cream p-5">
          <div>
            <p className="text-sm text-secondary-green">
              Live Store Status
            </p>
            <h2
              className={`mt-2 text-2xl font-bold ${
                savedSettings.is_store_open
                  ? 'text-green-700'
                  : 'text-red-700'
              }`}
            >
              {savedSettings.is_store_open ? 'Open' : 'Closed'}
            </h2>
          </div>

          <div className="rounded-xl bg-light-green p-3">
            <Store size={26} />
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 rounded-xl border border-light-green bg-cream p-5">
          <div>
            <p className="text-sm text-secondary-green">
              Enabled Payment Methods
            </p>
            <h2
              className={`mt-2 text-2xl font-bold ${
                savedEnabledCount > 0 ? 'text-green-700' : 'text-red-700'
              }`}
            >
              {savedEnabledCount} of {VALID_PAYMENT_METHOD_IDS.length} Active
            </h2>
          </div>

          <div className="rounded-xl bg-light-green p-3">
            <CreditCard size={26} />
          </div>
        </div>
      </div>

      <form onSubmit={saveSettings} className="space-y-6">
        {/* Business Information */}
        <SettingsSection
          title="Business Information"
          description="Manage your store name, tagline, contact details, and address."
          Icon={Store}
        >
          <div className="grid gap-5 sm:grid-cols-2">
            <Field
              label="Store Name"
              name="store_name"
              value={form.store_name}
              onChange={updateField}
              disabled={saving}
              required
            />

            <Field
              label="Tagline"
              name="tagline"
              value={form.tagline}
              onChange={updateField}
              disabled={saving}
              placeholder="Fresh flowers and plants delivered to your doorstep"
            />

            <Field
              label="Contact Email"
              name="contact_email"
              type="email"
              value={form.contact_email}
              onChange={updateField}
              disabled={saving}
              placeholder="contact@syntuksiar.com"
            />

            <Field
              label="Contact Phone"
              name="contact_phone"
              type="tel"
              value={form.contact_phone}
              onChange={updateField}
              disabled={saving}
              placeholder="+91 XXXXX XXXXX"
            />
          </div>

          <TextArea
            label="Store Address & Operating Hours"
            name="store_address"
            value={form.store_address}
            onChange={updateField}
            disabled={saving}
            placeholder="Enter store address and operating hours (e.g., Police Bazar, Shillong, Meghalaya — Mon–Sat, 9 AM – 7 PM)"
            rows={3}
          />

          <Field
            label="Delivery State Coverage"
            name="allowed_delivery_states"
            value={form.allowed_delivery_states}
            onChange={updateField}
            readOnly
          />
        </SettingsSection>

        {/* Store Availability */}
        <SettingsSection
          title="Store Availability"
          description="Control whether customers can place new orders at checkout."
          Icon={SettingsIcon}
        >
          <Toggle
            label="Store Open"
            description="Allow customers to place new orders. When closed, checkout is blocked by the server while existing orders remain unaffected."
            checked={form.is_store_open}
            disabled={saving}
            onChange={(value) => updateField('is_store_open', value)}
          />

          {!form.is_store_open && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
              New customer orders will be rejected by the checkout server while the store is closed. Existing orders and admin operations remain unaffected.
            </div>
          )}
        </SettingsSection>

        {/* Payment Methods */}
        <SettingsSection
          title="Payment Methods"
          description="Enable or disable manual payment methods offered at customer checkout."
          Icon={CreditCard}
        >
          <div className="space-y-3">
            {VALID_PAYMENT_METHOD_IDS.map((methodId) => {
              const method = PAYMENT_METHODS[methodId]
              const isEnabled = form.enabled_payment_methods.includes(methodId)
              return (
                <Toggle
                  key={methodId}
                  label={method.label}
                  description={method.description}
                  checked={isEnabled}
                  disabled={saving}
                  onChange={(checked) => togglePaymentMethod(methodId, checked)}
                />
              )
            })}
          </div>

          {formEnabledCount === 0 && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
              No payment methods are currently enabled. Customers will not be able to place orders until at least one payment method is enabled.
            </div>
          )}
        </SettingsSection>

        {/* Delivery & Pricing Settings */}
        <SettingsSection
          title="Delivery & Pricing Settings"
          description="Configure fallback delivery fee, free-delivery threshold, and tax rate used by Checkout."
          Icon={Truck}
        >
          <div className="rounded-lg bg-light-green p-4">
            <p className="font-semibold">PIN-Code Delivery Coverage</p>
            <p className="mt-1 text-xs text-secondary-green">
              When active PIN-code delivery areas are configured in Delivery Areas, their per-PIN delivery charge is used; otherwise the default delivery fee below applies. Free-delivery threshold applies across all eligible deliveries.
            </p>
          </div>

          <div className="grid gap-5 sm:grid-cols-3">
            <Field
              label="Default Delivery Fee (₹)"
              name="delivery_fee"
              type="number"
              min="0"
              step="0.01"
              value={form.delivery_fee}
              onChange={updateField}
              disabled={saving}
              required
            />

            <Field
              label="Free Delivery Threshold (₹)"
              name="free_delivery_threshold"
              type="number"
              min="0"
              step="0.01"
              value={form.free_delivery_threshold}
              onChange={updateField}
              disabled={saving}
              placeholder="Leave empty to disable"
            />

            <Field
              label="Tax Rate (%)"
              name="tax_rate"
              type="number"
              min="0"
              max="100"
              step="0.01"
              value={form.tax_rate}
              onChange={updateField}
              disabled={saving}
            />
          </div>
        </SettingsSection>

        {/* Inventory Settings */}
        <SettingsSection
          title="Inventory Alerts"
          description="Configure the default low-stock threshold shown on the Admin Dashboard."
          Icon={Package}
        >
          <div className="max-w-sm">
            <Field
              label="Low Stock Threshold (units)"
              name="low_stock_threshold"
              type="number"
              min="0"
              step="1"
              value={form.low_stock_threshold}
              onChange={updateField}
              disabled={saving}
              required
            />
          </div>
        </SettingsSection>

        {/* Error Message */}
        {error && (
          <div
            role="alert"
            className="flex items-center gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800"
          >
            <CircleAlert size={20} className="shrink-0" />
            {error}
          </div>
        )}

        {/* Success Message */}
        {message && (
          <div
            role="status"
            className="flex items-center gap-3 rounded-lg bg-light-green p-4 text-sm text-primary-green"
          >
            <CircleCheck size={20} className="shrink-0" />
            {message}
          </div>
        )}

        {/* Save Settings */}
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-light-green bg-cream p-5">
          <p className="text-sm text-secondary-green">
            {hasChanges
              ? 'You have unsaved changes.'
              : 'All changes are saved in Supabase.'}
          </p>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={discardChanges}
              disabled={!hasChanges || saving}
              className={secondaryButton}
            >
              Discard Changes
            </button>

            <button
              type="submit"
              disabled={!hasChanges || saving}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary-green px-5 py-3 font-medium text-white hover:bg-secondary-green disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Save size={18} />
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </div>
      </form>
    </div>
  )
}

export default Settings
