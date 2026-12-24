import { supabase } from '../lib/supabase.js'

const API_BASE = '/api/payments'

// =========================================
// VALIDATE ORDER ID
// =========================================

function validateOrderId(orderId) {
  if (
    typeof orderId !== 'string' ||
    !/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(orderId)
  ) {
    throw new Error('Invalid order ID.')
  }
}

// =========================================
// RETRIEVE CUSTOMER SESSION
// =========================================

async function getAccessToken() {
  const { data, error } =
    await supabase.auth.getSession()

  if (error || !data?.session?.access_token) {
    throw new Error(
      'Please sign in to continue with your payment.'
    )
  }

  return data.session.access_token
}

// =========================================
// AUTHENTICATED PAYMENT API REQUEST
// =========================================

async function paymentRequest(
  endpoint,
  { method = 'GET', body } = {}
) {
  const accessToken = await getAccessToken()

  const controller = new AbortController()

  const timeout = setTimeout(
    () => controller.abort(),
    30000
  )

  try {
    const response = await fetch(
      `${API_BASE}${endpoint}`,
      {
        method,

        headers: {
          Accept: 'application/json',

          Authorization: `Bearer ${accessToken}`,

          ...(body !== undefined
            ? { 'Content-Type': 'application/json' }
            : {}),
        },

        ...(body !== undefined
          ? { body: JSON.stringify(body) }
          : {}),

        cache: 'no-store',

        redirect: 'error',

        signal: controller.signal,
      }
    )

    const data = await response.json().catch(
      () => null
    )

    if (!response.ok) {
      throw new Error(
        data?.message ||
          'Payment service is currently unavailable.'
      )
    }

    if (!data || typeof data.success !== 'boolean') {
      throw new Error(
        'Invalid response from payment server.'
      )
    }

    return data

  } catch (error) {

    if (
      error?.name === 'AbortError' ||
      error instanceof TypeError
    ) {
      throw new Error(
        'Connection interrupted. Check your order payment status before retrying.'
      )
    }

    throw error

  } finally {

    clearTimeout(timeout)

  }
}

// =========================================
// PAYMENT SERVICE
// =========================================

export const paymentService = {


      // Recover Existing Payment

  async reconcilePayment(orderId) {

    validateOrderId(orderId)

    return paymentRequest(
      '/reconcile-payment',
      {
        method: 'POST',

        body: {
          orderId,
        },
      }
    )

  },

      // Check Payment Availability

  async getAvailability() {
    const data = await paymentRequest(
      '/availability'
    )

    if (
      data.success !== true ||
      typeof data.available !== 'boolean'
    ) {
      throw new Error(
        'Unable to check payment availability.'
      )
    }

    return data
  },

  // Create Razorpay Order

  async createOrder(orderId) {
    validateOrderId(orderId)

    const data = await paymentRequest(
      '/create-order',
      {
        method: 'POST',
        body: { orderId },
      }
    )

    if (
      data.success !== true ||
      data.orderId !== orderId ||
      !/^order_[a-zA-Z0-9]+$/.test(
        data.razorpayOrderId || ''
      ) ||
      !Number.isSafeInteger(data.amount) ||
      data.amount <= 0 ||
      data.currency !== 'INR' ||
      !/^rzp_(test|live)_[a-zA-Z0-9]+$/.test(
        data.keyId || ''
      )
    ) {
      throw new Error(
        'Invalid payment order response.'
      )
    }

    return data
  },

  // Verify Razorpay Payment

  async verifyPayment(orderId, razorpayResponse) {
    validateOrderId(orderId)

    const {
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
    } = razorpayResponse || {}

    if (
      !/^order_[a-zA-Z0-9]+$/.test(
        razorpay_order_id || ''
      ) ||
      !/^pay_[a-zA-Z0-9]+$/.test(
        razorpay_payment_id || ''
      ) ||
      !/^[a-fA-F0-9]{64}$/.test(
        razorpay_signature || ''
      )
    ) {
      throw new Error(
        'Incomplete or invalid payment details.'
      )
    }

    const data = await paymentRequest(
      '/verify-payment',
      {
        method: 'POST',

        body: {
          orderId,
          razorpay_order_id,
          razorpay_payment_id,
          razorpay_signature,
        },
      }
    )

    // HTTP 202 may mean payment needs review.
    // Never treat an unverified payment as paid.

    if (
      data.success === true &&
      (
        data.orderId !== orderId ||
        data.paymentStatus !== 'paid'
      )
    ) {
      throw new Error(
        'Payment verification response mismatch.'
      )
    }

    return data
  },

  // Retrieve Payment Status

  async getPaymentStatus(orderId) {
    validateOrderId(orderId)

    const data = await paymentRequest(
      `/status/${encodeURIComponent(orderId)}`
    )

    if (
      data.success !== true ||
      data.orderId !== orderId ||
      typeof data.canPay !== 'boolean'
    ) {
      throw new Error(
        'Invalid payment status response.'
      )
    }

    return data
  },
}