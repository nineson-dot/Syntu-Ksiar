function getStorageKey(accountId) {
  return `syntu-ksiar-customer-addresses-${accountId}`
}

// Load saved addresses
export function loadCustomerAddresses(accountId) {
  if (!accountId) return []

  try {
    const saved = localStorage.getItem(
      getStorageKey(accountId)
    )

    if (!saved) return []

    const addresses = JSON.parse(saved)

    return Array.isArray(addresses)
      ? addresses
      : []
  } catch {
    return []
  }
}

// Save customer addresses
export function saveCustomerAddresses(accountId, addresses) {
  if (!accountId) {
    throw new Error('Customer account not found.')
  }

  localStorage.setItem(
    getStorageKey(accountId),
    JSON.stringify(addresses)
  )
}

// Ensure that one saved address is the default
export function normalizeDefaultAddress(addresses) {
  if (addresses.length === 0) return []

  const defaultAddress =
    addresses.find((address) => address.isDefault) ||
    addresses[0]

  return addresses.map((address) => ({
    ...address,
    isDefault: address.id === defaultAddress.id,
  }))
}

// Get default address
export function getDefaultAddress(accountId) {
  const addresses = loadCustomerAddresses(accountId)

  return (
    addresses.find((address) => address.isDefault) ||
    addresses[0] ||
    null
  )
}