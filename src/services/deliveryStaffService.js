import { supabase } from '../lib/supabase.js'
import { authService } from './authService.js'
import {
  PRODUCT_IMAGES_BUCKET,
  storageService,
} from './storageService.js'

function extractStaffAvatarStoragePath(publicUrl = '') {
  const marker = `/storage/v1/object/public/${PRODUCT_IMAGES_BUCKET}/`
  const idx = String(publicUrl || '').indexOf(marker)
  if (idx === -1) return ''
  const path = decodeURIComponent(publicUrl.slice(idx + marker.length))
  return path.startsWith('staff/') ? path : ''
}

// =========================================
// STAFF COLUMNS
// =========================================

const STAFF_COLUMNS = `
  id,
  full_name,
  email,
  phone,
  avatar_url,
  role,
  is_active,
  created_at,
  updated_at
`

// =========================================
// VERIFY ADMINISTRATOR PERMISSION
// =========================================

async function requireAdmin() {
  const session = await authService.getSession()

  if (!session?.access_token) {
    throw new Error(
      'Please sign in as administrator first.'
    )
  }

  const { data: isAdmin, error: adminError } =
    await supabase.rpc('is_admin')

  const { data: isActive, error: activeError } =
    await supabase.rpc('is_active_user')

  if (
    adminError ||
    activeError ||
    isAdmin !== true ||
    isActive !== true
  ) {
    throw new Error(
      'Access denied. Active administrator permission is required.'
    )
  }

  return session
}

// =========================================
// LOAD PAGINATED RECORDS
// =========================================

async function loadAllRecords(createQuery, errorMessage) {
  const records = []
  const pageSize = 200

  for (let from = 0; ; from += pageSize) {

    const { data, error } = await createQuery()
      .range(from, from + pageSize - 1)

    if (error) {
      throw new Error(
        `${errorMessage}: ${error.message}`
      )
    }

    records.push(...(data || []))

    if (!data || data.length < pageSize) {
      break
    }

  }

  return records
}

// =========================================
// LOAD REAL DELIVERY RECORDS
// =========================================

async function loadDeliveries() {

  return loadAllRecords(
    () =>
      supabase
        .from('deliveries')
        .select(`
          id,
          order_id,
          delivery_staff_id,
          status,
          assigned_at,
          accepted_at,
          started_at,
          delivered_at,
          created_at,
          order:orders!deliveries_order_id_fkey (
            id,
            order_number,
            shipping_recipient_name,
            status
          )
        `)
        .order('assigned_at', {
          ascending: false,
        })
        .order('id', {
          ascending: false,
        }),

    'Unable to load delivery records'
  )

}

// =========================================
// LOAD ALL STAFF SETTINGS
// =========================================

async function loadStaffSettings() {

  return loadAllRecords(
    () =>
      supabase
        .from('delivery_staff_settings')
        .select('staff_id, availability')
        .order('staff_id'),

    'Unable to load staff settings'
  )

}

// =========================================
// LOAD ALL STAFF DELIVERY AREAS
// =========================================

async function loadStaffAreas() {

  return loadAllRecords(
    () =>
      supabase
        .from('delivery_staff_areas')
        .select(`
          staff_id,
          delivery_area_id
        `)
        .order('staff_id')
        .order('delivery_area_id'),

    'Unable to load staff delivery areas'
  )

}

// =========================================
// LOAD INDIVIDUAL STAFF PREFERENCES
// =========================================

async function loadPreferences(staffId) {

  const { data: settings, error: settingsError } =
    await supabase
      .from('delivery_staff_settings')
      .select('availability')
      .eq('staff_id', staffId)
      .maybeSingle()

  if (settingsError) {
    throw new Error(
      `Unable to load availability: ${settingsError.message}`
    )
  }

  const areas = await loadAllRecords(
    () =>
      supabase
        .from('delivery_staff_areas')
        .select('delivery_area_id')
        .eq('staff_id', staffId)
        .order('delivery_area_id'),

    'Unable to load preferred areas'
  )

  return {
    availability: settings?.availability ?? null,

    areaIds: areas.map(
      (area) => area.delivery_area_id
    ),
  }

}

// =========================================
// DELIVERY STAFF SERVICE
// =========================================

export const deliveryStaffService = {

  // =========================================
  // GET ALL REAL DELIVERY STAFF
  // =========================================

  async listStaff() {

    await requireAdmin()

    const profiles = await loadAllRecords(
      () =>
        supabase
          .from('profiles')
          .select(STAFF_COLUMNS)
          .eq('role', 'delivery_staff')
          .order('created_at', {
            ascending: false,
          })
          .order('id'),

      'Unable to load delivery staff'
    )

    const [
      deliveries,
      settings,
      assignedAreas,
    ] = await Promise.all([
      loadDeliveries(),
      loadStaffSettings(),
      loadStaffAreas(),
    ])

    return profiles.map((staff) => {

      const staffSettings = settings.find(
        (setting) =>
          setting.staff_id === staff.id
      )

      const areaIds = assignedAreas
        .filter(
          (area) =>
            area.staff_id === staff.id
        )
        .map(
          (area) => area.delivery_area_id
        )

      return {

        ...staff,

        // Real availability from Supabase

        availability:
          staffSettings?.availability ?? null,

        // Real preferred delivery areas

        areaIds,

        // Real delivery history

        deliveries: deliveries
          .filter(
            (delivery) =>
              delivery.delivery_staff_id === staff.id
          )
          .map((delivery) => ({

            id:
              delivery.order?.order_number ||
              delivery.order_id,

            deliveryId: delivery.id,

            customer:
              delivery.order?.shipping_recipient_name ||
              'Unknown customer',

            date:
              delivery.delivered_at ||
              delivery.assigned_at ||
              delivery.created_at,

            status: delivery.status,

            orderStatus:
              delivery.order?.status,

          })),

      }

    })

  },

  // =========================================
  // CREATE REAL DELIVERY STAFF ACCOUNT
  // =========================================

  async createStaff({
    fullName,
    email,
    phone,
    password,
  }) {

    const session = await requireAdmin()

    const response = await fetch(
      '/api/admin/delivery-staff',
      {
        method: 'POST',

        headers: {
          'Content-Type': 'application/json',

          Authorization:
            `Bearer ${session.access_token}`,
        },

        body: JSON.stringify({
          fullName,
          email,
          phone,
          password,
        }),
      }
    )

    const data = await response
      .json()
      .catch(() => null)

    if (!response.ok || !data?.success) {

      throw new Error(
        data?.message ||
        'Unable to create delivery staff account.'
      )

    }

    return data.staff

  },

  // =========================================
  // UPLOAD / DELETE STAFF AVATAR (SUPABASE STORAGE)
  // =========================================

  async uploadStaffAvatar(file) {
    await requireAdmin()
    return storageService.uploadImage(file, 'staff')
  },

  async deleteStaffAvatarByUrl(avatarUrl) {
    await requireAdmin()
    const storagePath = extractStaffAvatarStoragePath(avatarUrl)
    if (!storagePath) return
    await storageService.deleteImage(storagePath)
  },

  // =========================================
  // UPDATE STAFF INFORMATION
  // =========================================

  async updateStaff(
    staffId,
    { fullName, phone, avatarUrl }
  ) {

    await requireAdmin()

    const name =
      String(fullName || '').trim()

    if (!staffId) {
      throw new Error(
        'Staff ID is required.'
      )
    }

    if (!name) {
      throw new Error(
        'Full name is required.'
      )
    }

    const updatePayload = {
      full_name: name,

      phone:
        String(phone || '').trim() || null,
    }

    if (avatarUrl !== undefined) {
      updatePayload.avatar_url =
        String(avatarUrl || '').trim() || null
    }

    const { data, error } = await supabase
      .from('profiles')
      .update(updatePayload)
      .eq('id', staffId)
      .eq('role', 'delivery_staff')
      .select(STAFF_COLUMNS)
      .single()

    if (error) {

      throw new Error(
        `Unable to update delivery staff: ${error.message}`
      )

    }

    return data

  },

  // =========================================
// ACTIVATE OR DEACTIVATE DELIVERY STAFF
// =========================================

async setStaffActive(staffId, nextActive) {

  await requireAdmin()

  if (!staffId) {
    throw new Error(
      'Staff ID is required.'
    )
  }

  if (typeof nextActive !== 'boolean') {
    throw new Error(
      'Invalid account status.'
    )
  }

  const { data, error } = await supabase
    .from('profiles')
    .update({
      is_active: nextActive,
    })
    .eq('id', staffId)
    .eq('role', 'delivery_staff')
    .select(STAFF_COLUMNS)
    .single()

  if (error) {

    throw new Error(
      error.message ||
      'Unable to update staff account status.'
    )

  }

  return data

},

  // =========================================
  // GET INDIVIDUAL STAFF PREFERENCES
  // =========================================

  async getStaffPreferences(staffId) {

    await requireAdmin()

    if (!staffId) {
      throw new Error(
        'Staff ID is required.'
      )
    }

    return loadPreferences(staffId)

  },

  // =========================================
  // SAVE REAL STAFF PREFERENCES
  // =========================================

  async saveStaffPreferences(
    staffId,
    { availability, areaIds }
  ) {

    await requireAdmin()

    // Validate staff ID

    if (!staffId) {
      throw new Error(
        'Staff ID is required.'
      )
    }

    // Validate availability

    if (
      !['available', 'off_duty']
        .includes(availability)
    ) {

      throw new Error(
        'Invalid availability status.'
      )

    }

    // Validate preferred delivery areas

    if (!Array.isArray(areaIds)) {

      throw new Error(
        'Preferred delivery areas must be an array.'
      )

    }

    const selectedAreaIds =
      [...new Set(areaIds)]

    const uuidPattern =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

    if (
      selectedAreaIds.some(
        (id) =>
          typeof id !== 'string' ||
          !uuidPattern.test(id)
      )
    ) {

      throw new Error(
        'Invalid delivery area ID.'
      )

    }

    // Verify that the account belongs to delivery staff

    const {
      data: staff,
      error: staffError,
    } = await supabase
      .from('profiles')
      .select('id')
      .eq('id', staffId)
      .eq('role', 'delivery_staff')
      .single()

    if (staffError || !staff) {

      throw new Error(
        'Delivery staff account not found.'
      )

    }

    // Load existing preferences

    const currentPreferences =
      await loadPreferences(staffId)

    const existingAreaIds =
      currentPreferences.areaIds

    // Identify newly selected areas

    const areasToAdd = selectedAreaIds.filter(
      (id) => !existingAreaIds.includes(id)
    )

    // Identify deselected areas

    const areasToRemove = existingAreaIds.filter(
      (id) => !selectedAreaIds.includes(id)
    )

    // Verify that new delivery areas exist and are active

    for (
      let index = 0;
      index < areasToAdd.length;
      index += 100
    ) {

      const batch = areasToAdd.slice(
        index,
        index + 100
      )

      const {
        data: validAreas,
        error: validAreasError,
      } = await supabase
        .from('delivery_areas')
        .select('id')
        .in('id', batch)
        .eq('is_active', true)

      if (validAreasError) {

        throw new Error(
          `Unable to verify delivery areas: ${validAreasError.message}`
        )

      }

      if (
        (validAreas || []).length !== batch.length
      ) {

        throw new Error(
          'One or more selected delivery areas are inactive or unavailable.'
        )

      }

    }

    // =========================================
    // SAVE AVAILABILITY
    // =========================================

    try {

      const {
        error: settingsError,
      } = await supabase
        .from('delivery_staff_settings')
        .upsert(
          {
            staff_id: staffId,
            availability,
          },
          {
            onConflict: 'staff_id',
          }
        )
        .select('staff_id')
        .single()

      if (settingsError) {

        throw new Error(
          `Unable to save availability: ${settingsError.message}`
        )

      }

      // =========================================
      // ADD NEW PREFERRED AREAS
      // =========================================

      if (areasToAdd.length > 0) {

        const newAreaRecords = areasToAdd.map(
          (areaId) => ({
            staff_id: staffId,
            delivery_area_id: areaId,
          })
        )

        const {
          error: insertError,
        } = await supabase
          .from('delivery_staff_areas')
          .upsert(
            newAreaRecords,
            {
              onConflict:
                'staff_id,delivery_area_id',

              ignoreDuplicates: true,
            }
          )

        if (insertError) {

          throw new Error(
            `Unable to add preferred areas: ${insertError.message}`
          )

        }

      }

      // =========================================
      // REMOVE ONLY DESELECTED AREA ASSOCIATIONS
      // =========================================

      if (areasToRemove.length > 0) {

        const {
          error: removeError,
        } = await supabase
          .from('delivery_staff_areas')
          .delete()
          .eq('staff_id', staffId)
          .in(
            'delivery_area_id',
            areasToRemove
          )

        if (removeError) {

          throw new Error(
            `Unable to remove preferred areas: ${removeError.message}`
          )

        }

      }

      // =========================================
      // VERIFY SAVED PREFERENCES
      // =========================================

      const savedPreferences =
        await loadPreferences(staffId)

      const areasMatch =
        savedPreferences.areaIds.length ===
          selectedAreaIds.length &&
        selectedAreaIds.every(
          (id) =>
            savedPreferences.areaIds.includes(id)
        )

      if (
        savedPreferences.availability !== availability ||
        !areasMatch
      ) {

        throw new Error(
          'Saved preferences do not match the selected preferences.'
        )

      }

      return savedPreferences

    } catch (error) {

      const message =
        error instanceof Error
          ? error.message
          : 'Unable to save staff preferences.'

      throw new Error(
        `${message} Some preferences may already have been saved. Refresh the page before trying again.`,
        { cause: error }
      )

    }

  },

}