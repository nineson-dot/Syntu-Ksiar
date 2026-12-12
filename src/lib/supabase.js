import { createClient } from '@supabase/supabase-js'

const env =
  typeof import.meta !== 'undefined' && import.meta.env
    ? import.meta.env
    : globalThis.process?.env ?? {}

const rawSupabaseUrl = (env.VITE_SUPABASE_URL || env.SUPABASE_URL || '').trim()
const supabasePublishableKey = (
  env.VITE_SUPABASE_ANON_KEY ||
  env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  env.SUPABASE_ANON_KEY ||
  env.SUPABASE_PUBLISHABLE_KEY ||
  ''
).trim()

if (!rawSupabaseUrl) {
  throw new Error(
    'Missing Supabase URL. Set VITE_SUPABASE_URL in your .env file.'
  )
}

let supabaseUrl
try {
  // Normalize to origin (e.g. https://<ref>.supabase.co) so accidental
  // trailing paths like /rest/v1/ do not break Auth or PostgREST requests.
  supabaseUrl = new URL(rawSupabaseUrl).origin
} catch {
  throw new Error(
    'Invalid Supabase URL. Set VITE_SUPABASE_URL to https://<project-ref>.supabase.co.'
  )
}

if (!supabasePublishableKey) {
  throw new Error(
    'Missing Supabase publishable key. Set VITE_SUPABASE_ANON_KEY in your .env file.'
  )
}

const isBrowser = typeof window !== 'undefined'

export const supabase = createClient(supabaseUrl, supabasePublishableKey, {
  auth: {
    persistSession: isBrowser,
    autoRefreshToken: isBrowser,
    detectSessionInUrl: isBrowser,
  },
})
