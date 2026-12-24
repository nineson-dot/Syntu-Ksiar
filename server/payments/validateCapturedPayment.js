// Validate captured Razorpay UPI payment

export function validateCapturedPayment({
  payment,
  expectedOrderId,
  expectedPaymentId,
  expectedAmountPaise,
}) {
  // Validate required parameters

  if (
    !payment ||
    typeof payment !== 'object' ||
    typeof expectedOrderId !== 'string' ||
    !expectedOrderId ||
    typeof expectedPaymentId !== 'string' ||
    !expectedPaymentId ||
    !Number.isSafeInteger(expectedAmountPaise) ||
    expectedAmountPaise <= 0
  ) {
    return false
  }

  // Validate payment information

  return (
    payment.id === expectedPaymentId &&
    payment.order_id === expectedOrderId &&
    payment.amount === expectedAmountPaise &&
    payment.currency === 'INR' &&
    payment.method === 'upi' &&
    payment.status === 'captured' &&
    payment.captured === true &&
    payment.amount_refunded === 0 &&
    payment.refund_status === null
  )
}