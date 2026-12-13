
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

// Temporary sample delivery area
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

// Load delivery areas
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
    // Use sample data if saved data cannot be loaded
  }

  return initialAreas.map((area) => ({ ...area }))
}

// Save delivery areas
export function saveDeliveryAreas(areas) {
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify(areas)
  )
}

// Get zone name
export function getZoneName(zoneId) {
  return (
    DELIVERY_ZONES.find(
      (zone) => zone.id === zoneId
    )?.name || 'Unknown Zone'
  )
}
