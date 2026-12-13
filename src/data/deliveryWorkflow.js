import { useState, useEffect } from 'react'

export const STAFF_KEY = 'syntu-ksiar-demo-staff'

export const ORDER_KEY = 'syntu-ksiar-demo-orders'

export const CUSTOMER_KEY = 'syntu-ksiar-demo-customers'

// Load saved demonstration records

export function loadRecords(key, fallback = []) {

  try {

    const saved = localStorage.getItem(key)

    if (saved) {

      const parsed = JSON.parse(saved)

      if (Array.isArray(parsed)) {
        return parsed
      }

    }

  } catch (error) {

    console.error('Unable to load records:', error)

  }

  return typeof fallback === 'function'
    ? fallback()
    : fallback

}

// Keep demonstration records saved

export function useSavedRecords(key, initialRecords) {

  const [records, setRecords] = useState(
    () => loadRecords(key, initialRecords)
  )

  useEffect(() => {

    try {

      localStorage.setItem(
        key,
        JSON.stringify(records)
      )

    } catch (error) {

      console.error('Unable to save records:', error)

      window.alert(
        'Changes could not be saved in browser storage.'
      )

    }

  }, [key, records])

  return [records, setRecords]

}

// Get deliveries assigned to a staff member

export function getStaffDeliveries(orders, staffId) {

  return orders

    .filter(
      (order) =>
        order.delivery?.staffId === staffId
    )

    .map((order) => ({

      id: order.id,

      customer: order.customer.name,

      date: order.createdAt,

      status: order.status,

      areaId: order.customer.deliveryAreaId,

    }))

}