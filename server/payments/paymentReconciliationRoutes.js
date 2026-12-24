import express from 'express'

import {
  requirePaymentCustomer,
} from './paymentAuth.js'

import {
  inspectGatewayOrderPayments,
} from './razorpayReconciliationService.js'

// =========================================
// PAYMENT RECONCILIATION ROUTER
// =========================================

export function createPaymentReconciliationRouter({
  supabaseAdmin,
}) {

  const router = express.Router()

  // Basic Per-Customer Request Throttling

  const cooldowns = new Map()

  router.post(
    '/reconcile-payment',

    requirePaymentCustomer(supabaseAdmin),

    async (req, res) => {

      res.set('Cache-Control', 'no-store')

      // Verify Payment Availability

      if (process.env.RAZORPAY_ENABLED !== 'true') {

        return res.status(503).json({
          message: 'Payment recovery is unavailable.',
        })

      }

      const mode =
        process.env.RAZORPAY_MODE?.trim()

      const { orderId } = req.body || {}

      const userId = req.paymentUserId

      // Validate Gateway Mode

      if (!['test', 'live'].includes(mode)) {

        return res.status(503).json({
          message: 'Payment gateway is not configured.',
        })

      }

      // Validate Order ID

      if (
        typeof orderId !== 'string' ||
        !/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(orderId)
      ) {

        return res.status(400).json({
          message: 'Invalid order ID.',
        })

      }

      // Limit Repeated Recovery Requests

      const now = Date.now()

      for (const [id, expires] of cooldowns) {

        if (expires <= now) {
          cooldowns.delete(id)
        }

      }

      if (cooldowns.has(userId)) {

        res.set('Retry-After', '15')

        return res.status(429).json({
          message:
            'Please wait before checking payment again.',
        })

      }

      if (cooldowns.size >= 2000) {

        return res.status(503).json({
          message: 'Payment recovery is temporarily busy.',
        })

      }

      cooldowns.set(userId, now + 15000)

      try {

        // Verify Customer Order Ownership

        const {
          data: order,
          error: orderError,
        } = await supabaseAdmin

          .from('orders')

          .select('id, user_id')

          .eq('id', orderId)

          .eq('user_id', userId)

          .maybeSingle()

        if (orderError) {

          return res.status(503).json({
            message: 'Unable to retrieve order.',
          })

        }

        if (!order) {

          return res.status(404).json({
            message: 'Order not found.',
          })

        }

        // Retrieve Existing Payment Record

        const {
          data: payment,
          error: paymentError,
        } = await supabaseAdmin

          .from('payments')

          .select('id, payment_status, payment_method, currency')

          .eq('order_id', orderId)

          .eq('user_id', userId)

          .eq('gateway_name', 'razorpay')

          .eq('gateway_mode', mode)

          .maybeSingle()

        if (
          paymentError ||
          !payment ||
          payment.payment_method !== 'upi' ||
          payment.currency !== 'INR'
        ) {

          return res.status(409).json({
            message: 'Eligible UPI payment not found.',
          })

        }

        // Retrieve Trusted Gateway Order

        const {
          data: gatewayOrder,
          error: gatewayError,
        } = await supabaseAdmin

          .from('payment_gateway_orders')

          .select(`
            id,
            gateway_order_id,
            amount_paise,
            currency,
            receipt,
            status
          `)

          .eq('payment_id', payment.id)

          .eq('gateway_mode', mode)

          .maybeSingle()

        if (gatewayError) {

          return res.status(503).json({
            message: 'Unable to retrieve gateway order.',
          })

        }

        if (!gatewayOrder?.gateway_order_id) {

          return res.status(202).json({

            success: false,

            paymentStatus: 'pending',

            message:
              'No recoverable gateway order is available. Do not initiate another payment if money was deducted.',

          })

        }

        // Do Not Recover Refunded Payments

        if (payment.payment_status === 'refunded') {

          return res.status(202).json({

            success: false,

            paymentStatus: 'refunded',

            message: 'This payment has been refunded.',

          })

        }

        // Inspect Actual Razorpay Payment Attempts

        const inspection =
          await inspectGatewayOrderPayments({

            gatewayOrderId:
              gatewayOrder.gateway_order_id,

            amountPaise:
              gatewayOrder.amount_paise,

            receipt:
              gatewayOrder.receipt,

          })

        // No Independently Verified Captured Payment

        if (inspection.result !== 'captured') {

          return res.status(202).json({

            success: false,

            paymentStatus:
              inspection.result === 'needs_review'
                ? 'needs_review'
                : 'pending',

            message:
              'Payment is not yet confirmed. Please check again later.',

          })

        }

        // Record Independently Verified Payment

        const verifiedPayment =
          inspection.verifiedPayment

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

            p_event_id: null,

            p_event_type: null,

          }
        )

        if (
          recordError ||
          !result ||
          result.order_id !== orderId ||
          result.payment_id !== payment.id
        ) {

          return res.status(503).json({

            message:
              'Unable to confirm recovered payment.',

          })

        }

        if (
          !['paid', 'already_recorded']
            .includes(result.result)
        ) {

          return res.status(202).json({

            success: false,

            paymentStatus: 'needs_review',

            message:
              'Payment requires further verification.',

          })

        }

        // Confirm Final Database State

        const [
          finalPayment,
          finalGateway,
        ] = await Promise.all([

          supabaseAdmin

            .from('payments')

            .select('payment_status')

            .eq('id', payment.id)

            .single(),

          supabaseAdmin

            .from('payment_gateway_orders')

            .select('status')

            .eq('id', gatewayOrder.id)

            .single(),

        ])

        if (
          finalPayment.error ||
          finalGateway.error
        ) {

          return res.status(503).json({

            message:
              'Unable to confirm final payment status.',

          })

        }

        // Return Verified Payment Success

        if (
          finalPayment.data?.payment_status === 'paid' &&
          finalGateway.data?.status === 'paid'
        ) {

          return res.json({

            success: true,

            orderId,

            paymentStatus: 'paid',

            message:
              'Your UPI payment has been recovered and verified.',

          })

        }

        return res.status(202).json({

          success: false,

          paymentStatus:
            finalPayment.data?.payment_status === 'refunded'
              ? 'refunded'
              : 'needs_review',

          message:
            'Please check the current payment status.',

        })

      } catch {

        return res.status(503).json({

          message:
            'Payment recovery is currently unavailable. Please check your payment status later.',

        })

      }

    }
  )

  return router
}