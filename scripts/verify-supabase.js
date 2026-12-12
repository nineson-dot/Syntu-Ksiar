import process from 'node:process'
import { supabase } from '../src/lib/supabase.js'

async function verifySupabaseConnection() {
  try {
    // Perform a lightweight GET (limit 1) against PostgREST to verify project
    // reachability, publishable key acceptance, and table access with full error details.
    const { error } = await supabase
      .from('categories')
      .select('id')
      .limit(1)

    if (error) {
      console.error(
        `Supabase connection verification failed: ${error.message || 'Permission or query error'}` +
          (error.code ? ` (code: ${error.code})` : '')
      )
      process.exitCode = 1
      return
    }

    console.log('Supabase has been connected successfully!')
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error'
    console.error(`Supabase connection verification failed: ${message}`)
    process.exitCode = 1
  }
}

verifySupabaseConnection()
