import { useCallback, useEffect, useState } from 'react'
import { AuthContext } from './authContext.js'
import { authService } from '../services/authService.js'

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null)
  const [user, setUser] = useState(null)
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)
  const [authError, setAuthError] = useState('')

  const clearAuthState = useCallback(() => {
    setSession(null)
    setUser(null)
    setProfile(null)
  }, [])

  const syncSessionAndProfile = useCallback(
    async (activeSession) => {
      if (!activeSession?.user) {
        clearAuthState()
        return null
      }

      try {
        const userProfile = await authService.getProfile(activeSession.user.id)

        // Inactive or missing profiles must not retain authenticated access
        if (!userProfile || !userProfile.is_active) {
          await authService.logout()
          clearAuthState()
          setAuthError(
            'Your account is inactive or unavailable. Please contact support.'
          )
          return null
        }

        setSession(activeSession)
        setUser(activeSession.user)
        setProfile(userProfile)
        setAuthError('')
        return userProfile
      } catch (err) {
        clearAuthState()
        setAuthError(
          err instanceof Error ? err.message : 'Unable to verify account.'
        )
        return null
      }
    },
    [clearAuthState]
  )

  useEffect(() => {
    let mounted = true

    async function initializeAuth() {
      try {
        const initialSession = await authService.getSession()
        if (!mounted) return
        await syncSessionAndProfile(initialSession)
      } catch (err) {
        if (mounted) {
          clearAuthState()
          setAuthError(
            err instanceof Error ? err.message : 'Unable to restore session.'
          )
        }
      } finally {
        if (mounted) {
          setLoading(false)
        }
      }
    }

    initializeAuth()

    const subscription = authService.onAuthStateChange((event, nextSession) => {
      if (!mounted) return

      if (event === 'SIGNED_OUT' || !nextSession) {
        clearAuthState()
        setLoading(false)
        return
      }

      // Avoid blocking Supabase's auth state listener callback synchronously
      setTimeout(() => {
        if (!mounted) return
        syncSessionAndProfile(nextSession).finally(() => {
          if (mounted) setLoading(false)
        })
      }, 0)
    })

    return () => {
      mounted = false
      subscription.unsubscribe()
    }
  }, [clearAuthState, syncSessionAndProfile])

  const refreshProfile = useCallback(async () => {
    if (!user?.id) return null
    const updated = await authService.getProfile(user.id)
    if (!updated || !updated.is_active) {
      await authService.logout()
      clearAuthState()
      return null
    }
    setProfile(updated)
    return updated
  }, [user, clearAuthState])

  const refreshSession = useCallback(async () => {
    const refreshed = await authService.refreshSession()
    await syncSessionAndProfile(refreshed)
    return refreshed
  }, [syncSessionAndProfile])

  const logout = useCallback(async () => {
    await authService.logout()
    clearAuthState()
    setAuthError('')
  }, [clearAuthState])

  const role = profile?.role ?? null
  const isAuthenticated = Boolean(session && user && profile && profile.is_active)

  const value = {
    session,
    user,
    profile,
    role,
    loading,
    authError,
    isAuthenticated,
    isAdmin: isAuthenticated && role === 'admin',
    isCustomer: isAuthenticated && role === 'customer',
    isDeliveryStaff: isAuthenticated && role === 'delivery_staff',
    setProfile,
    refreshProfile,
    refreshSession,
    logout,
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
