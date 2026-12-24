import test from 'node:test'
import assert from 'node:assert/strict'

import {
  fetchAndValidateGatewayPayment,
} from './razorpayPaymentService.js'

// Expected payment information

const expectedDetails = {
  gatewayOrderId: 'order_test001',
  paymentId: 'pay_test001',
  amountPaise: 50000,
}

// Simulated Razorpay payment response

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

// Mock Razorpay client

function createMockClient(payment = validPayment) {

  return {
    payments: {
      fetch: async (paymentId) => {

        assert.equal(
          paymentId,
          'pay_test001'
        )

        return payment
      },
    },
  }
}

// Test successful payment verification

test('Retrieve and validate captured UPI payment', async () => {

  const result =
    await fetchAndValidateGatewayPayment(
      expectedDetails,
      createMockClient()
    )

  assert.deepEqual(result, {
    gatewayOrderId: 'order_test001',
    gatewayPaymentId: 'pay_test001',
    amountPaise: 50000,
    currency: 'INR',
    method: 'upi',
    status: 'captured',
  })
})

// Test invalid input

test('Reject invalid gateway order ID', async () => {

  await assert.rejects(
    fetchAndValidateGatewayPayment(
      {
        ...expectedDetails,
        gatewayOrderId: 'invalid-order',
      },
      createMockClient()
    ),
    /Invalid Razorpay order ID/
  )
})

test('Reject invalid payment ID', async () => {

  await assert.rejects(
    fetchAndValidateGatewayPayment(
      {
        ...expectedDetails,
        paymentId: 'invalid-payment',
      },
      createMockClient()
    ),
    /Invalid Razorpay payment ID/
  )
})

test('Reject invalid expected amount', async () => {

  await assert.rejects(
    fetchAndValidateGatewayPayment(
      {
        ...expectedDetails,
        amountPaise: 0,
      },
      createMockClient()
    ),
    /Invalid expected payment amount/
  )
})

// Test invalid payment responses

const invalidPayments = [
  {
    name: 'Reject payment belonging to another order',
    changes: {
      order_id: 'order_other001',
    },
  },
  {
    name: 'Reject incorrect payment amount',
    changes: {
      amount: 10000,
    },
  },
  {
    name: 'Reject uncaptured payment',
    changes: {
      status: 'authorized',
      captured: false,
    },
  },
  {
    name: 'Reject non-UPI payment',
    changes: {
      method: 'card',
    },
  },
  {
    name: 'Reject refunded payment',
    changes: {
      amount_refunded: 50000,
      refund_status: 'full',
    },
  },
]

for (const item of invalidPayments) {

  test(item.name, async () => {

    const mockClient = createMockClient({
      ...validPayment,
      ...item.changes,
    })

    await assert.rejects(
      fetchAndValidateGatewayPayment(
        expectedDetails,
        mockClient
      ),
      /Payment not eligible for fulfilment/
    )
  })
}

// Test Razorpay API failure

test('Handle Razorpay API failure', async () => {

  const mockClient = {
    payments: {
      fetch: async () => {

        throw new Error(
          'Gateway unavailable'
        )
      },
    },
  }

  await assert.rejects(
    fetchAndValidateGatewayPayment(
      expectedDetails,
      mockClient
    ),
    /Gateway unavailable/
  )
})