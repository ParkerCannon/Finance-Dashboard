import { useId, useState, type KeyboardEvent } from 'react'
import { parseDateInput } from '../lib/inputParsing'
import { evaluateDateMathExpression, looksLikeMathExpression } from '../lib/mathExpression'

interface DateTextFieldProps {
  label: string
  value: string
  onChange: (value: string) => void
  hint?: string
}

export function DateTextField({ label, value, onChange, hint }: DateTextFieldProps) {
  const fieldId = useId()
  const [draft, setDraft] = useState(value)
  const [focused, setFocused] = useState(false)
  const [error, setError] = useState('')

  const displayValue = focused ? draft : value

  const handleFocus = () => {
    setDraft(value)
    setError('')
    setFocused(true)
  }

  const handleChange = (next: string) => {
    setDraft(next)
    setError('')
    const parsed = parseDateInput(next)
    if (parsed) onChange(parsed)
  }

  const handleBlur = () => {
    const parsed = parseDateInput(draft)
    if (parsed) {
      setDraft(parsed)
      onChange(parsed)
      setError('')
    } else {
      setDraft(value)
      setError('Use YYYY-MM-DD or M/D/YYYY.')
    }
    setFocused(false)
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== 'Enter') return
    const result = evaluateDateMathExpression(draft, value)
    if (result === null) {
      if (looksLikeMathExpression(draft)) event.preventDefault()
      return
    }

    event.preventDefault()
    setDraft(result)
    onChange(result)
    setError('')
  }

  return (
    <label className="field" htmlFor={fieldId}>
      <span>{label}</span>
      <input
        id={fieldId}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        placeholder="YYYY-MM-DD"
        value={displayValue}
        title="Type a date, or math such as +7 for a day offset, and press Enter to calculate."
        onFocus={handleFocus}
        onChange={(event) => handleChange(event.target.value)}
        onKeyDown={handleKeyDown}
        onBlur={handleBlur}
        aria-invalid={error.length > 0}
      />
      {error ? <small className="error-text">{error}</small> : hint ? <small>{hint}</small> : null}
    </label>
  )
}
