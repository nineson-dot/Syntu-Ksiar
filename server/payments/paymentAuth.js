// =========================================
// VERIFY PAYMENT CUSTOMER
// =========================================

export function requirePaymentCustomer(supabaseAdmin) {

  return async function (req, res, next) {

    try {

      const authorization =
        req.headers.authorization || ''

      const match =
        authorization.match(/^Bearer\s+(\S+)$/i)

      if (!match) {

        return res.status(401).json({
          message: 'Please sign in first.',
        })

      }

      const token = match[1]

      // Verify Supabase Authentication

      const { data, error } =
        await supabaseAdmin.auth.getUser(token)

      if (error || !data?.user) {

        return res.status(401).json({
          message: 'Invalid or expired session.',
        })

      }

      // Verify Active Customer Account

      const {
        data: profile,
        error: profileError,
      } = await supabaseAdmin

        .from('profiles')

        .select('id, role, is_active')

        .eq('id', data.user.id)

        .maybeSingle()

      if (profileError) {

        return res.status(503).json({
          message: 'Unable to verify customer.',
        })

      }

      if (
        !profile ||
        profile.role !== 'customer' ||
        profile.is_active !== true
      ) {

        return res.status(403).json({
          message: 'Active customer account required.',
        })

      }

      // Attach Verified Customer ID

      req.paymentUserId = data.user.id

      next()

    } catch {

      return res.status(503).json({
        message: 'Unable to verify your session.',
      })

    }

  }

}

// =========================================
// VERIFY PAYMENT ADMINISTRATOR
// =========================================

export function requirePaymentAdmin(supabaseAdmin) {

  return async function (req, res, next) {

    try {

      // Retrieve Authorization Header

      const authorization =
        req.headers.authorization || ''

      const match =
        authorization.match(/^Bearer\s+(\S+)$/i)

      if (!match) {

        return res.status(401).json({
          message: 'Please sign in first.',
        })

      }

      const token = match[1]

      // Verify Supabase Authentication

      const {
        data: authData,
        error: authError,
      } = await supabaseAdmin.auth.getUser(token)

      if (authError || !authData?.user) {

        return res.status(401).json({
          message: 'Invalid or expired session.',
        })

      }

      // Retrieve Administrator Profile

      const {
        data: profile,
        error: profileError,
      } = await supabaseAdmin

        .from('profiles')

        .select('id, role, is_active')

        .eq('id', authData.user.id)

        .maybeSingle()

      if (profileError) {

        return res.status(503).json({
          message: 'Unable to verify administrator.',
        })

      }

      // Verify Active Administrator Account

      if (
        !profile ||
        profile.role !== 'admin' ||
        profile.is_active !== true
      ) {

        return res.status(403).json({
          message: 'Administrator access required.',
        })

      }

      // Attach Verified Administrator ID

      req.paymentAdminId = profile.id

      next()

    } catch {

      return res.status(503).json({
        message: 'Unable to verify administrator.',
      })

    }

  }

}