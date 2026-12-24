import { paymentService } from './paymentService.js'

const CHECKOUT_SCRIPT =
  'https://checkout.razorpay.com/v1/checkout.js'

let scriptPromise = null

let checkoutInProgress = false

// =========================================
// LOAD RAZORPAY CHECKOUT
// =========================================

function loadRazorpayCheckout() {
  if (typeof window.Razorpay === 'function') {
    return Promise.resolve(window.Razorpay)
  }

  if (scriptPromise) {
    return scriptPromise
  }

  scriptPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script')

    script.src = CHECKOUT_SCRIPT
    script.async = true

    const fail = () => {
      clearTimeout(timeout)
      script.remove()

      reject(
        new Error(
          'Unable to load payment checkout. Check your internet connection.'
        )
      )
    }

    const timeout = setTimeout(fail, 15000)

    script.onload = () => {
      clearTimeout(timeout)

      if (typeof window.Razorpay === 'function') {
        resolve(window.Razorpay)
      } else {
        fail()
      }
    }

    script.onerror = fail

    document.head.appendChild(script)

  }).catch((error) => {
    scriptPromise = null
    throw error
  })

  return scriptPromise
}

// =========================================
// OPEN UPI CHECKOUT
// =========================================

function openCheckout(Razorpay, gatewayOrder) {
  return new Promise((resolve) => {

    let paymentSubmitted = false

    const options = {
      key: gatewayOrder.keyId,

      amount: gatewayOrder.amount,

      currency: gatewayOrder.currency,

      order_id: gatewayOrder.razorpayOrderId,

      name: 'Syntu Ksiar',

      description: 'Order Payment',

      // Website theme

      theme: {
        color: '#214A36',
      },

      // Disable retries inside checkout
      // until payment reconciliation is implemented

      retry: {
        enabled: false,
      },

      // Display UPI only

      config: {
        display: {
          blocks: {
            upi: {
              name: 'Pay using UPI',

              instruments: [
                { method: 'upi' },
              ],
            },
          },

          sequence: ['block.upi'],

          preferences: {
            show_default_blocks: false,
          },
        },
      },

      // Receive payment response

      handler: (response) => {
        paymentSubmitted = true

        resolve({
          outcome: 'submitted',
          response,
        })
      },

      // Handle closed checkout

      modal: {
        confirm_close: true,

        ondismiss: () => {
          if (!paymentSubmitted) {
            resolve({
              outcome: 'not_confirmed',

              message:
                'Checkout closed. Check your payment status.',
            })
          }
        },
      },
    }

    const razorpay = new Razorpay(options)

    razorpay.open()
  })
}

// =========================================
// RAZORPAY CHECKOUT SERVICE
// =========================================

export const razorpayCheckoutService = {

  async startUpiPayment(orderId) {

    if (checkoutInProgress) {
      throw new Error(
        'A payment is already in progress.'
      )
    }

    checkoutInProgress = true

    try {

      // Check current payment status

      const status =
        await paymentService.getPaymentStatus(orderId)

      // Already verified payment

      if (
        status.paymentStatus === 'paid' &&
        status.gatewayStatus === 'paid'
      ) {
        return {
          outcome: 'paid',
          message: 'Payment is already verified.',
        }
      }

      // Payment must be eligible

      if (!status.canPay) {
        throw new Error(
          'Payment is currently unavailable for this order.'
        )
      }

      // Do not reopen previous payment attempts
      // until reconciliation is implemented

      if (status.gatewayStatus !== 'not_created') {
        throw new Error(
          'An existing payment order requires verification before retrying.'
        )
      }

      // Load official Razorpay Checkout

      const Razorpay = await loadRazorpayCheckout()

      // Create payment order through backend

      const gatewayOrder =
        await paymentService.createOrder(orderId)

      // Open Razorpay payment window

      const checkoutResult =
        await openCheckout(Razorpay, gatewayOrder)

      if (checkoutResult.outcome !== 'submitted') {
        return checkoutResult
      }

      // Verify the payment with backend

      try {

        const verification =
          await paymentService.verifyPayment(
            orderId,
            checkoutResult.response
          )

        if (
          verification.success === true &&
          verification.paymentStatus === 'paid'
        ) {
          return {
            outcome: 'paid',

            message:
              'UPI payment verified successfully.',
          }
        }

        return {
          outcome: 'pending',

          paymentStatus:
            verification.paymentStatus,

          message:
            verification.message ||
            'Payment confirmation is pending.',
        }

      } catch {

        return {
          outcome: 'pending',

          message:
            'Payment has not been confirmed. Check your payment status before attempting another payment.',
        }
      }

    } finally {

      checkoutInProgress = false

    }
  },
}