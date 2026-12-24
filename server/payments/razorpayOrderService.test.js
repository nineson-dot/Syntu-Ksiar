import test from 'node:test'
import assert from 'node:assert/strict'

import {
  createGatewayOrder,
} from './razorpayOrderService.js'

// Simulated order information

const orderDetails = {
  amountPaise: 50000,
  receipt: 'SK-TEST-001',
}

const validResponse = {
  id: 'order_test001',
  amount: 50000,
  currency: 'INR',
  receipt: 'SK-TEST-001',
  status: 'created',
}

// Simulated Razorpay client

function createMockClient(response = validResponse) {
  return {
    orders: {
      create: async () => response,
    },
  }
}

// Test successful order creation

test('Create valid Razorpay order', async () => {

  const mockClient = {
    orders: {
      create: async (options) => {

        assert.deepEqual(options, {
          amount: 50000,
          currency: 'INR',
          receipt: 'SK-TEST-001',
          partial_payment: false,
        })

        return validResponse
      },
    },
  }

  const result = await createGatewayOrder(
    orderDetails,
    mockClient
  )

  assert.deepEqual(result, {
    gatewayOrderId: 'order_test001',
    amountPaise: 50000,
    currency: 'INR',
    receipt: 'SK-TEST-001',
    status: 'created',
  })
})

// Test invalid amounts

test('Reject zero payment amount', async () => {

  await assert.rejects(
    createGatewayOrder(
      {
        ...orderDetails,
        amountPaise: 0,
      },
      createMockClient()
    ),
    /Invalid payment amount/
  )
})

test('Reject fractional paise amount', async () => {

  await assert.rejects(
    createGatewayOrder(
      {
        ...orderDetails,
        amountPaise: 500.50,
      },
      createMockClient()
    ),
    /Invalid payment amount/
  )
})

// Test invalid receipt

test('Reject invalid payment receipt', async () => {

  await assert.rejects(
    createGatewayOrder(
      {
        ...orderDetails,
        receipt: 'a'.repeat(41),
      },
      createMockClient()
    ),
    /Invalid payment receipt/
  )
})

// Test invalid gateway responses

const invalidResponses = [
  {
    name: 'Reject invalid gateway order ID',
    changes: { id: 'invalid001' },
  },
  {
    name: 'Reject incorrect gateway amount',
    changes: { amount: 10000 },
  },
  {
    name: 'Reject incorrect gateway currency',
    changes: { currency: 'USD' },
  },
  {
    name: 'Reject incorrect gateway receipt',
    changes: { receipt: 'WRONG-001' },
  },
  {
    name: 'Reject unexpected gateway status',
    changes: { status: 'paid' },
  },
]

for (const item of invalidResponses) {

  test(item.name, async () => {

    const mockClient = createMockClient({
      ...validResponse,
      ...item.changes,
    })

    await assert.rejects(
      createGatewayOrder(
        orderDetails,
        mockClient
      ),
      /Unexpected Razorpay order response/
    )
  })
}

// Test gateway failure without automatic retry

test('Handle gateway failure without retry', async () => {

  let requestCount = 0

  const mockClient = {
    orders: {
      create: async () => {

        requestCount++

        throw new Error(
          'Gateway unavailable'
        )
      },
    },
  }

  await assert.rejects(
    createGatewayOrder(
      orderDetails,
      mockClient
    ),
    /Gateway unavailable/
  )

  assert.equal(requestCount, 1)
})