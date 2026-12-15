// =========================================
// DELIVERY ZONES
// =========================================

export const DELIVERY_ZONES = [
  {
    id: 'khasi',
    name: 'Khasi Hills',
    hub: 'Shillong',
    districts: [
      'East Khasi Hills',
      'West Khasi Hills',
      'South West Khasi Hills',
      'Eastern West Khasi Hills',
      'Ri Bhoi',
    ],
  },
  {
    id: 'jaintia',
    name: 'Jaintia Hills',
    hub: 'Jowai',
    districts: [
      'West Jaintia Hills',
      'East Jaintia Hills',
    ],
  },
  {
    id: 'garo',
    name: 'Garo Hills',
    hub: 'Tura',
    districts: [
      'East Garo Hills',
      'West Garo Hills',
      'North Garo Hills',
      'South Garo Hills',
      'South West Garo Hills',
    ],
  },
]

// Existing sample record retained for compatibility.
// It does not automatically enable PIN-based coverage.

const initialAreas = [
  {
    id: 'AREA-1001',
    zone: 'khasi',
    district: 'East Khasi Hills',
    settlementType: 'town',
    townVillage: 'Shillong',
    locality: 'Shillong GPO',
    pincode: '793001',
    deliveryCharge: 51,
    active: true,
  },
]

const STORAGE_KEY = 'syntu-ksiar-delivery-areas'

// =========================================
// LOAD AND SAVE DELIVERY AREAS
// =========================================

export function loadDeliveryAreas() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)

    if (saved) {
      const parsed = JSON.parse(saved)

      if (Array.isArray(parsed)) {
        return parsed
      }
    }
  } catch {
    // Preserve the existing sample fallback.
  }

  return initialAreas.map((area) => ({ ...area }))
}

export function saveDeliveryAreas(areas) {
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify(areas)
  )
}

// =========================================
// LOCATION HELPERS
// =========================================

export function getZoneName(zoneId) {
  return (
    DELIVERY_ZONES.find(
      (zone) => zone.id === zoneId
    )?.name || 'Unknown Zone'
  )
}

export function normalizeLocation(value) {
  return String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/[-–—]/g, ' ')
    .replace(/\s+/g, ' ')
}

export function normalizeDistrict(value) {
  return normalizeLocation(value)
    .replace(/\s+district$/, '')
    .trim()
}

export function isValidPincode(pincode) {
  return /^[1-9]\d{5}$/.test(
    String(pincode ?? '').trim()
  )
}

// Automatically identify delivery zone

export function getDeliveryZoneByDistrict(district) {
  const normalizedDistrict =
    normalizeDistrict(district)

  return (
    DELIVERY_ZONES.find((zone) =>
      zone.districts.some(
        (item) =>
          normalizeDistrict(item) === normalizedDistrict
      )
    ) || null
  )
}

// All Districts

export const DELIVERY_DISTRICTS =
  DELIVERY_ZONES.flatMap((zone) =>
    zone.districts.map((district) => ({
      district,
      zone: zone.id,
      zoneName: zone.name,
      hub: '',
    }))
  )

// Retained for compatibility with older imports.
// Delivery hubs are now entered by the admin.

export const DISTRICT_HUBS = {}

// =========================================
// DELIVERY COVERAGE HELPERS
// =========================================

// Get only explicitly registered PIN code areas

export function getPincodeDeliveryAreas(
  deliveryAreas = loadDeliveryAreas()
) {
  if (!Array.isArray(deliveryAreas)) {
    return []
  }

  return deliveryAreas.filter(
    (area) =>
      area?.coverageType === 'pincode'
  )
}

// Retained for older district records and imports

export function getDistrictCoverageRecords(
  district,
  deliveryAreas = loadDeliveryAreas()
) {
  const zone =
    getDeliveryZoneByDistrict(district)

  if (!zone || !Array.isArray(deliveryAreas)) {
    return []
  }

  return deliveryAreas.filter(
    (area) =>
      area?.coverageType === 'district' &&
      area.zone === zone.id &&
      normalizeDistrict(area.district) ===
        normalizeDistrict(district)
  )
}

// Get active PIN code delivery areas

export function getActiveDeliveryAreas() {
  return getPincodeDeliveryAreas().filter(
    (area) => area.active === true
  )
}

// Unavailable delivery result

function unavailable(reason, message) {
  return {
    available: false,
    reason,
    message,
    area: null,
    deliveryCharge: null,
  }
}

// =========================================
// CHECK CUSTOMER DELIVERY AVAILABILITY
// =========================================

export function checkDeliveryAvailability(
  address,
  deliveryAreas = loadDeliveryAreas()
) {
  // Check Address

  if (!address) {
    return unavailable(
      'missing_address',
      'Please select a delivery address.'
    )
  }

  // Check State

  if (
    normalizeLocation(address.state) !== 'meghalaya'
  ) {
    return unavailable(
      'outside_meghalaya',
      'Delivery is currently available only within Meghalaya.'
    )
  }

  // Check PIN Code Format

  if (!isValidPincode(address.pincode)) {
    return unavailable(
      'invalid_pincode',
      'Please enter a valid six-digit PIN code.'
    )
  }

  // Check Required Address Details

  if (
    !normalizeLocation(address.district) ||
    !normalizeLocation(address.townVillage) ||
    !normalizeLocation(address.locality)
  ) {
    return unavailable(
      'incomplete_address',
      'Please enter your district, town or village, and locality.'
    )
  }

  // Identify Delivery Zone

  const zone =
    getDeliveryZoneByDistrict(address.district)

  if (!zone) {
    return unavailable(
      'invalid_district',
      'Please enter a valid Meghalaya district.'
    )
  }

  // Validate Delivery Data

  if (!Array.isArray(deliveryAreas)) {
    return unavailable(
      'invalid_delivery_data',
      'Delivery information is currently unavailable.'
    )
  }

  // Find Matching PIN Code and District
  // Town and locality are not compared.

  const matchingAreas =
    getPincodeDeliveryAreas(deliveryAreas).filter(
      (area) =>

        area.zone === zone.id &&

        normalizeDistrict(area.district) ===
          normalizeDistrict(address.district) &&

        String(area.pincode ?? '').trim() ===
          String(address.pincode ?? '').trim()
    )

  // Area Not Registered

  if (matchingAreas.length === 0) {
    return unavailable(
      'area_not_found',
      'Delivery is not currently available for this PIN code and district.'
    )
  }

  // Prevent Duplicate Delivery Configurations

  if (matchingAreas.length > 1) {
    return unavailable(
      'multiple_matches',
      'Multiple delivery configurations exist for this PIN code. Please contact customer support.'
    )
  }

  const matchedArea = matchingAreas[0]

  // Check Delivery Status

  if (matchedArea.active !== true) {
    return unavailable(
      'area_inactive',
      'Delivery to this PIN code is currently unavailable.'
    )
  }

  // Check Delivery Charge

  const charge = Number(
    matchedArea.deliveryCharge
  )

  if (
    matchedArea.deliveryCharge == null ||
    String(matchedArea.deliveryCharge).trim() === '' ||
    !Number.isFinite(charge) ||
    charge < 0
  ) {
    return unavailable(
      'invalid_delivery_charge',
      'Delivery charges are not configured for this area.'
    )
  }

  // Delivery Available

  return {
    available: true,
    reason: 'available',
    message: 'Delivery is available at this address.',
    area: matchedArea,
    zoneId: zone.id,
    zoneName: zone.name,
    deliveryCharge: charge,
  }
}