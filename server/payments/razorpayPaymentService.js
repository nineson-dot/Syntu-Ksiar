import {
  createRazorpayClient,
} from './razorpayClient.js'

import {
  validateCapturedPayment,
} from './validateCapturedPayment.js'

// Retrieve and verify Razorpay payment

export async function fetchAndValidateGatewayPayment({
  gatewayOrderId,
  paymentId,
  amountPaise,
}, gatewayClient = null) {

  // Validate gateway order ID

  if (
    typeof gatewayOrderId !== 'string' ||
    !/^order_[a-zA-Z0-9]+$/.test(gatewayOrderId)
  ) {
    throw new Error(
      'Invalid Razorpay order ID.'
    )
  }

  // Validate payment ID

  if (
    typeof paymentId !== 'string' ||
    !/^pay_[a-zA-Z0-9]+$/.test(paymentId)
  ) {
    throw new Error(
      'Invalid Razorpay payment ID.'
    )
  }

  // Validate expected amount

  if (
    !Number.isSafeInteger(amountPaise) ||
    amountPaise <= 0
  ) {
    throw new Error(
      'Invalid expected payment amount.'
    )
  }

  // Initialize Razorpay client

  const razorpay =
    gatewayClient || createRazorpayClient()

  // Retrieve payment directly from Razorpay

  const payment =
    await razorpay.payments.fetch(paymentId)

  // Validate actual payment information

  const isValid = validateCapturedPayment({
    payment,
    expectedOrderId: gatewayOrderId,
    expectedPaymentId: paymentId,
    expectedAmountPaise: amountPaise,
  })

  // Reject payments that are not eligible

  if (!isValid) {
    throw new Error(
      'Payment not eligible for fulfilment.'
    )
  }

  // Return verified payment information

  return {
    gatewayOrderId: payment.order_id,
    gatewayPaymentId: payment.id,
    amountPaise: payment.amount,
    currency: payment.currency,
    method: payment.method,
    status: payment.status,
  }
}