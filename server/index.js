import express from 'express'
import { createSupabaseAdminClient } from './supabaseAdmin.js'

const app = express()
const PORT = 3001

const supabaseAdmin = createSupabaseAdminClient()

app.disable('x-powered-by')
app.use(express.json({ limit: '16kb' }))

// Check Backend

app.get('/api/health', (req, res) => {
  res.json({
    message: 'Syntu Ksiar backend is running',
  })
})

// Create Delivery Staff Account

app.post('/api/admin/delivery-staff', async (req, res) => {
  let createdUserId = null

  try {
    // Verify Administrator Login

    const authorization = req.headers.authorization || ''

    const match = authorization.match(/^Bearer\s+(\S+)$/i)

    if (!match) {
      return res.status(401).json({
        message: 'Please sign in first.',
      })
    }

    const token = match[1]

    const { data: authData, error: authError } =
      await supabaseAdmin.auth.getUser(token)

    if (authError || !authData?.user) {
      return res.status(401).json({
        message: 'Invalid or expired session.',
      })
    }

    // Check Administrator Role

    const { data: admin, error: adminError } =
      await supabaseAdmin
        .from('profiles')
        .select('id, role, is_active')
        .eq('id', authData.user.id)
        .maybeSingle()

    if (adminError) {
      return res.status(500).json({
        message: 'Unable to verify administrator.',
      })
    }

    if (
      !admin ||
      admin.role !== 'admin' ||
      admin.is_active !== true
    ) {
      return res.status(403).json({
        message: 'Administrator access required.',
      })
    }

    // Get Staff Information

    const body = req.body || {}

    const name =
      typeof body.fullName === 'string'
        ? body.fullName.trim()
        : ''

    const email =
      typeof body.email === 'string'
        ? body.email.trim().toLowerCase()
        : ''

    const phone =
      typeof body.phone === 'string'
        ? body.phone.trim()
        : ''

    const password = body.password

    // Validate Information

    if (!name || name.length > 120) {
      return res.status(400).json({
        message: 'Please enter a valid full name.',
      })
    }

    if (
      email.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    ) {
      return res.status(400).json({
        message: 'Please enter a valid email address.',
      })
    }

    if (phone.length > 20) {
      return res.status(400).json({
        message: 'Please enter a valid phone number.',
      })
    }

    if (
      typeof password !== 'string' ||
      password.length < 12 ||
      Buffer.byteLength(password, 'utf8') > 72
    ) {
      return res.status(400).json({
        message: 'Password must be at least 12 characters and no more than 72 bytes.',
      })
    }

    // Create Authentication Account

    const { data: created, error: createError } =
      await supabaseAdmin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: {
          full_name: name,
          phone: phone || null,
        },
      })

    if (createError || !created?.user) {
      return res.status(400).json({
        message:
          'Unable to create account. Check the email and password requirements.',
      })
    }

    createdUserId = created.user.id

    // Assign Delivery Staff Role

    const { data: profile, error: profileError } =
      await supabaseAdmin
        .from('profiles')
        .update({
          role: 'delivery_staff',
          is_active: true,
        })
        .eq('id', createdUserId)
        .eq('role', 'customer')
        .select('id, full_name, email, phone, role, is_active')
        .single()

    if (
      profileError ||
      !profile ||
      profile.role !== 'delivery_staff' ||
      profile.is_active !== true
    ) {
      throw new Error('Unable to configure staff profile.')
    }

    // Account Created Successfully

    return res.status(201).json({
      success: true,
      message: 'Delivery staff account created successfully.',
      staff: profile,
    })

  } catch {
    // Remove Newly Created Account If Setup Fails

    if (createdUserId) {
      try {
        const { error } =
          await supabaseAdmin.auth.admin.deleteUser(createdUserId)

        if (error) {
          throw error
        }
      } catch {
        return res.status(500).json({
          message:
            'Account setup failed and cleanup requires administrator attention. Do not retry yet.',
        })
      }
    }

    return res.status(500).json({
      message: 'Unable to create delivery staff account.',
    })
  }
})

// Start Backend

app.listen(PORT, '127.0.0.1', () => {
  console.log(
    `Syntu Ksiar backend running at http://127.0.0.1:${PORT}`
  )
})