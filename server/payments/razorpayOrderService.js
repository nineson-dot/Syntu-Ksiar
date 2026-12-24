import {
  createRazorpayClient,
} from './razorpayClient.js'

// Create Razorpay payment order

export async function createGatewayOrder({
  amountPaise,
  receipt,
}, gatewayClient = null) {

  // Validate payment amount

  if (
    !Number.isSafeInteger(amountPaise) ||
    amountPaise <= 0
  ) {
    throw new Error(
      'Invalid payment amount.'
    )
  }

  // Validate internal receipt reference

  if (
    typeof receipt !== 'string' ||
    !/^[a-zA-Z0-9_-]{1,40}$/.test(receipt)
  ) {
    throw new Error(
      'Invalid payment receipt.'
    )
  }

  // Initialize Razorpay client

  const razorpay =
    gatewayClient || createRazorpayClient()

  // Create payment order

  const order = await razorpay.orders.create({
    amount: amountPaise,
    currency: 'INR',
    receipt,
    partial_payment: false,
  })

  // Validate gateway response

  if (
    !order ||
    typeof order.id !== 'string' ||
    !order.id.startsWith('order_') ||
    order.amount !== amountPaise ||
    order.currency !== 'INR' ||
    order.receipt !== receipt ||
    order.status !== 'created'
  ) {
    throw new Error(
      'Unexpected Razorpay order response.'
    )
  }

  // Return verified order information

  return {
    gatewayOrderId: order.id,
    amountPaise: order.amount,
    currency: order.currency,
    receipt: order.receipt,
    status: order.status,
  }
}