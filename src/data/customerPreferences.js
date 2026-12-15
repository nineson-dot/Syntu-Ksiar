const DEFAULT_PREFERENCES = {
  orderUpdates: true,
  paymentUpdates: true,
  promotionalOffers: false,
}

// Account-specific storage key

function getStorageKey(accountId) {
  return `syntu-ksiar-customer-preferences-${accountId}`
}

// Validate saved preferences

function normalizePreferences(preferences) {
  return {
    orderUpdates:
      typeof preferences?.orderUpdates === 'boolean'
        ? preferences.orderUpdates
        : DEFAULT_PREFERENCES.orderUpdates,

    paymentUpdates:
      typeof preferences?.paymentUpdates === 'boolean'
        ? preferences.paymentUpdates
        : DEFAULT_PREFERENCES.paymentUpdates,

    promotionalOffers:
      typeof preferences?.promotionalOffers === 'boolean'
        ? preferences.promotionalOffers
        : DEFAULT_PREFERENCES.promotionalOffers,
  }
}

// Load customer preferences

export function loadCustomerPreferences(accountId) {
  if (!accountId) {
    return { ...DEFAULT_PREFERENCES }
  }

  try {
    const saved = localStorage.getItem(
      getStorageKey(accountId)
    )

    const preferences = saved
      ? JSON.parse(saved)
      : null

    return normalizePreferences(preferences)

  } catch {
    return { ...DEFAULT_PREFERENCES }
  }
}

// Save customer preferences

export function saveCustomerPreferences(
  accountId,
  preferences
) {
  if (!accountId) {
    throw new Error(
      'Unable to identify your customer account.'
    )
  }

  const updatedPreferences =
    normalizePreferences(preferences)

  localStorage.setItem(
    getStorageKey(accountId),
    JSON.stringify(updatedPreferences)
  )

  return updatedPreferences
}