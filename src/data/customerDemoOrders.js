import {
  loadCustomerAddresses,
} from './customerAddresses.js'

import {
  loadDeliveryAreas,
  checkDeliveryAvailability,
} from './deliveryAreas.js'

// =========================================
// DEMO ORDER STORAGE
// =========================================

const getStorageKey = (accountId) =>
  `syntu-ksiar-customer-demo-orders-${accountId}`

function readStoredOrders(accountId) {

  const saved = localStorage.getItem(
    getStorageKey(accountId)
  )

  const orders = saved === null
    ? []
    : JSON.parse(saved)

  if (!Array.isArray(orders)) {
    throw new Error(
      'Saved test order data is invalid.'
    )
  }

  return orders

}

// Load Customer Test Orders

export function loadDemoOrders(accountId) {

  if (!accountId) return []

  try {

    return readStoredOrders(accountId)

  } catch {

    return []

  }

}

// =========================================
// VALIDATION HELPERS
// =========================================

function validAmount(value) {

  return (

    typeof value === 'number' &&

    Number.isFinite(value) &&

    value >= 0

  )

}

function sameAmount(first, second) {

  return (

    validAmount(first) &&

    validAmount(second) &&

    Math.abs(first - second) < 0.000001

  )

}

// Format Customer Address

function formatAddressLabel(address) {

  return [

    address.locality,

    address.townVillage,

    address.district,

    address.state,

    address.pincode,

  ]
    .filter(Boolean)
    .join(', ')

}

// =========================================
// CREATE FRONTEND TEST ORDER
// =========================================

export function createDemoOrder(
  accountId,
  orderId,
  preview,
  reference
) {

  // Validate Customer Account

  if (
    !accountId ||
    preview?.accountId !== accountId
  ) {

    throw new Error(
      'Invalid customer account.'
    )

  }

  // Validate Order and Payment Reference

  if (

    typeof orderId !== 'string' ||

    !orderId.trim() ||

    typeof reference !== 'string' ||

    !reference.trim()

  ) {

    throw new Error(
      'Invalid test order reference.'
    )

  }

  // Load Existing Orders

  const orders =
    readStoredOrders(accountId)

  // Prevent Duplicate Test Orders

  const existing = orders.find(
    (order) => order?.id === orderId
  )

  if (existing) {

    return existing

  }

  // Validate Order Items

  if (

    !Array.isArray(preview.items) ||

    preview.items.length === 0

  ) {

    throw new Error(
      'No products found in this order.'
    )

  }

  const seen = new Set()

  // =========================================
  // VALIDATE AND COPY PURCHASED PRODUCTS
  // =========================================

  const items = preview.items.map((item) => {

    const id = String(
      item?.id ?? ''
    ).trim()

    const name = String(
      item?.name ?? ''
    ).trim()

    if (

      !id ||

      !name ||

      seen.has(id) ||

      !Number.isSafeInteger(item?.quantity) ||

      item.quantity <= 0 ||

      !validAmount(item.price)

    ) {

      throw new Error(
        'Invalid product information in this order.'
      )

    }

    seen.add(id)

    return {

      id,

      name,

      price: item.price,

      quantity: item.quantity,

    }

  })

  // Calculate Product Subtotal

  const subtotal = items.reduce(

    (total, item) =>
      total + item.price * item.quantity,

    0

  )

  // Validate Product Subtotal

  if (!sameAmount(preview.subtotal, subtotal)) {

    throw new Error(
      'The product subtotal has changed. Return to checkout.'
    )

  }

  // =========================================
  // LOAD CUSTOMER DELIVERY ADDRESS
  // =========================================

  const selectedAddress =
    loadCustomerAddresses(accountId).find(

      (address) =>

        String(address.id) ===
        String(preview.addressId)

    )

  if (

    !selectedAddress ||

    !String(selectedAddress.fullName ?? '').trim() ||

    !String(selectedAddress.phone ?? '').trim() ||

    !String(selectedAddress.address ?? '').trim()

  ) {

    throw new Error(
      'Please select a complete delivery address.'
    )

  }

  // =========================================
  // VALIDATE PIN-CODE DELIVERY COVERAGE
  // =========================================

  const availability =
    checkDeliveryAvailability(

      selectedAddress,

      loadDeliveryAreas()

    )

  if (!availability.available) {

    throw new Error(
      availability.message
    )

  }

  // Check Delivery Area and Delivery Charge

  if (

    !preview.deliveryAreaId ||

    String(preview.deliveryAreaId) !==
      String(availability.area.id) ||

    !sameAmount(

      preview.deliveryCharge,

      availability.deliveryCharge

    ) ||

    preview.addressLabel !==
      formatAddressLabel(selectedAddress)

  ) {

    throw new Error(
      'Delivery information has changed. Please return to checkout.'
    )

  }

  // =========================================
  // CALCULATE FINAL ORDER AMOUNT
  // =========================================

  const deliveryCharge =
    availability.deliveryCharge

  const totalPayable =
    subtotal + deliveryCharge

  // Validate Final Payable Amount

  if (
    !sameAmount(
      preview.totalPayable,
      totalPayable
    )
  ) {

    throw new Error(
      'The total payable amount is invalid. Return to checkout.'
    )

  }

  // =========================================
  // SAVE DELIVERY ADDRESS SNAPSHOT
  // =========================================

  const deliveryAddress = {

    id: selectedAddress.id,

    type: selectedAddress.type,

    fullName: selectedAddress.fullName,

    phone: selectedAddress.phone,

    address: selectedAddress.address,

    locality: selectedAddress.locality,

    townVillage: selectedAddress.townVillage,

    district: selectedAddress.district,

    state: selectedAddress.state,

    pincode: selectedAddress.pincode,

    country: selectedAddress.country || 'India',

    landmark: selectedAddress.landmark || '',

    deliveryInstructions:
      selectedAddress.deliveryInstructions || '',

  }

  // =========================================
  // CREATE ORDER RECORD
  // =========================================

  const order = {

    // Order Information

    id: orderId,

    orderNumber: `TEST-${orderId
      .slice(0, 8)
      .toUpperCase()}`,

    accountId,

    createdAt: new Date().toISOString(),

    // Purchased Products

    items,

    // Payment Amount

    subtotal,

    deliveryCharge,

    totalPayable,

    // Delivery Address

    addressId: selectedAddress.id,

    addressLabel:
      formatAddressLabel(selectedAddress),

    deliveryAddress,

    // Delivery Coverage Information

    deliveryAreaId: availability.area.id,

    deliveryZoneId: availability.zoneId,

    deliveryZoneName: availability.zoneName,

    deliveryHub:

      availability.area.hub ||

      availability.area.townVillage ||

      '',

    // Payment Information

    paymentMethod: 'UPI',

    paymentStatus: 'simulated_success',

    paymentReference: reference,

    // Order Status

    status: 'pending',

    // Identify Frontend Test Order

    demo: true,

  }

  // =========================================
  // SAVE ORDER TO LOCAL STORAGE
  // =========================================

  localStorage.setItem(

    getStorageKey(accountId),

    JSON.stringify([

      order,

      ...orders,

    ])

  )

  return order

}

// =========================================
// FORMAT MONEY
// =========================================

export function formatMoney(value) {

  if (

    value == null ||

    String(value).trim() === '' ||

    !Number.isFinite(Number(value))

  ) {

    return 'Pending'

  }

  return new Intl.NumberFormat('en-IN', {

    style: 'currency',

    currency: 'INR',

  }).format(Number(value))

}