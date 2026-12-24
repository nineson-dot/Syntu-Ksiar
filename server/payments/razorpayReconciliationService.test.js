import test from 'node:test'
import assert from 'node:assert/strict'

import {
  fetchAndValidateGatewayOrder,
  inspectGatewayOrderPayments,
} from './razorpayReconciliationService.js'


// =========================================
// PAYMENT ATTEMPT RECONCILIATION TESTS
// =========================================

const validPayment = {

  entity: 'payment',

  id: 'pay_Test123',

  order_id: 'order_Test123',

  amount: 25000,

  currency: 'INR',

  method: 'upi',

  status: 'captured',

  captured: true,

  amount_refunded: 0,

  refund_status: null,

}

function mockReconciliationClient({
  orderOverrides = {},
  attempts = [],
  paymentOverrides = {},
} = {}) {

  return {

    orders: {

      fetch: async () => ({
        ...validOrder,
        ...orderOverrides,
      }),

      fetchPayments: async () => ({
        entity: 'collection',
        count: attempts.length,
        items: attempts,
      }),

    },

    payments: {

      fetch: async (paymentId) => ({
        ...attempts.find(
          (payment) => payment.id === paymentId
        ),
        ...paymentOverrides,
      }),

    },

  }
}

// No Payment Attempts

test('Report no captured payment observed', async () => {

  const result =
    await inspectGatewayOrderPayments(
      expected,
      mockReconciliationClient()
    )

  assert.equal(
    result.result,
    'no_capture_observed'
  )

})

// Failed Payment

test('Report failed payment without capture', async () => {

  const result =
    await inspectGatewayOrderPayments(
      expected,

      mockReconciliationClient({

        orderOverrides: {
          status: 'attempted',
        },

        attempts: [
          {
            ...validPayment,
            status: 'failed',
            captured: false,
          },
        ],

      })
    )

  assert.equal(
    result.result,
    'no_capture_observed'
  )

})

// Authorized Payment

test('Detect authorized payment pending capture', async () => {

  const result =
    await inspectGatewayOrderPayments(
      expected,

      mockReconciliationClient({

        orderOverrides: {
          status: 'attempted',
        },

        attempts: [
          {
            ...validPayment,
            status: 'authorized',
            captured: false,
          },
        ],

      })
    )

  assert.equal(result.result, 'pending')

})

// Captured UPI Payment

test('Recover valid captured UPI payment', async () => {

  const result =
    await inspectGatewayOrderPayments(
      expected,

      mockReconciliationClient({

        orderOverrides: {
          status: 'paid',
          amount_paid: 25000,
          amount_due: 0,
        },

        attempts: [validPayment],

      })
    )

  assert.equal(result.result, 'captured')

  assert.equal(
    result.verifiedPayment.gatewayPaymentId,
    'pay_Test123'
  )

})

// Multiple Captured Payments

test('Detect multiple captured payments', async () => {

  const result =
    await inspectGatewayOrderPayments(
      expected,

      mockReconciliationClient({

        orderOverrides: {
          status: 'paid',
          amount_paid: 25000,
          amount_due: 0,
        },

        attempts: [
          validPayment,
          {
            ...validPayment,
            id: 'pay_Test456',
          },
        ],

      })
    )

  assert.equal(result.result, 'needs_review')

})

// Refunded Payment

test('Detect refunded payment', async () => {

  const result =
    await inspectGatewayOrderPayments(
      expected,

      mockReconciliationClient({

        orderOverrides: {
          status: 'paid',
          amount_paid: 25000,
          amount_due: 0,
        },

        attempts: [
          {
            ...validPayment,
            status: 'refunded',
            amount_refunded: 25000,
            refund_status: 'full',
          },
        ],

      })
    )

  assert.equal(result.result, 'needs_review')

})

// Incorrect Payment Amount

test('Detect payment amount mismatch', async () => {

  const result =
    await inspectGatewayOrderPayments(
      expected,

      mockReconciliationClient({

        attempts: [
          {
            ...validPayment,
            amount: 10000,
          },
        ],

      })
    )

  assert.equal(result.result, 'needs_review')

})

// Duplicate Payment ID

test('Reject duplicate payment attempt IDs', async () => {

  await assert.rejects(

    inspectGatewayOrderPayments(
      expected,

      mockReconciliationClient({

        attempts: [
          validPayment,
          validPayment,
        ],

      })
    ),

    /Invalid or duplicate payment attempt/

  )

})

// Paid Order Without Captured Payment

test('Detect paid order without captured payment', async () => {

  const result =
    await inspectGatewayOrderPayments(
      expected,

      mockReconciliationClient({

        orderOverrides: {
          status: 'paid',
          amount_paid: 25000,
          amount_due: 0,
        },

        attempts: [],

      })
    )

  assert.equal(result.result, 'needs_review')

})

// Independent Verification Failure

test('Reject invalid independently fetched payment', async () => {

  await assert.rejects(

    inspectGatewayOrderPayments(
      expected,

      mockReconciliationClient({

        orderOverrides: {
          status: 'paid',
          amount_paid: 25000,
          amount_due: 0,
        },

        attempts: [validPayment],

        paymentOverrides: {
          amount: 5000,
        },

      })
    )

  )

})

// Expected order information

const expected = {
  gatewayOrderId: 'order_Test123',
  amountPaise: 25000,
  receipt: 'SK-test123',
}

// Valid Razorpay response

const validOrder = {
  entity: 'order',
  id: 'order_Test123',
  amount: 25000,
  amount_paid: 0,
  amount_due: 25000,
  currency: 'INR',
  receipt: 'SK-test123',
  status: 'created',
}

// Mock Razorpay client

function mockClient(overrides = {}) {

  return {
    orders: {
      fetch: async () => ({
        ...validOrder,
        ...overrides,
      }),
    },
  }

}

// =========================================
// TEST CASES
// =========================================

test('Accept valid created order', async () => {

  const result =
    await fetchAndValidateGatewayOrder(
      expected,
      mockClient()
    )

  assert.equal(result.status, 'created')
  assert.equal(result.amountPaise, 25000)

})

test('Accept valid attempted order', async () => {

  const result =
    await fetchAndValidateGatewayOrder(
      expected,
      mockClient({
        status: 'attempted',
      })
    )

  assert.equal(result.status, 'attempted')

})

test('Accept valid paid order metadata', async () => {

  const result =
    await fetchAndValidateGatewayOrder(
      expected,
      mockClient({
        status: 'paid',
        amount_paid: 25000,
        amount_due: 0,
      })
    )

  assert.equal(result.status, 'paid')
  assert.equal(result.amountPaidPaise, 25000)

})

test('Reject incorrect gateway order ID', async () => {

  await assert.rejects(
    fetchAndValidateGatewayOrder(
      expected,
      mockClient({
        id: 'order_Wrong123',
      })
    ),
    /Gateway order ID mismatch/
  )

})

test('Reject incorrect gateway amount', async () => {

  await assert.rejects(
    fetchAndValidateGatewayOrder(
      expected,
      mockClient({
        amount: 50000,
      })
    ),
    /Gateway order amount mismatch/
  )

})

test('Reject incorrect gateway currency', async () => {

  await assert.rejects(
    fetchAndValidateGatewayOrder(
      expected,
      mockClient({
        currency: 'USD',
      })
    ),
    /Gateway order currency mismatch/
  )

})

test('Reject incorrect receipt', async () => {

  await assert.rejects(
    fetchAndValidateGatewayOrder(
      expected,
      mockClient({
        receipt: 'wrong-receipt',
      })
    ),
    /Gateway order receipt mismatch/
  )

})

test('Reject unexpected gateway status', async () => {

  await assert.rejects(
    fetchAndValidateGatewayOrder(
      expected,
      mockClient({
        status: 'unknown',
      })
    ),
    /Unexpected gateway order status/
  )

})

test('Reject inconsistent payment totals', async () => {

  await assert.rejects(
    fetchAndValidateGatewayOrder(
      expected,
      mockClient({
        amount_paid: 10000,
        amount_due: 20000,
      })
    ),
    /Invalid gateway payment totals/
  )

})

test('Reject partial payment order', async () => {

  await assert.rejects(
    fetchAndValidateGatewayOrder(
      expected,
      mockClient({
        partial_payment: true,
      })
    ),
    /Gateway order requires manual review/
  )

})

test('Reject paid order with outstanding amount', async () => {

  await assert.rejects(
    fetchAndValidateGatewayOrder(
      expected,
      mockClient({
        status: 'paid',
        amount_paid: 20000,
        amount_due: 5000,
      })
    ),
    /Gateway order requires manual review/
  )

})

test('Handle Razorpay API failure', async () => {

  const failingClient = {

    orders: {

      fetch: async () => {

        throw new Error('Network error')

      },

    },

  }

  await assert.rejects(
    fetchAndValidateGatewayOrder(
      expected,
      failingClient
    ),
    /Unable to retrieve Razorpay order/
  )

})