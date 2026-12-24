import {
  createRazorpayClient,
} from './razorpayClient.js'

import {
  fetchAndValidateGatewayPayment,
} from './razorpayPaymentService.js'

// =========================================
// INSPECT EXISTING PAYMENT ATTEMPTS
// =========================================

export async function inspectGatewayOrderPayments(
  {
    gatewayOrderId,
    amountPaise,
    receipt,
  },
  gatewayClient = null
) {

  const razorpay =
    gatewayClient || createRazorpayClient()

  // Validate Existing Razorpay Order

  const gatewayOrder =
    await fetchAndValidateGatewayOrder(
      {
        gatewayOrderId,
        amountPaise,
        receipt,
      },
      razorpay
    )

  // Fetch Payment Attempts

  let collection

  try {

    collection =
      await razorpay.orders.fetchPayments(
        gatewayOrderId
      )

  } catch {

    throw new Error(
      'Unable to retrieve payment attempts.'
    )

  }

  // Validate Gateway Response

  if (
    !collection ||
    collection.entity !== 'collection' ||
    !Array.isArray(collection.items) ||
    collection.count !== collection.items.length
  ) {

    throw new Error(
      'Invalid payment attempts response.'
    )

  }

  const attempts = collection.items

  const paymentIds = new Set()

  // Validate Every Returned Payment Attempt

  for (const payment of attempts) {

    if (
      !payment ||
      payment.entity !== 'payment' ||
      typeof payment.id !== 'string' ||
      !/^pay_[a-zA-Z0-9]+$/.test(payment.id) ||
      payment.order_id !== gatewayOrderId ||
      paymentIds.has(payment.id)
    ) {

      throw new Error(
        'Invalid or duplicate payment attempt.'
      )

    }

    paymentIds.add(payment.id)

    if (
      payment.amount !== amountPaise ||
      payment.currency !== 'INR' ||
      payment.method !== 'upi' ||
      ![
        'created',
        'authorized',
        'captured',
        'failed',
        'refunded',
      ].includes(payment.status) ||
      !Number.isSafeInteger(payment.amount_refunded) ||
      payment.amount_refunded < 0
    ) {

      return {
        result: 'needs_review',
        gatewayOrder,
      }

    }
  }

  // Identify Refunds and Inconsistent Attempts

  const requiresReview = attempts.some(
    (payment) =>
      payment.amount_refunded > 0 ||
      payment.refund_status !== null ||
      payment.status === 'refunded' ||
      (
        payment.captured === true &&
        payment.status !== 'captured'
      )
  )

  if (requiresReview) {

    return {
      result: 'needs_review',
      gatewayOrder,
    }

  }

  // Find Captured Payments

  const capturedPayments = attempts.filter(
    (payment) => payment.status === 'captured'
  )

  // More Than One Captured Payment

  if (capturedPayments.length > 1) {

    return {
      result: 'needs_review',
      gatewayOrder,
    }

  }

  // One Captured Payment Found

  if (capturedPayments.length === 1) {

    const capturedPayment = capturedPayments[0]

    if (
      gatewayOrder.status !== 'paid' ||
      attempts.some(
        (payment) =>
          payment.id !== capturedPayment.id &&
          payment.status !== 'failed'
      )
    ) {

      return {
        result: 'needs_review',
        gatewayOrder,
      }

    }

    // Independently Fetch and Validate Payment

    const verifiedPayment =
      await fetchAndValidateGatewayPayment(
        {
          gatewayOrderId,

          paymentId: capturedPayment.id,

          amountPaise,
        },
        razorpay
      )

    return {

      result: 'captured',

      gatewayOrder,

      verifiedPayment,

    }
  }

  // Paid Order Without a Valid Captured Payment

  if (gatewayOrder.status === 'paid') {

    return {
      result: 'needs_review',
      gatewayOrder,
    }

  }

  // Check for Pending Payment Attempts

  const hasPendingPayment = attempts.some(
    (payment) =>
      ['created', 'authorized']
        .includes(payment.status)
  )

  if (hasPendingPayment) {

    return {
      result: 'pending',
      gatewayOrder,
    }

  }

  // No Captured Payment Observed

  return {

    result: 'no_capture_observed',

    gatewayOrder,

  }
}

// =========================================
// FETCH AND VALIDATE EXISTING GATEWAY ORDER
// =========================================

export async function fetchAndValidateGatewayOrder(
  {
    gatewayOrderId,
    amountPaise,
    receipt,
  },
  gatewayClient = null
) {

  // Validate expected gateway order ID

  if (
    typeof gatewayOrderId !== 'string' ||
    !/^order_[a-zA-Z0-9]+$/.test(gatewayOrderId)
  ) {

    throw new Error(
      'Invalid Razorpay order ID.'
    )

  }

  // Validate expected payment amount

  if (
    !Number.isSafeInteger(amountPaise) ||
    amountPaise <= 0
  ) {

    throw new Error(
      'Invalid expected payment amount.'
    )

  }

  // Validate expected receipt

  if (
    typeof receipt !== 'string' ||
    !/^[a-zA-Z0-9_-]{1,40}$/.test(receipt)
  ) {

    throw new Error(
      'Invalid payment receipt.'
    )

  }

  const razorpay =
    gatewayClient || createRazorpayClient()

  // Retrieve existing Razorpay order

  let order

  try {

    order = await razorpay.orders.fetch(
      gatewayOrderId
    )

  } catch {

    throw new Error(
      'Unable to retrieve Razorpay order.'
    )

  }

  // Validate gateway response

  if (!order || order.entity !== 'order') {

    throw new Error(
      'Invalid gateway order response.'
    )

  }

  if (order.id !== gatewayOrderId) {

    throw new Error(
      'Gateway order ID mismatch.'
    )

  }

  if (order.amount !== amountPaise) {

    throw new Error(
      'Gateway order amount mismatch.'
    )

  }

  if (order.currency !== 'INR') {

    throw new Error(
      'Gateway order currency mismatch.'
    )

  }

  if (order.receipt !== receipt) {

    throw new Error(
      'Gateway order receipt mismatch.'
    )

  }

  if (
    !['created', 'attempted', 'paid']
      .includes(order.status)
  ) {

    throw new Error(
      'Unexpected gateway order status.'
    )

  }

  // Validate paid and outstanding amounts

  if (
    !Number.isSafeInteger(order.amount_paid) ||
    !Number.isSafeInteger(order.amount_due) ||
    order.amount_paid < 0 ||
    order.amount_due < 0 ||
    order.amount_paid + order.amount_due !== amountPaise
  ) {

    throw new Error(
      'Invalid gateway payment totals.'
    )

  }

  if (
    order.partial_payment === true ||
    (
      order.status !== 'paid' &&
      order.amount_paid !== 0
    ) ||
    (
      order.status === 'paid' &&
      (
        order.amount_paid !== amountPaise ||
        order.amount_due !== 0
      )
    )
  ) {

    throw new Error(
      'Gateway order requires manual review.'
    )

  }

  // Return validated order information only

  return {

    gatewayOrderId: order.id,

    amountPaise: order.amount,

    amountPaidPaise: order.amount_paid,

    amountDuePaise: order.amount_due,

    currency: order.currency,

    receipt: order.receipt,

    status: order.status,

  }
}