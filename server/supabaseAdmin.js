import process from 'node:process'
import { createClient } from '@supabase/supabase-js'

// Hard guard: prevent accidental import into any browser bundle
if (typeof window !== 'undefined') {
  throw new Error(
    'server/supabaseAdmin.js must only be imported in trusted server-side code.'
  )
}

export function createSupabaseAdminClient() {
  const rawSupabaseUrl = (
    process.env.SUPABASE_URL ||
    process.env.VITE_SUPABASE_URL ||
    ''
  ).trim()

  // Intentionally NEVER reads any VITE_* variable for the service_role key
  const serviceRoleKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim()

  if (!rawSupabaseUrl) {
    throw new Error(
      'Missing SUPABASE_URL (or VITE_SUPABASE_URL) in server environment.'
    )
  }

  let supabaseUrl
  try {
    supabaseUrl = new URL(rawSupabaseUrl).origin
  } catch {
    throw new Error(
      'Invalid SUPABASE_URL. Expected https://<project-ref>.supabase.co.'
    )
  }

  if (!serviceRoleKey) {
    throw new Error(
      'Missing SUPABASE_SERVICE_ROLE_KEY in server environment. Add it to .env for server-side admin operations.'
    )
  }

  return createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  })
}
