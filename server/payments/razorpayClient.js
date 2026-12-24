import Razorpay from 'razorpay'

// Create Razorpay client when needed

export function createRazorpayClient() {

  const mode =
    process.env.RAZORPAY_MODE?.trim() || 'test'

  const keyId =
    process.env.RAZORPAY_KEY_ID?.trim()

  const keySecret =
    process.env.RAZORPAY_KEY_SECRET?.trim()

  // Validate payment environment

  if (!['test', 'live'].includes(mode)) {
    throw new Error(
      'Invalid Razorpay payment mode.'
    )
  }

  // Validate credentials

  if (!keyId || !keySecret) {
    throw new Error(
      'Razorpay credentials are not configured.'
    )
  }

  // Prevent mixing test and live credentials

  const expectedPrefix =
    mode === 'live'
      ? 'rzp_live_'
      : 'rzp_test_'

  if (!keyId.startsWith(expectedPrefix)) {
    throw new Error(
      'Razorpay API key does not match payment mode.'
    )
  }

  // Initialize Razorpay SDK

  return new Razorpay({
    key_id: keyId,
    key_secret: keySecret,
  })
}