import express from 'express'

import {
  requirePaymentCustomer,
} from './paymentAuth.js'

// Create payment status router

export function createPaymentStatusRouter({
  supabaseAdmin,
}) {

  const router = express.Router()

  router.get(
    '/status/:orderId',
    requirePaymentCustomer(supabaseAdmin),

    async (req, res) => {

      res.set('Cache-Control', 'no-store')

      const { orderId } = req.params

      const mode =
        process.env.RAZORPAY_MODE?.trim()

      // Validate payment environment

      if (!['test', 'live'].includes(mode)) {

        return res.status(503).json({
          message: 'Payment status is unavailable.',
        })

      }

      // Validate order ID

      if (
        typeof orderId !== 'string' ||
        !/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(orderId)
      ) {

        return res.status(400).json({
          message: 'Invalid order ID.',
        })

      }

      try {

        // Retrieve customer order

        const {
          data: order,
          error: orderError,
        } = await supabaseAdmin
          .from('orders')
          .select('id, order_number, status')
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

        // Retrieve gateway payment

        const {
          data: payment,
          error: paymentError,
        } = await supabaseAdmin
          .from('payments')
          .select(`
            id,
            amount,
            currency,
            payment_method,
            payment_status,
            paid_at
          `)
          .eq('order_id', orderId)
          .eq('user_id', req.paymentUserId)
          .eq('gateway_name', 'razorpay')
          .eq('gateway_mode', mode)
          .maybeSingle()

        if (paymentError) {

          return res.status(503).json({
            message: 'Unable to retrieve payment.',
          })

        }

        if (!payment) {

          return res.status(404).json({
            message: 'Gateway payment not found.',
          })

        }

        // Retrieve gateway order status

        const {
          data: gatewayOrder,
          error: gatewayError,
        } = await supabaseAdmin
          .from('payment_gateway_orders')
          .select('status')
          .eq('payment_id', payment.id)
          .eq('gateway_mode', mode)
          .maybeSingle()

        if (gatewayError) {

          return res.status(503).json({
            message: 'Unable to retrieve gateway status.',
          })

        }

        // Check gateway availability

        const {
          data: config,
          error: configError,
        } = await supabaseAdmin
          .from('payment_gateway_config')
          .select('mode')
          .eq('singleton', true)
          .maybeSingle()

        if (configError || !config) {

          return res.status(503).json({
            message: 'Payment configuration unavailable.',
          })

        }

        const gatewayStatus =
          gatewayOrder?.status || 'not_created'

        // Determine whether checkout may continue

        const canPay =
          process.env.RAZORPAY_ENABLED === 'true' &&
          config.mode === mode &&
          order.status === 'pending' &&
          payment.payment_status === 'pending' &&
          payment.payment_method === 'upi' &&
          payment.currency === 'INR' &&
          ['not_created', 'created']
            .includes(gatewayStatus)

        // Return current payment information

        return res.json({
          success: true,
          orderId: order.id,
          orderNumber: order.order_number,
          orderStatus: order.status,
          paymentStatus: payment.payment_status,
          gatewayStatus,
          amount: payment.amount,
          currency: payment.currency,
          paymentMethod: payment.payment_method,
          paidAt: payment.paid_at,
          canPay,
        })

      } catch {

        return res.status(503).json({
          message: 'Unable to retrieve payment status.',
        })

      }

    }
  )

  return router
}