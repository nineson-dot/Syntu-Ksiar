import test from 'node:test'
import assert from 'node:assert/strict'
import { createHmac } from 'node:crypto'

import {
  verifyWebhookSignature,
} from './verifyWebhookSignature.js'

// Local simulation only

const secret = 'local-webhook-test-secret'

const rawBody = Buffer.from(
  '{"event":"payment.captured"}'
)

const signature = createHmac('sha256', secret)
  .update(rawBody)
  .digest('hex')

const validDetails = {
  rawBody,
  signature,
  secret,
}

// Test valid webhook

test('Accept valid webhook signature', () => {

  assert.equal(
    verifyWebhookSignature(validDetails),
    true
  )
})

// Invalid webhook test cases

const invalidCases = [
  {
    name: 'Reject modified webhook payload',
    changes: {
      rawBody: Buffer.from(
        '{"event":"payment.failed"}'
      ),
    },
  },
  {
    name: 'Reject invalid webhook signature',
    changes: {
      signature: 'invalid-signature',
    },
  },
  {
    name: 'Reject incorrect webhook secret',
    changes: {
      secret: 'wrong-secret',
    },
  },
  {
    name: 'Reject parsed JSON body',
    changes: {
      rawBody: {
        event: 'payment.captured',
      },
    },
  },
  {
    name: 'Reject empty request body',
    changes: {
      rawBody: Buffer.alloc(0),
    },
  },
]

for (const item of invalidCases) {

  test(item.name, () => {

    assert.equal(
      verifyWebhookSignature({
        ...validDetails,
        ...item.changes,
      }),
      false
    )
  })
}