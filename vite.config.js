import process from 'node:process'
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { createClient } from '@supabase/supabase-js'

function supabaseConnectionCheckPlugin(env) {
  return {
    name: 'supabase-connection-check',
    configureServer(server) {
      server.httpServer?.once('listening', async () => {
        const supabaseUrl = (
          env.VITE_SUPABASE_URL ||
          env.SUPABASE_URL ||
          ''
        ).trim()

        const supabaseKey = (
          env.VITE_SUPABASE_ANON_KEY ||
          env.VITE_SUPABASE_PUBLISHABLE_KEY ||
          env.SUPABASE_ANON_KEY ||
          env.SUPABASE_PUBLISHABLE_KEY ||
          ''
        ).trim()

        if (!supabaseUrl || !supabaseKey) {
          console.error(
            'Supabase connection failed: Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY in .env.'
          )
          return
        }

        try {
          const normalizedUrl = new URL(supabaseUrl).origin

          const client = createClient(
            normalizedUrl,
            supabaseKey
          )

          const { error } = await client
            .from('categories')
            .select('id')
            .limit(1)

          if (error) {
            console.error(
              `Supabase connection failed: ${error.message || 'Permission or query error'}` +
                (error.code ? ` (code: ${error.code})` : '')
            )

            return
          }

          console.log(
            'Supabase has been connected successfully!'
          )

        } catch (err) {

          const message =
            err instanceof Error
              ? err.message
              : 'Unknown error'

          console.error(
            `Supabase connection failed: ${message}`
          )
        }
      })
    },
  }
}

export default defineConfig(({ mode }) => {

  const env = loadEnv(mode, process.cwd(), '')

  return {

    plugins: [
      react(),
      tailwindcss(),
      supabaseConnectionCheckPlugin(env),
    ],

    // Connect Frontend to Node.js Backend

    server: {
      proxy: {
        '/api': {
          target: 'http://127.0.0.1:3001',
          changeOrigin: true,
        },
      },
    },

  }
})