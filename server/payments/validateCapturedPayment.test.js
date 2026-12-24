import test from 'node:test'
import assert from 'node:assert/strict'

import {
  validateCapturedPayment,
} from './validateCapturedPayment.js'

// Simulated payment of ₹500

const validPayment = {
  id: 'pay_test001',
  order_id: 'order_test001',
  amount: 50000,
  currency: 'INR',
  method: 'upi',
  status: 'captured',
  captured: true,
  amount_refunded: 0,
  refund_status: null,
}

const expectedDetails = {
  expectedOrderId: 'order_test001',
  expectedPaymentId: 'pay_test001',
  expectedAmountPaise: 50000,
}

// Test valid UPI payment

test('Accept valid captured UPI payment', () => {
  assert.equal(
    validateCapturedPayment({
      payment: validPayment,
      ...expectedDetails,
    }),
    true
  )
})

// Invalid payment test cases

const invalidPayments = [
  {
    name: 'Reject incorrect payment ID',
    changes: { id: 'pay_fake001' },
  },
  {
    name: 'Reject incorrect order ID',
    changes: { order_id: 'order_fake001' },
  },
  {
    name: 'Reject incorrect payment amount',
    changes: { amount: 10000 },
  },
  {
    name: 'Reject incorrect currency',
    changes: { currency: 'USD' },
  },
  {
    name: 'Reject card payment',
    changes: { method: 'card' },
  },
  {
    name: 'Reject failed payment',
    changes: { status: 'failed' },
  },
  {
    name: 'Reject unauthorized capture status',
    changes: { captured: false },
  },
  {
    name: 'Reject refunded payment',
    changes: {
      amount_refunded: 50000,
      refund_status: 'full',
    },
  },
  {
    name: 'Reject partially refunded payment',
    changes: {
      amount_refunded: 10000,
      refund_status: 'partial',
    },
  },
]

// Run all invalid payment tests

for (const item of invalidPayments) {
  test(item.name, () => {
    assert.equal(
      validateCapturedPayment({
        payment: {
          ...validPayment,
          ...item.changes,
        },
        ...expectedDetails,
      }),
      false
    )
  })
}

// Reject missing payment

test('Reject missing payment', () => {
  assert.equal(
    validateCapturedPayment({
      payment: null,
      ...expectedDetails,
    }),
    false
  )
})

// Reject invalid expected amount

test('Reject invalid expected amount', () => {
  assert.equal(
    validateCapturedPayment({
      payment: validPayment,
      ...expectedDetails,
      expectedAmountPaise: 0,
    }),
    false
  )
})