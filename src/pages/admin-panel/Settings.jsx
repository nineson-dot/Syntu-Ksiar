import { useState } from 'react'

import {
  Store,
  Settings as SettingsIcon,
  CreditCard,
  ShoppingBag,
  Truck,
  Globe,
  FileText,
  Save,
  Upload,
  Trash2,
  CircleCheck,
  CircleAlert,
} from 'lucide-react'

// Storage Key

const SETTINGS_KEY = 'syntu-ksiar-store-settings'

// Default Settings

const defaultSettings = {
  businessName: 'Syntu Ksiar',
  logo: '',
  email: '',
  phone: '',
  whatsapp: '',
  address: '',
  state: 'Meghalaya',

  storeOpen: true,
  closureMessage: 'Our store is temporarily closed.',

  upiEnabled: true,

  minimumOrder: '0',
  allowCustomerCancellation: false,

  minimumDeliveryDays: '',
  maximumDeliveryDays: '',
  freeDeliveryThreshold: '',

  instagram: '',
  facebook: '',
  whatsappLink: '',

  privacyPolicy: '',
  refundPolicy: '',
  termsAndConditions: '',
}

// Load Saved Settings

function loadSettings() {
  try {
    const saved = localStorage.getItem(SETTINGS_KEY)

    if (saved) {
      const parsed = JSON.parse(saved)

      if (parsed && typeof parsed === 'object') {
        return Object.fromEntries(
          Object.entries(defaultSettings).map(
            ([key, defaultValue]) => [
              key,
              typeof parsed[key] === typeof defaultValue
                ? parsed[key]
                : defaultValue,
            ]
          )
        )
      }
    }

  } catch (error) {
    console.error('Unable to load settings:', error)
  }

  return { ...defaultSettings }
}

// Reusable Styles

const inputStyle =
  'w-full rounded-lg border border-light-green bg-cream px-4 py-3 outline-none transition focus:border-primary-green focus:ring-1 focus:ring-primary-green'

const secondaryButton =
  'inline-flex items-center justify-center gap-2 rounded-lg border border-light-green px-5 py-3 hover:bg-beige disabled:opacity-50'

// Reusable Settings Section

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

// Reusable Input Field

function Field({
  label,
  name,
  value,
  onChange,
  type = 'text',
  placeholder = '',
  required = false,
  readOnly = false,
  min,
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
        min={min}
        step={step}
        placeholder={placeholder}
        onChange={(event) =>
          onChange(name, event.target.value)
        }
        className={`${inputStyle} ${
          readOnly ? 'cursor-not-allowed bg-beige' : ''
        }`}
      />

    </div>
  )
}

// Reusable Textarea

function TextArea({
  label,
  name,
  value,
  onChange,
  placeholder = '',
  rows = 4,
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
        placeholder={placeholder}
        onChange={(event) =>
          onChange(name, event.target.value)
        }
        className={inputStyle}
      />

    </div>
  )
}

// Reusable Toggle Switch

function Toggle({
  label,
  description,
  checked,
  onChange,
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
        onClick={() => onChange(!checked)}
        className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${
          checked
            ? 'bg-primary-green'
            : 'bg-gray-300'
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

// Main Settings Component

function Settings() {

  const [savedSettings, setSavedSettings] =
    useState(loadSettings)

  const [settings, setSettings] =
    useState(() => ({ ...savedSettings }))

  const [message, setMessage] =
    useState('')

  const [error, setError] =
    useState('')

  const [logoLoading, setLogoLoading] =
    useState(false)

  // Check Unsaved Changes

  const hasChanges =
    JSON.stringify(settings) !==
    JSON.stringify(savedSettings)

  // Update Settings Field

  function updateField(name, value) {

    setSettings((previous) => ({
      ...previous,
      [name]: value,
    }))

    setMessage('')
    setError('')
  }

  // Upload Business Logo

  function uploadLogo(event) {

    const file = event.target.files?.[0]

    event.target.value = ''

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

    if (file.size > 1024 * 1024) {

      setError(
        'Logo image must not exceed 1 MB.'
      )

      return
    }

    const reader = new FileReader()

    setLogoLoading(true)
    setError('')

    reader.onload = () => {

      if (typeof reader.result === 'string') {
        updateField('logo', reader.result)
      }

      setLogoLoading(false)
    }

    reader.onerror = () => {

      setError('Unable to read the selected image.')
      setLogoLoading(false)
    }

    reader.readAsDataURL(file)
  }

  // Remove Business Logo

  function removeLogo() {
    updateField('logo', '')
  }

  // Validate Social Media URLs

  function validSocialLink(value) {

    if (!value.trim()) return true

    try {

      const url = new URL(value.trim())

      return (
        url.protocol === 'https:' ||
        url.protocol === 'http:'
      )

    } catch {
      return false
    }
  }

  // Save Settings

  function saveSettings(event) {

    event.preventDefault()

    setError('')
    setMessage('')

    if (!settings.businessName.trim()) {
      setError('Business name is required.')
      return
    }

    if (
      settings.phone.trim() &&
      !/^\+?\d{10,15}$/.test(
        settings.phone.replace(/[\s()-]/g, '')
      )
    ) {
      setError('Please enter a valid business phone number.')
      return
    }

    if (
      settings.whatsapp.trim() &&
      !/^\+?\d{10,15}$/.test(
        settings.whatsapp.replace(/[\s()-]/g, '')
      )
    ) {
      setError('Please enter a valid WhatsApp number.')
      return
    }

    // Validate Amounts

    const amountFields = [
      settings.minimumOrder,
      settings.freeDeliveryThreshold,
    ]

    if (
      amountFields.some(
        (value) =>
          value !== '' &&
          (
            !Number.isFinite(Number(value)) ||
            Number(value) < 0
          )
      )
    ) {

      setError('Order and delivery amounts cannot be negative.')

      return
    }

    // Validate Delivery Days

    const minimumDays =
      settings.minimumDeliveryDays

    const maximumDays =
      settings.maximumDeliveryDays

    if (
      (minimumDays === '') !==
      (maximumDays === '')
    ) {

      setError(
        'Please enter both minimum and maximum delivery days, or leave both empty.'
      )

      return
    }

    if (minimumDays !== '' && maximumDays !== '') {

      if (
        !Number.isInteger(Number(minimumDays)) ||
        !Number.isInteger(Number(maximumDays)) ||
        Number(minimumDays) < 0 ||
        Number(maximumDays) < 0 ||
        Number(minimumDays) > Number(maximumDays)
      ) {

        setError('Please enter a valid delivery time range.')

        return
      }
    }

    // Validate Social Media Links

    if (
      ![
        settings.instagram,
        settings.facebook,
        settings.whatsappLink,
      ].every(validSocialLink)
    ) {

      setError('Please enter valid social media website links.')

      return
    }

    // Prepare Settings

    const updatedSettings = {
      ...settings,

      businessName: settings.businessName.trim(),

      email: settings.email.trim(),

      phone: settings.phone.trim(),

      whatsapp: settings.whatsapp.trim(),

      address: settings.address.trim(),

      state: 'Meghalaya',

      instagram: settings.instagram.trim(),

      facebook: settings.facebook.trim(),

      whatsappLink: settings.whatsappLink.trim(),
    }

    // Save to Browser Storage

    try {

      localStorage.setItem(
        SETTINGS_KEY,
        JSON.stringify(updatedSettings)
      )

      setSavedSettings(updatedSettings)

      setSettings({ ...updatedSettings })

      setMessage('Settings saved successfully.')

    } catch (error) {

      console.error('Unable to save settings:', error)

      setError(
        'Unable to save settings. Browser storage may be full or unavailable.'
      )
    }
  }

  // Discard Unsaved Changes

  function discardChanges() {

    setSettings({ ...savedSettings })

    setError('')

    setMessage('Unsaved changes discarded.')
  }

  return (
    <div className="space-y-6 text-primary-green">

      {/* Page Header */}

      <div className="flex flex-wrap items-start justify-between gap-4">

        <div>

          <h1 className="text-3xl font-bold">
            Settings
          </h1>

          <p className="mt-2 text-secondary-green">
            Manage your business and online store preferences.
          </p>

        </div>

        {hasChanges && (

          <span className="rounded-full bg-amber-100 px-4 py-2 text-sm text-amber-800">
            Unsaved Changes
          </span>

        )}

      </div>

      {/* Store Status Overview */}

      <div className="grid gap-4 sm:grid-cols-2">

        <div className="flex items-center justify-between gap-3 rounded-xl border border-light-green bg-cream p-5">

          <div>

            <p className="text-sm text-secondary-green">
              Saved Store Status
            </p>

            <h2 className={`mt-2 text-2xl font-bold ${
              savedSettings.storeOpen
                ? 'text-green-700'
                : 'text-red-700'
            }`}>

              {savedSettings.storeOpen
                ? 'Open'
                : 'Closed'}

            </h2>

          </div>

          <div className="rounded-xl bg-light-green p-3">
            <Store size={26} />
          </div>

        </div>

        <div className="flex items-center justify-between gap-3 rounded-xl border border-light-green bg-cream p-5">

          <div>

            <p className="text-sm text-secondary-green">
              Saved UPI Status
            </p>

            <h2 className={`mt-2 text-2xl font-bold ${
              savedSettings.upiEnabled
                ? 'text-green-700'
                : 'text-red-700'
            }`}>

              {savedSettings.upiEnabled
                ? 'Enabled'
                : 'Disabled'}

            </h2>

          </div>

          <div className="rounded-xl bg-light-green p-3">
            <CreditCard size={26} />
          </div>

        </div>

      </div>

      <form
        onSubmit={saveSettings}
        className="space-y-6"
      >

        {/* Business Information */}

        <SettingsSection
          title="Business Information"
          description="Manage your business identity and contact details."
          Icon={Store}
        >

          {/* Business Logo */}

          <div>

            <label className="mb-3 block text-sm font-semibold">
              Business Logo
            </label>

            <div className="flex flex-wrap items-center gap-5">

              <div className="flex h-24 w-24 items-center justify-center overflow-hidden rounded-xl border border-light-green bg-beige">

                {settings.logo ? (

                  <img
                    src={settings.logo}
                    alt="Business logo"
                    className="h-full w-full object-contain"
                  />

                ) : (

                  <Store
                    size={35}
                    className="text-secondary-green"
                  />

                )}

              </div>

              <div className="space-y-3">

                <div className="flex flex-wrap gap-2">

                  <label className={`inline-flex cursor-pointer items-center gap-2 rounded-lg bg-primary-green px-4 py-2.5 text-white hover:bg-secondary-green ${
                    logoLoading ? 'opacity-50' : ''
                  }`}>

                    <Upload size={17} />

                    {logoLoading
                      ? 'Uploading...'
                      : 'Upload Logo'}

                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={uploadLogo}
                      disabled={logoLoading}
                      className="sr-only"
                    />

                  </label>

                  {settings.logo && (

                    <button
                      type="button"
                      onClick={removeLogo}
                      disabled={logoLoading}
                      className="inline-flex items-center gap-2 rounded-lg border border-red-200 px-4 py-2.5 text-red-700 hover:bg-red-50 disabled:opacity-50"
                    >
                      <Trash2 size={17} />
                      Remove
                    </button>

                  )}

                </div>

                <p className="text-xs text-secondary-green">
                  JPG, PNG or WEBP. Maximum 1 MB.
                </p>

              </div>

            </div>

          </div>

          <div className="grid gap-5 sm:grid-cols-2">

            <Field
              label="Business Name"
              name="businessName"
              value={settings.businessName}
              onChange={updateField}
              required
            />

            <Field
              label="Business Email"
              name="email"
              type="email"
              value={settings.email}
              onChange={updateField}
              placeholder="Enter business email"
            />

            <Field
              label="Business Phone"
              name="phone"
              type="tel"
              value={settings.phone}
              onChange={updateField}
              placeholder="+91 XXXXX XXXXX"
            />

            <Field
              label="WhatsApp Number"
              name="whatsapp"
              type="tel"
              value={settings.whatsapp}
              onChange={updateField}
              placeholder="+91 XXXXX XXXXX"
            />

          </div>

          <TextArea
            label="Business Address"
            name="address"
            value={settings.address}
            onChange={updateField}
            placeholder="Enter your complete business address"
            rows={3}
          />

          <Field
            label="State"
            name="state"
            value={settings.state}
            onChange={updateField}
            readOnly
          />

        </SettingsSection>

        {/* Store Settings */}

        <SettingsSection
          title="Store Settings"
          description="Control whether customers can place new orders."
          Icon={SettingsIcon}
        >

          <Toggle
            label="Store Open"
            description="Allow the online store to accept new orders."
            checked={settings.storeOpen}
            onChange={(value) =>
              updateField('storeOpen', value)
            }
          />

          {!settings.storeOpen && (

            <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">

              When connected to the customer website,
              new orders will be unavailable while
              the store is closed. Existing orders
              will remain unaffected.

            </div>

          )}

          <TextArea
            label="Store Closure Message"
            name="closureMessage"
            value={settings.closureMessage}
            onChange={updateField}
            placeholder="Message to display when the store is closed"
            rows={3}
          />

        </SettingsSection>

        {/* Payment Settings */}

        <SettingsSection
          title="Payment Settings"
          description="Manage UPI payment availability."
          Icon={CreditCard}
        >

          <div className="flex items-center justify-between gap-4 rounded-lg bg-light-green p-4">

            <div>

              <p className="font-semibold">
                UPI Payment
              </p>

              <p className="mt-1 text-sm text-secondary-green">
                Supported payment method
              </p>

            </div>

            <span className="rounded-full bg-cream px-4 py-1.5 text-sm font-semibold">
              UPI Only
            </span>

          </div>

          <Toggle
            label="Enable UPI Payments"
            description="Allow customers to pay for their orders using UPI."
            checked={settings.upiEnabled}
            onChange={(value) =>
              updateField('upiEnabled', value)
            }
          />

          {!settings.upiEnabled && (

            <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">

              UPI is your only payment method.
              New checkout transactions must be unavailable
              while UPI payments are disabled.

            </div>

          )}

        </SettingsSection>

        {/* Order Settings */}

        <SettingsSection
          title="Order Settings"
          description="Manage minimum order requirements and customer cancellations."
          Icon={ShoppingBag}
        >

          <Field
            label="Minimum Order Amount (₹)"
            name="minimumOrder"
            type="number"
            min="0"
            step="0.01"
            value={settings.minimumOrder}
            onChange={updateField}
            placeholder="0"
          />

          <p className="text-xs text-secondary-green">
            Enter 0 or leave empty if there is no minimum order requirement.
          </p>

          <Toggle
            label="Allow Customer Cancellation"
            description="Allow customers to request cancellation before their order is dispatched."
            checked={settings.allowCustomerCancellation}
            onChange={(value) =>
              updateField(
                'allowCustomerCancellation',
                value
              )
            }
          />

          <p className="text-xs text-secondary-green">
            Paid order cancellations require separate
            payment refund handling.
          </p>

        </SettingsSection>

        {/* Delivery Settings */}

        <SettingsSection
          title="Delivery Settings"
          description="Configure general delivery preferences."
          Icon={Truck}
        >

          <div className="rounded-lg bg-light-green p-4">

            <p className="font-semibold">
              Delivery Coverage
            </p>

            <p className="mt-1 text-sm">
              Meghalaya, India
            </p>

            <p className="mt-1 text-xs text-secondary-green">
              Serviceable locations and delivery charges
              are managed in the Delivery Areas module.
            </p>

          </div>

          <div className="grid gap-5 sm:grid-cols-2">

            <Field
              label="Minimum Estimated Delivery Days"
              name="minimumDeliveryDays"
              type="number"
              min="0"
              step="1"
              value={settings.minimumDeliveryDays}
              onChange={updateField}
              placeholder="Enter number of days"
            />

            <Field
              label="Maximum Estimated Delivery Days"
              name="maximumDeliveryDays"
              type="number"
              min="0"
              step="1"
              value={settings.maximumDeliveryDays}
              onChange={updateField}
              placeholder="Enter number of days"
            />

          </div>

          <Field
            label="Free Delivery Threshold (₹)"
            name="freeDeliveryThreshold"
            type="number"
            min="0"
            step="0.01"
            value={settings.freeDeliveryThreshold}
            onChange={updateField}
            placeholder="Leave empty to disable free delivery"
          />

          <p className="text-xs text-secondary-green">
            Leave empty to use the delivery charges configured
            for each delivery area. A value of 0 represents
            free delivery for all otherwise eligible orders.
          </p>

        </SettingsSection>

        {/* Social Media */}

        <SettingsSection
          title="Social Media"
          description="Manage the links displayed on your customer website."
          Icon={Globe}
        >

          <Field
            label="Instagram"
            name="instagram"
            type="url"
            value={settings.instagram}
            onChange={updateField}
            placeholder="https://www.instagram.com/..."
          />

          <Field
            label="Facebook"
            name="facebook"
            type="url"
            value={settings.facebook}
            onChange={updateField}
            placeholder="https://www.facebook.com/..."
          />

          <Field
            label="WhatsApp Link"
            name="whatsappLink"
            type="url"
            value={settings.whatsappLink}
            onChange={updateField}
            placeholder="https://wa.me/91..."
          />

        </SettingsSection>

        {/* Store Policies */}

        <SettingsSection
          title="Store Policies"
          description="Manage the policies displayed to your customers."
          Icon={FileText}
        >

          <TextArea
            label="Privacy Policy"
            name="privacyPolicy"
            value={settings.privacyPolicy}
            onChange={updateField}
            placeholder="Enter your privacy policy..."
            rows={6}
          />

          <TextArea
            label="Cancellation and Refund Policy"
            name="refundPolicy"
            value={settings.refundPolicy}
            onChange={updateField}
            placeholder="Enter your cancellation and refund policy..."
            rows={6}
          />

          <TextArea
            label="Terms and Conditions"
            name="termsAndConditions"
            value={settings.termsAndConditions}
            onChange={updateField}
            placeholder="Enter your terms and conditions..."
            rows={6}
          />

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
              : 'All changes are saved.'}

          </p>

          <div className="flex flex-wrap gap-3">

            <button
              type="button"
              onClick={discardChanges}
              disabled={!hasChanges || logoLoading}
              className={secondaryButton}
            >
              Discard Changes
            </button>

            <button
              type="submit"
              disabled={!hasChanges || logoLoading}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary-green px-5 py-3 font-medium text-white hover:bg-secondary-green disabled:cursor-not-allowed disabled:opacity-50"
            >

              <Save size={18} />

              Save Changes

            </button>

          </div>

        </div>

      </form>

    </div>
  )
}

export default Settings