import { supabase } from '../lib/supabase.js'

const PROFILE_COLUMNS =
  'id, full_name, email, phone, avatar_url, role, is_active, created_at, updated_at'

function normalizeAuthError(error, fallbackMessage = 'Authentication failed.') {
  if (!error) return new Error(fallbackMessage)

  const message = typeof error === 'string' ? error : error.message || fallbackMessage
  const lower = message.toLowerCase()

  if (lower.includes('invalid login credentials')) {
    return new Error('Invalid email or password.')
  }
  if (lower.includes('email not confirmed')) {
    return new Error('Please verify your email address before signing in.')
  }
  if (lower.includes('user already registered')) {
    return new Error('An account with this email already exists.')
  }
  if (lower.includes('password should be at least')) {
    return new Error('Password must be at least 6 characters long.')
  }
  if (lower.includes('email rate limit')) {
    return new Error(
      'Email sending limit reached on Supabase. Please wait before requesting another email, or disable "Confirm email" in Supabase Auth settings for local development.'
    )
  }
  if (lower.includes('rate limit') || lower.includes('security purposes')) {
    return new Error('Too many attempts. Please wait a moment and try again.')
  }
  if (lower.includes('same password') || lower.includes('different from the old')) {
    return new Error('New password must be different from your current password.')
  }

  return new Error(message)
}

export const authService = {
  /**
   * Register a new customer account via Supabase Auth.
   * Role is NEVER sent by the client; the database trigger handle_new_user()
   * automatically creates public.profiles with role = 'customer'.
   */
  async registerCustomer({ fullName, email, password, phone = '' }) {
    const trimmedName = (fullName || '').trim()
    const trimmedEmail = (email || '').trim().toLowerCase()
    const trimmedPhone = (phone || '').trim()

    if (!trimmedName) {
      throw new Error('Full name is required.')
    }
    if (!trimmedEmail) {
      throw new Error('Email address is required.')
    }
    if (!password || password.length < 8) {
      throw new Error('Password must be at least 8 characters long.')
    }

    const { data, error } = await supabase.auth.signUp({
      email: trimmedEmail,
      password,
      options: {
        data: {
          full_name: trimmedName,
          phone: trimmedPhone || null,
        },
      },
    })

    if (error) {
      throw normalizeAuthError(error, 'Unable to create your account.')
    }

    const user = data.user
    const session = data.session

    if (!user) {
      throw new Error('Registration did not return a user account.')
    }

    // Supabase returns an empty identities array when email already exists
    // and email confirmation is enabled (anti-enumeration behavior).
    if (Array.isArray(user.identities) && user.identities.length === 0) {
      throw new Error('An account with this email already exists.')
    }

    let profile = null
    if (session) {
      profile = await this.getProfile(user.id)
      if (!profile) {
        throw new Error(
          'Your account was created, but your profile could not be loaded. Please try signing in.'
        )
      }
    }

    return {
      user,
      session,
      profile,
      requiresEmailConfirmation: !session,
    }
  },

  /**
   * Sign in with email & password and verify active profile in public.profiles.
   */
  async login({ email, password }) {
    const trimmedEmail = (email || '').trim().toLowerCase()

    if (!trimmedEmail || !password) {
      throw new Error('Email and password are required.')
    }

    const { data, error } = await supabase.auth.signInWithPassword({
      email: trimmedEmail,
      password,
    })

    if (error) {
      throw normalizeAuthError(error, 'Unable to sign in.')
    }

    const { user, session } = data
    if (!user || !session) {
      throw new Error('Unable to establish an authenticated session.')
    }

    const profile = await this.getProfile(user.id)

    // Inactive accounts are blocked by RLS (returns null) and by explicit check
    if (!profile || !profile.is_active) {
      await supabase.auth.signOut()
      throw new Error(
        'Your account is inactive or unavailable. Please contact support.'
      )
    }

    return { user, session, profile }
  },

  /**
   * Customer login (strictly separated from Admin Portal Login).
   * Rejects administrator accounts on the customer login screen.
   */
  async loginCustomer({ email, password }) {
    const result = await this.login({ email, password })

    if (result.profile.role === 'admin') {
      await supabase.auth.signOut()
      throw new Error(
        'Administrator accounts must sign in through the Admin Portal Login.'
      )
    }

    return result
  },

  /**
   * Dedicated administrator login.
   * Authenticates through Supabase Auth and verifies admin role against both
   * public.profiles and the database security function public.is_admin().
   */
  async loginAdmin({ email, password }) {
    const result = await this.login({ email, password })

    const { data: isAdminResult, error: rpcError } =
      await supabase.rpc('is_admin')

    if (rpcError || isAdminResult !== true || result.profile.role !== 'admin') {
      await supabase.auth.signOut()
      throw new Error(
        'Access denied. This portal is restricted to authorized administrators.'
      )
    }

    return result
  },

  /**
   * Sign out the current user.
   */
  async logout() {
    const { error } = await supabase.auth.signOut()
    if (error) {
      throw normalizeAuthError(error, 'Unable to sign out.')
    }
  },

  /**
   * Retrieve the current session.
   */
  async getSession() {
    const { data, error } = await supabase.auth.getSession()
    if (error) {
      throw normalizeAuthError(error, 'Unable to retrieve session.')
    }
    return data.session
  },

  /**
   * Explicitly refresh the current session token.
   */
  async refreshSession() {
    const { data, error } = await supabase.auth.refreshSession()
    if (error) {
      throw normalizeAuthError(error, 'Unable to refresh session.')
    }
    return data.session
  },

  /**
   * Retrieve the currently authenticated user from Supabase Auth server.
   */
  async getCurrentUser() {
    const { data, error } = await supabase.auth.getUser()
    if (error) {
      throw normalizeAuthError(error, 'Unable to retrieve authenticated user.')
    }
    return data.user
  },

  /**
   * Retrieve a user's profile from public.profiles (subject to RLS).
   */
  async getProfile(userId) {
    if (!userId) return null

    const { data, error } = await supabase
      .from('profiles')
      .select(PROFILE_COLUMNS)
      .eq('id', userId)
      .maybeSingle()

    if (error) {
      throw new Error(`Unable to load profile: ${error.message}`)
    }

    return data
  },

  /**
   * Retrieve the authenticated user's role using the DB security function.
   */
  async getCurrentUserRole() {
    const { data, error } = await supabase.rpc('get_current_user_role')
    if (error) {
      throw new Error(`Unable to verify user role: ${error.message}`)
    }
    return data
  },

  /**
   * Verify whether the authenticated user is active using the DB security function.
   */
  async isActiveUser() {
    const { data, error } = await supabase.rpc('is_active_user')
    if (error) {
      throw new Error(`Unable to verify account status: ${error.message}`)
    }
    return data === true
  },

  /**
   * Update permitted fields on the authenticated user's profile.
   * Never sends role, is_active, or email (also enforced by DB trigger).
   */
  async updateProfile(userId, { fullName, phone, avatarUrl }) {
    if (!userId) {
      throw new Error('User ID is required to update profile.')
    }

    const trimmedName = (fullName || '').trim()
    if (!trimmedName) {
      throw new Error('Full name cannot be empty.')
    }

    const updates = {
      full_name: trimmedName,
      phone: phone !== undefined ? (phone || '').trim() || null : undefined,
      avatar_url:
        avatarUrl !== undefined ? (avatarUrl || '').trim() || null : undefined,
    }

    // Remove undefined keys so unspecified optional fields are untouched
    Object.keys(updates).forEach((key) => {
      if (updates[key] === undefined) {
        delete updates[key]
      }
    })

    const { data, error } = await supabase
      .from('profiles')
      .update(updates)
      .eq('id', userId)
      .select(PROFILE_COLUMNS)
      .single()

    if (error) {
      throw new Error(`Unable to update profile: ${error.message}`)
    }

    return data
    
  },
// Change Account Password

// Change Account Password

async changePassword({
  accountId,
  email,
  currentPassword,
  newPassword,
}) {
  if (!currentPassword) {
    throw new Error(
      'Please enter your current password.'
    )
  }

  if (!newPassword || newPassword.length < 8) {
    throw new Error(
      'New password must be at least 8 characters long.'
    )
  }

  if (currentPassword === newPassword) {
    throw new Error(
      'New password must be different from your current password.'
    )
  }

  // Verify Current Authenticated Account

  const user = await this.getCurrentUser()

  const suppliedEmail = String(email ?? '')
    .trim()
    .toLowerCase()

  if (
    !user ||
    (!accountId && !suppliedEmail) ||
    (accountId && user.id !== accountId) ||
    (
      suppliedEmail &&
      user.email?.trim().toLowerCase() !== suppliedEmail
    )
  ) {
    throw new Error(
      'Please sign in again before changing your password.'
    )
  }

  // Verify Current Password and Update Password

  const { data, error } =
    await supabase.auth.updateUser({
      current_password: currentPassword,
      password: newPassword,
    })

  if (error) {

    if (error.code === 'current_password_mismatch') {
      throw new Error(
        'Your current password is incorrect.'
      )
    }

    if (error.code === 'current_password_required') {
      throw new Error(
        'Please enter your current password.'
      )
    }

    if (error.code === 'reauthentication_needed') {
      throw new Error(
        'Please sign out and sign in again before changing your password.'
      )
    }

    throw normalizeAuthError(
      error,
      'Unable to change your password.'
    )
  }

  return data.user
},
  /**
   * Request a Supabase password recovery email.
   */
  async requestPasswordReset(email, redirectTo) {
    const trimmedEmail = (email || '').trim().toLowerCase()
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      throw new Error('Please enter a valid email address.')
    }

    const options = redirectTo ? { redirectTo } : undefined
    const { error } = await supabase.auth.resetPasswordForEmail(
      trimmedEmail,
      options
    )

    if (error) {
      throw normalizeAuthError(
        error,
        'Unable to send password recovery email.'
      )
    }
  },

  /**
   * Update password for the current authenticated or recovery session.
   */
  async updatePassword(newPassword) {
    if (!newPassword || newPassword.length < 8) {
      throw new Error('Password must be at least 8 characters long.')
    }

    const { data, error } = await supabase.auth.updateUser({
      password: newPassword,
    })

    if (error) {
      throw normalizeAuthError(error, 'Unable to update password.')
    }

    return data.user
  },

  /**
   * Securely change password for a logged-in user by verifying the current
   * password first via Supabase Auth before updating to the new password.
   */
  
  /**
   * Subscribe to Supabase Auth state changes.
   */
  onAuthStateChange(callback) {
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(callback)
    return subscription
  },
}
