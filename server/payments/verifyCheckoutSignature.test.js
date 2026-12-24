import test from 'node:test'
import assert from 'node:assert/strict'
import { createHmac } from 'node:crypto'

import {
  verifyCheckoutSignature,
} from './verifyCheckoutSignature.js'

// Local testing values only

const secret = 'local-test-secret'
const orderId = 'order_test001'
const paymentId = 'pay_test001'

const signature = createHmac('sha256', secret)
  .update(`${orderId}|${paymentId}`)
  .digest('hex')

// Test 1: Valid signature

test('Accept valid payment signature', () => {
  assert.equal(
    verifyCheckoutSignature({
      orderId,
      paymentId,
      signature,
      secret,
    }),
    true
  )
})

// Test 2: Invalid signature

test('Reject invalid payment signature', () => {
  assert.equal(
    verifyCheckoutSignature({
      orderId,
      paymentId,
      signature: 'invalid-signature',
      secret,
    }),
    false
  )
})

// Test 3: Modified order ID

test('Reject modified order ID', () => {
  assert.equal(
    verifyCheckoutSignature({
      orderId: 'order_fake001',
      paymentId,
      signature,
      secret,
    }),
    false
  )
})

// Test 4: Modified payment ID

test('Reject modified payment ID', () => {
  assert.equal(
    verifyCheckoutSignature({
      orderId,
      paymentId: 'pay_fake001',
      signature,
      secret,
    }),
    false
  )
})

// Test 5: Incorrect secret

test('Reject incorrect secret', () => {
  assert.equal(
    verifyCheckoutSignature({
      orderId,
      paymentId,
      signature,
      secret: 'wrong-secret',
    }),
    false
  )
})