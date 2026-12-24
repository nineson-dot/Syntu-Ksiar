import express from 'express'

import {
  requirePaymentCustomer,
} from './paymentAuth.js'

import {
  createRazorpayClient,
} from './razorpayClient.js'

import {
  verifyCheckoutSignature,
} from './verifyCheckoutSignature.js'

import {
  fetchAndValidateGatewayPayment,
} from './razorpayPaymentService.js'

// Create payment verification router

export function createPaymentVerificationRouter({
  supabaseAdmin,
}) {

  const router = express.Router()

  router.post(
    '/verify-payment',
    requirePaymentCustomer(supabaseAdmin),

    async (req, res) => {

      res.set('Cache-Control', 'no-store')

      // Payment availability

      if (process.env.RAZORPAY_ENABLED !== 'true') {

        return res.status(503).json({
          message: 'Online payment verification is unavailable.',
        })

      }

      const mode =
        process.env.RAZORPAY_MODE?.trim()

      const secret =
        process.env.RAZORPAY_KEY_SECRET?.trim()

      if (
        !['test', 'live'].includes(mode) ||
        !secret
      ) {

        return res.status(503).json({
          message: 'Payment gateway is not configured.',
        })

      }

      // Receive Razorpay Checkout response

      const {
        orderId,
        razorpay_order_id,
        razorpay_payment_id,
        razorpay_signature,
      } = req.body || {}

      // Validate incoming parameters

      if (
        typeof orderId !== 'string' ||
        !/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(orderId) ||
        typeof razorpay_order_id !== 'string' ||
        !/^order_[a-zA-Z0-9]+$/.test(razorpay_order_id) ||
        typeof razorpay_payment_id !== 'string' ||
        !/^pay_[a-zA-Z0-9]+$/.test(razorpay_payment_id) ||
        typeof razorpay_signature !== 'string' ||
        !/^[a-fA-F0-9]{64}$/.test(razorpay_signature)
      ) {

        return res.status(400).json({
          message: 'Invalid payment details.',
        })

      }

      try {

        const razorpay = createRazorpayClient()

        // Verify customer order ownership

        const {
          data: order,
          error: orderError,
        } = await supabaseAdmin
          .from('orders')
          .select('id, user_id')
          .eq('id', orderId)
          .eq('user_id', req.paymentUserId)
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

        // Retrieve associated payment

        const {
          data: payment,
          error: paymentError,
        } = await supabaseAdmin
          .from('payments')
          .select('id, payment_method, currency')
          .eq('order_id', orderId)
          .eq('user_id', req.paymentUserId)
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

        // Retrieve trusted Razorpay order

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
            status
          `)
          .eq('payment_id', payment.id)
          .eq('gateway_mode', mode)
          .maybeSingle()

        if (
          gatewayError ||
          !gatewayOrder ||
          gatewayOrder.gateway_order_id !== razorpay_order_id ||
          gatewayOrder.currency !== 'INR'
        ) {

          return res.status(409).json({
            message: 'Payment order information mismatch.',
          })

        }

        // Verify Razorpay signature

        const validSignature =
          verifyCheckoutSignature({
            orderId: gatewayOrder.gateway_order_id,
            paymentId: razorpay_payment_id,
            signature: razorpay_signature,
            secret,
          })

        if (!validSignature) {

          return res.status(400).json({
            message: 'Payment signature verification failed.',
          })

        }

        // Fetch and validate actual captured UPI payment

        let verifiedPayment

        try {

          verifiedPayment =
            await fetchAndValidateGatewayPayment(
              {
                gatewayOrderId: gatewayOrder.gateway_order_id,
                paymentId: razorpay_payment_id,
                amountPaise: gatewayOrder.amount_paise,
              },
              razorpay
            )

        } catch {

          return res.status(202).json({
            success: false,
            paymentStatus: 'unverified',
            message: 'Payment confirmation is unavailable or requires review.',
          })

        }

        // Record verified payment in Supabase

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
            message: 'Payment recording requires verification.',
          })

        }

        // Handle payment requiring manual review

        if (result.result === 'needs_review') {

          return res.status(202).json({
            success: false,
            orderId,
            paymentStatus: 'needs_review',
            message: 'Your payment requires review.',
          })

        }

        if (
          !['paid', 'already_recorded']
            .includes(result.result)
        ) {

          return res.status(503).json({
            message: 'Unexpected payment recording result.',
          })

        }

        // Confirm final database state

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
            message: 'Unable to confirm final payment status.',
          })

        }

        // Return success only for verified paid records

        if (
          finalPayment.data?.payment_status === 'paid' &&
          finalGateway.data?.status === 'paid'
        ) {

          return res.json({
            success: true,
            orderId,
            paymentStatus: 'paid',
            message: 'UPI payment verified successfully.',
          })

        }

        return res.status(202).json({
          success: false,
          orderId,
          paymentStatus:
            finalPayment.data?.payment_status === 'refunded'
              ? 'refunded'
              : 'needs_review',
          message: 'Please check the current payment status.',
        })

      } catch {

        return res.status(503).json({
          message: 'Unable to verify payment. Please check your order status.',
        })

      }

    }
  )

  return router
}