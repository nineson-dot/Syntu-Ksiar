import {
  createHmac,
  timingSafeEqual,
} from 'node:crypto'

export function verifyCheckoutSignature({
  orderId,
  paymentId,
  signature,
  secret,
}) {
  // Validate required information

  if (
    typeof orderId !== 'string' ||
    !orderId ||
    typeof paymentId !== 'string' ||
    !paymentId ||
    typeof secret !== 'string' ||
    !secret ||
    typeof signature !== 'string' ||
    !/^[a-fA-F0-9]{64}$/.test(signature)
  ) {
    return false
  }

  // Generate expected payment signature

  const expectedSignature = createHmac(
    'sha256',
    secret
  )
    .update(`${orderId}|${paymentId}`)
    .digest()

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