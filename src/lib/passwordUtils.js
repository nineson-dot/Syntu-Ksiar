/**
 * Shared password strength & contact validation helpers for Syntu Ksiar auth flows.
 */

export function evaluatePasswordStrength(password = '') {
  const value = String(password)
  const checks = {
    minLength: value.length >= 8,
    hasUpper: /[A-Z]/.test(value),
    hasLower: /[a-z]/.test(value),
    hasNumber: /\d/.test(value),
    hasSpecial: /[^A-Za-z0-9]/.test(value),
  }

  let score = 0
  if (checks.minLength) score += 1
  if (checks.hasUpper && checks.hasLower) score += 1
  if (checks.hasNumber) score += 1
  if (checks.hasSpecial) score += 1

  const labels = ['Too Weak', 'Weak', 'Fair', 'Good', 'Strong']
  const label = value.length === 0 ? '' : labels[score]

  return {
    score, // 0..4
    label,
    checks,
    isStrongEnough:
      checks.minLength &&
      checks.hasUpper &&
      checks.hasLower &&
      checks.hasNumber,
  }
}

export function validatePhoneNumber(phone = '') {
  const trimmed = String(phone).trim()
  if (!trimmed) {
    return 'Phone number is required.'
  }
  const digits = trimmed.replace(/\D/g, '')
  if (digits.length < 10 || digits.length > 15) {
    return 'Please enter a valid phone number (10 to 15 digits).'
  }
  if (!/^[+\d\s()-]+$/.test(trimmed)) {
    return 'Phone number contains invalid characters.'
  }
  return null
}

export function validateEmailAddress(email = '') {
  const trimmed = String(email).trim()
  if (!trimmed) {
    return 'Email address is required.'
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
    return 'Please enter a valid email address.'
  }
  return null
}
