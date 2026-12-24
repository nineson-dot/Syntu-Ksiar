import {
  createHmac,
  timingSafeEqual,
} from 'node:crypto'

// Verify incoming Razorpay webhook signature

export function verifyWebhookSignature({
  rawBody,
  signature,
  secret,
}) {

  // Validate raw request body

  if (
    !Buffer.isBuffer(rawBody) ||
    rawBody.length === 0
  ) {
    return false
  }

  // Validate signature and webhook secret

  if (
    typeof secret !== 'string' ||
    !secret ||
    typeof signature !== 'string' ||
    !/^[a-fA-F0-9]{64}$/.test(signature)
  ) {
    return false
  }

  // Generate expected signature

  const expectedSignature = createHmac(
    'sha256',
    secret
  )
    .update(rawBody)
    .digest()

  // Convert received signature

  const receivedSignature = Buffer.from(
    signature,
    'hex'
  )

  // Securely compare signatures

  return timingSafeEqual(
    expectedSignature,
    receivedSignature
  )
}