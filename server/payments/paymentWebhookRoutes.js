import express from 'express'

import {
  createRazorpayClient,
} from './razorpayClient.js'

import {
  verifyWebhookSignature,
} from './verifyWebhookSignature.js'

import {
  fetchAndValidateGatewayPayment,
} from './razorpayPaymentService.js'

// Create Razorpay webhook router

export function createPaymentWebhookRouter({
  supabaseAdmin,
}) {

  const router = express.Router()

  router.post(
    '/webhook',

    // Preserve original request body

    express.raw({
      type: 'application/json',
      limit: '128kb',
      inflate: false,
    }),

    async (req, res) => {

      // Webhook availability

      if (
        process.env.RAZORPAY_WEBHOOK_ENABLED !== 'true'
      ) {

        return res.status(503).json({
          message: 'Webhook is currently unavailable.',
        })

      }

      const mode =
        process.env.RAZORPAY_MODE?.trim()

      const secret =
        process.env.RAZORPAY_WEBHOOK_SECRET

      if (
        !['test', 'live'].includes(mode) ||
        !secret
      ) {

        return res.status(503).json({
          message: 'Webhook is not configured.',
        })

      }

      // Retrieve Razorpay webhook headers

      const signature =
        req.get('X-Razorpay-Signature')

      const eventId =
        req.get('X-Razorpay-Event-Id')

      // Verify signature before parsing JSON

      const validSignature =
        verifyWebhookSignature({
          rawBody: req.body,
          signature,
          secret,
        })

      if (!validSignature) {

        return res.status(400).json({
          message: 'Invalid webhook signature.',
        })

      }

      // Validate event ID

      if (
        typeof eventId !== 'string' ||
        !eventId.trim() ||
        eventId.length > 200
      ) {

        return res.status(400).json({
          message: 'Invalid webhook event ID.',
        })

      }

      // Parse verified webhook body

      let payload

      try {

        payload = JSON.parse(
          req.body.toString('utf8')
        )

      } catch {

        return res.status(400).json({
          message: 'Invalid webhook payload.',
        })

      }

      // Validate supported event

      const eventType = payload?.event

      if (
        !['payment.captured', 'order.paid']
          .includes(eventType)
      ) {

        return res.json({
          received: true,
          ignored: true,
        })

      }

      // Retrieve payment entity

      const payment =
        payload?.payload?.payment?.entity

      const gatewayPaymentId =
        payment?.id

      const gatewayOrderId =
        payment?.order_id

      if (
        typeof gatewayPaymentId !== 'string' ||
        !/^pay_[a-zA-Z0-9]+$/.test(gatewayPaymentId) ||
        typeof gatewayOrderId !== 'string' ||
        !/^order_[a-zA-Z0-9]+$/.test(gatewayOrderId)
      ) {

        return res.status(400).json({
          message: 'Invalid webhook payment details.',
        })

      }

      try {

        // Retrieve trusted gateway order

        const {
          data: gatewayOrder,
          error: gatewayError,
        } = await supabaseAdmin
          .from('payment_gateway_orders')
          .select(`
            payment_id,
            gateway_order_id,
            amount_paise,
            currency
          `)
          .eq('gateway_order_id', gatewayOrderId)
          .eq('gateway_mode', mode)
          .maybeSingle()

        if (
          gatewayError ||
          !gatewayOrder ||
          gatewayOrder.currency !== 'INR'
        ) {

          return res.status(503).json({
            message: 'Gateway order requires reconciliation.',
          })

        }

        // Initialize Razorpay

        const razorpay = createRazorpayClient()

        // Fetch actual payment from Razorpay API

        const verifiedPayment =
          await fetchAndValidateGatewayPayment(
            {
              gatewayOrderId:
                gatewayOrder.gateway_order_id,
              paymentId:
                gatewayPaymentId,
              amountPaise:
                gatewayOrder.amount_paise,
            },
            razorpay
          )

        // Record captured payment and webhook event

        const {
          data: result,
          error: recordError,
        } = await supabaseAdmin.rpc(
          'record_captured_upi_payment',
          {
            p_gateway_order_id:
              verifiedPayment.gatewayOrderId,
            p_gateway_payment_id:
              verifiedPayment.gatewayPaymentId,
            p_amount_paise:
              verifiedPayment.amountPaise,
            p_mode: mode,
            p_event_id: eventId,
            p_event_type: eventType,
          }
        )

        if (
          recordError ||
          !result ||
          result.payment_id !== gatewayOrder.payment_id ||
          ![
            'paid',
            'already_recorded',
            'needs_review',
          ].includes(result.result)
        ) {

          return res.status(503).json({
            message: 'Unable to record webhook event.',
          })

        }

        // Acknowledge successfully recorded event

        return res.json({
          received: true,
          result: result.result,
        })

      } catch {

        return res.status(503).json({
          message: 'Webhook processing requires retry or review.',
        })

      }

    }
  )

  return router
}