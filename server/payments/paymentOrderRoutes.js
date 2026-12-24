import express from 'express'

import {
  requirePaymentCustomer,
} from './paymentAuth.js'

import {
  createRazorpayClient,
} from './razorpayClient.js'

import {
  createGatewayOrder,
} from './razorpayOrderService.js'

// Validate UUID

function isValidUuid(value) {

  return (
    typeof value === 'string' &&
    /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i
      .test(value)
  )
}

// Create payment router

export function createPaymentOrderRouter({
  supabaseAdmin,
}) {

  const router = express.Router()

  // =========================================
// CHECK ONLINE PAYMENT AVAILABILITY
// =========================================

router.get(
  '/availability',
  requirePaymentCustomer(supabaseAdmin),

  async (req, res) => {

    res.set('Cache-Control', 'no-store')

    const unavailable = () =>
      res.json({
        success: true,
        available: false,
      })

    // Check whether payment integration is enabled

    if (
      process.env.RAZORPAY_ENABLED !== 'true' ||
      process.env.RAZORPAY_WEBHOOK_ENABLED !== 'true'
    ) {
      return unavailable()
    }

    const mode =
      process.env.RAZORPAY_MODE?.trim()

    if (
      !['test', 'live'].includes(mode) ||
      !process.env.RAZORPAY_WEBHOOK_SECRET?.trim()
    ) {
      return unavailable()
    }

    try {

      // Validate Razorpay API configuration

      createRazorpayClient()

      // Check database payment configuration

      const { data: config, error } =
        await supabaseAdmin
          .from('payment_gateway_config')
          .select('mode')
          .eq('singleton', true)
          .maybeSingle()

      if (error || !config || config.mode !== mode) {
        return unavailable()
      }

      return res.json({
        success: true,
        available: true,
        mode,
      })

    } catch {

      return unavailable()

    }
  }
)

  router.post(
    '/create-order',
    requirePaymentCustomer(supabaseAdmin),

    async (req, res) => {

      res.set('Cache-Control', 'no-store')

      // Keep payment integration disabled until ready

      if (process.env.RAZORPAY_ENABLED !== 'true') {

        return res.status(503).json({
          message: 'Online payments are currently unavailable.',
        })

      }

      const mode =
        process.env.RAZORPAY_MODE?.trim()

      const keyId =
        process.env.RAZORPAY_KEY_ID?.trim()

      // Validate payment environment

      if (!['test', 'live'].includes(mode)) {

        return res.status(503).json({
          message: 'Payment gateway is not configured.',
        })

      }

      // Only accept internal order ID from customer

      const { orderId } = req.body || {}

      if (!isValidUuid(orderId)) {

        return res.status(400).json({
          message: 'Invalid order ID.',
        })

      }

      try {

        // Initialize Razorpay before reserving an order

        const razorpay = createRazorpayClient()

        // Reserve payment using trusted database amount

        const reserveOrder = () =>
          supabaseAdmin.rpc(
            'reserve_upi_gateway_order',
            {
              p_order_id: orderId,
              p_user_id: req.paymentUserId,
              p_mode: mode,
            }
          )

        const {
          data: reservation,
          error: reservationError,
        } = await reserveOrder()

        if (reservationError || !reservation) {

          return res.status(409).json({
            message: 'Order is not eligible for payment or payments are unavailable.',
          })

        }

        if (
          !isValidUuid(reservation.reservation_id) ||
          !Number.isSafeInteger(reservation.amount_paise) ||
          reservation.amount_paise <= 0 ||
          reservation.currency !== 'INR'
        ) {

          return res.status(503).json({
            message: 'Invalid payment reservation.',
          })

        }

        let gatewayOrderId =
          reservation.gateway_order_id

        // Create a new gateway order only once

        if (reservation.should_create === true) {

          if (
            reservation.status !== 'creating' ||
            gatewayOrderId !== null
          ) {

            return res.status(503).json({
              message: 'Invalid gateway reservation status.',
            })

          }

          const gatewayOrder =
            await createGatewayOrder(
              {
                amountPaise: reservation.amount_paise,
                receipt: reservation.receipt,
              },
              razorpay
            )

          // Save Razorpay order ID in Supabase

          const {
            data: recorded,
            error: recordError,
          } = await supabaseAdmin.rpc(
            'record_gateway_order_created',
            {
              p_reservation_id: reservation.reservation_id,
              p_gateway_order_id: gatewayOrder.gatewayOrderId,
              p_amount_paise: gatewayOrder.amountPaise,
              p_receipt: gatewayOrder.receipt,
              p_mode: mode,
            }
          )

          if (
            recordError ||
            recorded !== reservation.reservation_id
          ) {

            return res.status(503).json({
              message: 'Payment order requires verification before continuing.',
            })

          }

          gatewayOrderId =
            gatewayOrder.gatewayOrderId

        } else if (reservation.status !== 'created') {

          // Prevent duplicate gateway order creation

          return res.status(409).json({
            message: 'Payment order is being prepared or requires review.',
          })

        }

        // Confirm order is still eligible for checkout

        const {
          data: current,
          error: currentError,
        } = await reserveOrder()

        if (
          currentError ||
          !current ||
          current.status !== 'created' ||
          current.should_create !== false ||
          current.reservation_id !== reservation.reservation_id ||
          current.gateway_order_id !== gatewayOrderId ||
          current.amount_paise !== reservation.amount_paise
        ) {

          return res.status(409).json({
            message: 'Payment order is no longer available.',
          })

        }

        // Return public checkout information only

        return res.json({
          success: true,
          orderId,
          razorpayOrderId: gatewayOrderId,
          amount: current.amount_paise,
          currency: 'INR',
          keyId,
        })

      } catch {

        return res.status(503).json({
          message: 'Unable to prepare payment. Please check your order status before retrying.',
        })

      }

    }
  )

  return router
}