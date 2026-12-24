import express from 'express'

import {
  requirePaymentAdmin,
} from './paymentAuth.js'

import {
  fetchAndValidateGatewayOrder,
} from './razorpayReconciliationService.js'

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const GATEWAY_ORDER_PATTERN =
  /^order_[a-zA-Z0-9]+$/

export function createAdminPaymentRecoveryRouter({
  supabaseAdmin,
}) {

  const router = express.Router()

  router.post(
    '/recover-gateway-order',

    requirePaymentAdmin(supabaseAdmin),

    async (req, res) => {

      try {

        // Check payment gateway configuration

        const mode =
          process.env.RAZORPAY_MODE || 'test'

        if (
          process.env.RAZORPAY_ENABLED !== 'true' ||
          !['test', 'live'].includes(mode)
        ) {
          return res.status(503).json({
            message: 'Payment gateway is unavailable.',
          })
        }

        // Validate administrator request

        const {
          orderId,
          razorpayOrderId,
          reason,
        } = req.body || {}

        if (
          typeof orderId !== 'string' ||
          !UUID_PATTERN.test(orderId) ||
          typeof razorpayOrderId !== 'string' ||
          razorpayOrderId.length > 128 ||
          !GATEWAY_ORDER_PATTERN.test(razorpayOrderId) ||
          typeof reason !== 'string' ||
          reason.trim().length < 10 ||
          reason.trim().length > 300
        ) {
          return res.status(400).json({
            message: 'Invalid recovery information.',
          })
        }

        // Verify database gateway configuration

        const {
          data: config,
          error: configError,
        } = await supabaseAdmin
          .from('payment_gateway_config')
          .select('mode')
          .eq('singleton', true)
          .maybeSingle()

        if (configError || config?.mode !== mode) {
          return res.status(503).json({
            message: 'Payment gateway configuration mismatch.',
          })
        }

        // Retrieve original payment

        const {
          data: payment,
          error: paymentError,
        } = await supabaseAdmin
          .from('payments')
          .select(`
            id,
            order_id,
            payment_method,
            currency,
            gateway_name,
            gateway_mode
          `)
          .eq('order_id', orderId)
          .maybeSingle()

        if (paymentError) {
          throw new Error('Unable to retrieve payment.')
        }

        if (
          !payment ||
          payment.payment_method !== 'upi' ||
          payment.currency !== 'INR' ||
          payment.gateway_name !== 'razorpay' ||
          payment.gateway_mode !== mode
        ) {
          return res.status(409).json({
            message: 'Payment is not eligible for recovery.',
          })
        }

        // Retrieve trusted gateway reservation

        const {
          data: gateway,
          error: gatewayError,
        } = await supabaseAdmin
          .from('payment_gateway_orders')
          .select(`
            id,
            gateway_order_id,
            gateway_name,
            gateway_mode,
            amount_paise,
            currency,
            receipt,
            status
          `)
          .eq('payment_id', payment.id)
          .maybeSingle()

        if (gatewayError) {
          throw new Error('Unable to retrieve gateway order.')
        }

        if (!gateway) {
          return res.status(404).json({
            message: 'Gateway reservation not found.',
          })
        }

        // Validate reservation information

        const amountPaise =
          Number(gateway.amount_paise)

        const expectedReceipt =
          'SK-' + payment.id.replace(/-/g, '')

        if (
          gateway.gateway_name !== 'razorpay' ||
          gateway.gateway_mode !== mode ||
          gateway.currency !== 'INR' ||
          !Number.isSafeInteger(amountPaise) ||
          amountPaise <= 0 ||
          gateway.receipt !== expectedReceipt
        ) {
          return res.status(409).json({
            message: 'Invalid gateway reservation.',
          })
        }

        // Prevent replacing an existing gateway order

        const alreadyRecorded =
          gateway.gateway_order_id === razorpayOrderId &&
          ['created', 'paid'].includes(gateway.status)

        const recoverable =
          gateway.status === 'creating' &&
          gateway.gateway_order_id === null

        if (!alreadyRecorded && !recoverable) {
          return res.status(409).json({
            message: 'Gateway order cannot be recovered.',
          })
        }

        // Independently verify the order with Razorpay

        let verifiedOrder

        try {

          verifiedOrder =
            await fetchAndValidateGatewayOrder({
              gatewayOrderId: razorpayOrderId,
              amountPaise,
              receipt: gateway.receipt,
            })

        } catch {

          return res.status(502).json({
            message:
              'Unable to verify the Razorpay order. No changes were made.',
          })
        }

        // Record verified gateway order in Supabase

        const {
          data: recovered,
          error: recoveryError,
        } = await supabaseAdmin.rpc(
          'recover_gateway_order',
          {
            p_reservation_id: gateway.id,
            p_gateway_order_id:
              verifiedOrder.gatewayOrderId,
            p_amount_paise:
              verifiedOrder.amountPaise,
            p_receipt: verifiedOrder.receipt,
            p_mode: mode,
            p_admin_id: req.paymentAdminId,
            p_reason: reason.trim(),
          }
        )

        if (
          recoveryError ||
          !recovered ||
          recovered.reservation_id !== gateway.id ||
          recovered.gateway_order_id !== razorpayOrderId ||
          !['recovered', 'already_recorded'].includes(
            recovered.result
          )
        ) {
          throw new Error('Gateway recovery failed.')
        }

        // Return successful recovery

        return res.status(200).json({
          success: true,
          orderId,
          razorpayOrderId,
          result: recovered.result,
          message:
            'Gateway order successfully linked. Verify the payment status separately.',
        })

      } catch {

        return res.status(503).json({
          message:
            'Unable to complete gateway recovery. Check the current reservation before retrying.',
        })

      }

    }
  )

  return router
}