import readline from 'node:readline/promises'
import process, { stdin as input, stdout as output } from 'node:process'
import { createSupabaseAdminClient } from '../server/supabaseAdmin.js'

/**
 * Secure, one-time, server-side Initial Administrator Bootstrap CLI.
 *
 * Security guarantees:
 * - Runs exclusively on the server using SUPABASE_SERVICE_ROLE_KEY.
 * - Never exposes credentials, never hardcodes passwords, never opens a public
 *   web endpoint.
 * - Checks for an existing active admin BEFORE creating any Auth account.
 * - Creates the Auth user via Supabase Auth Admin API, allows handle_new_user()
 *   trigger to create public.profiles, then invokes the existing DB function
 *   public.bootstrap_initial_admin(p_admin_email).
 * - Rolls back (deletes the newly created Auth user) on any partial failure.
 */

async function promptHidden(question) {
  if (!input.isTTY) {
    const rl = readline.createInterface({ input, output })
    try {
      return await rl.question(question)
    } finally {
      rl.close()
    }
  }

  return new Promise((resolve) => {
    output.write(question)
    let value = ''

    const onData = (char) => {
      const str = char.toString('utf8')
      if (str === '\r' || str === '\n' || str === '\u0004') {
        input.setRawMode(false)
        input.pause()
        input.removeListener('data', onData)
        output.write('\n')
        resolve(value)
      } else if (str === '\u0003') {
        input.setRawMode(false)
        output.write('\nAborted.\n')
        process.exit(1)
      } else if (str === '\u007f' || str === '\b') {
        if (value.length > 0) {
          value = value.slice(0, -1)
        }
      } else {
        value += str
      }
    }

    input.setRawMode(true)
    input.resume()
    input.on('data', onData)
  })
}

async function waitForProfile(supabaseAdmin, userId, maxAttempts = 5) {
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    const { data, error } = await supabaseAdmin
      .from('profiles')
      .select('id, email, role, is_active')
      .eq('id', userId)
      .maybeSingle()

    if (error) {
      throw new Error(`Failed to verify profile creation: ${error.message}`)
    }
    if (data) {
      return data
    }
    await new Promise((resolve) => setTimeout(resolve, 300))
  }
  return null
}

async function bootstrapInitialAdmin() {
  const supabaseAdmin = createSupabaseAdminClient()

  // 1. Pre-check: refuse immediately if an active admin already exists
  const { data: existingAdmins, error: checkError } = await supabaseAdmin
    .from('profiles')
    .select('id')
    .eq('role', 'admin')
    .eq('is_active', true)
    .limit(1)

  if (checkError) {
    throw new Error(`Unable to check existing administrators: ${checkError.message}`)
  }

  if (existingAdmins && existingAdmins.length > 0) {
    console.error(
      'Bootstrap rejected: An active administrator already exists. One-time initialization cannot be run again.'
    )
    process.exit(1)
  }

  console.log('\n=== Syntu Ksiar — One-Time Initial Administrator Setup ===\n')

  const rl = readline.createInterface({ input, output })
  let fullName
  let email
  let phone
  try {
    fullName = (await rl.question('Full Name: ')).trim()
    email = (await rl.question('Admin Email: ')).trim().toLowerCase()
    phone = (await rl.question('Phone (optional): ')).trim()
  } finally {
    rl.close()
  }

  const password = await promptHidden('Password (min 8 chars): ')
  const confirmPassword = await promptHidden('Confirm Password: ')

  if (!fullName) {
    throw new Error('Full name is required.')
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('A valid email address is required.')
  }
  if (!password || password.length < 8) {
    throw new Error('Password must be at least 8 characters long.')
  }
  if (password !== confirmPassword) {
    throw new Error('Passwords do not match.')
  }

  // 2. Create user via Supabase Auth Admin API (handle_new_user trigger creates profile)
  const { data: created, error: createError } =
    await supabaseAdmin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: {
        full_name: fullName,
        phone: phone || null,
      },
    })

  if (createError || !created?.user) {
    throw new Error(
      `Failed to create Auth user: ${createError?.message || 'Unknown error'}`
    )
  }

  const createdUserId = created.user.id

  try {
    // 3. Confirm existing DB trigger created the profile row
    const createdProfile = await waitForProfile(supabaseAdmin, createdUserId)
    if (!createdProfile) {
      throw new Error(
        'Auth user was created, but handle_new_user() did not create a profile row.'
      )
    }

    // 4. Call the existing DB security function public.bootstrap_initial_admin(p_admin_email)
    const { data: promotedId, error: rpcError } = await supabaseAdmin.rpc(
      'bootstrap_initial_admin',
      { p_admin_email: email }
    )

    if (rpcError || promotedId !== createdUserId) {
      throw new Error(
        `bootstrap_initial_admin() failed: ${rpcError?.message || 'Unexpected return value'}`
      )
    }

    // 5. Verify final admin state in public.profiles
    const { data: verifiedProfile, error: verifyError } = await supabaseAdmin
      .from('profiles')
      .select('id, full_name, email, role, is_active')
      .eq('id', createdUserId)
      .single()

    if (
      verifyError ||
      !verifiedProfile ||
      verifiedProfile.role !== 'admin' ||
      !verifiedProfile.is_active
    ) {
      throw new Error('Administrator role verification failed after bootstrap.')
    }

    console.log('\nInitial administrator initialized successfully!')
    console.log(`  Name : ${verifiedProfile.full_name}`)
    console.log(`  Email: ${verifiedProfile.email}`)
    console.log(`  Role : ${verifiedProfile.role}`)
    console.log('You can now sign in at /admin/login.\n')
  } catch (err) {
    // Roll back orphan Auth user on any partial failure (cascades to profiles)
    await supabaseAdmin.auth.admin.deleteUser(createdUserId)
    throw err
  }
}

bootstrapInitialAdmin().catch((err) => {
  const message = err instanceof Error ? err.message : 'Unknown error'
  console.error(`\nAdmin bootstrap failed: ${message}`)
  process.exitCode = 1
})
