import { Check, Circle } from 'lucide-react'
import { evaluatePasswordStrength } from '../../lib/passwordUtils.js'

const barColors = [
  'bg-red-500',
  'bg-orange-500',
  'bg-amber-500',
  'bg-secondary-green',
  'bg-primary-green',
]

export function PasswordStrengthMeter({ password }) {
  if (!password) return null

  const { score, label, checks } = evaluatePasswordStrength(password)
  const activeColor = barColors[score] || barColors[0]

  const rules = [
    { key: 'minLength', text: 'At least 8 characters', met: checks.minLength },
    {
      key: 'case',
      text: 'Uppercase & lowercase letters',
      met: checks.hasUpper && checks.hasLower,
    },
    { key: 'number', text: 'At least one number', met: checks.hasNumber },
    {
      key: 'special',
      text: 'Special character (recommended)',
      met: checks.hasSpecial,
    },
  ]

  return (
    <div className="mt-2.5 space-y-2 rounded-lg bg-beige border border-light-green p-3">
      <div className="flex items-center justify-between text-xs">
        <span className="text-secondary-green font-medium">
          Password strength
        </span>
        <span className="font-semibold text-primary-green">{label}</span>
      </div>

      <div className="grid grid-cols-4 gap-1.5" aria-hidden="true">
        {[1, 2, 3, 4].map((segment) => (
          <div
            key={segment}
            className={`h-1.5 rounded-full transition-colors ${
              score >= segment ? activeColor : 'bg-light-green'
            }`}
          />
        ))}
      </div>

      <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1 pt-1 text-xs">
        {rules.map((rule) => (
          <li
            key={rule.key}
            className={`flex items-center gap-1.5 ${
              rule.met ? 'text-primary-green font-medium' : 'text-secondary-green'
            }`}
          >
            {rule.met ? <Check size={13} /> : <Circle size={10} />}
            <span>{rule.text}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
