import { useId, useState, type KeyboardEvent } from 'react'
import {
  formatNumericValue,
  normalizeNumericInput,
  parseNumericInput,
  stripTypedAffixes,
} from '../lib/inputParsing'
import { activeCurrencyPrefix } from '../lib/formatters'
import {
  evaluateMathExpression,
  looksLikeMathExpression,
  MATH_INPUT_TITLE,
} from '../lib/mathExpression'

interface NumericTextFieldProps {
  label: string
  value: number
  onChange: (value: number) => void
  min?: number
  max?: number
  step?: number
  prefix?: string
  suffix?: string
  hint?: string
  displayValue?: number
}

export function NumericTextField({
  label,
  value,
  onChange,
  min,
  max,
  step = 0.01,
  prefix,
  suffix,
  hint,
  displayValue,
}: NumericTextFieldProps) {
  const fieldId = useId()
  const [draft, setDraft] = useState(() => formatNumericValue(value))
  const [focused, setFocused] = useState(false)
  const effectivePrefix = prefix === '$' ? activeCurrencyPrefix() : prefix

  const visibleValue = focused ? draft : formatNumericValue(displayValue ?? value)

  const handleFocus = () => {
    setDraft(formatNumericValue(value))
    setFocused(true)
  }

  const handleChange = (next: string) => {
    setDraft(next)
    const cleaned = stripTypedAffixes(next, effectivePrefix, suffix)
    if (cleaned === '') {
      onChange(0)
      return
    }
    const parsed = parseNumericInput(cleaned)
    if (parsed !== null) onChange(clampValue(parsed))
  }

  const handleBlur = () => {
    const normalized = normalizeNumericInput(stripTypedAffixes(draft, effectivePrefix, suffix), {
      min,
      max,
    })
    setDraft(formatNumericValue(normalized))
    onChange(normalized)
    setFocused(false)
  }

  const clampValue = (value: number) => {
    if (min !== undefined && value < min) return min
    if (max !== undefined && value > max) return max
    return value
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== 'Enter') return
    const cleaned = stripTypedAffixes(draft, effectivePrefix, suffix)
    const result = evaluateMathExpression(cleaned)
    if (result === null) {
      const plainValue = parseNumericInput(cleaned)
      if (plainValue === null) {
        if (looksLikeMathExpression(cleaned)) event.preventDefault()
        return
      }
      event.preventDefault()
      const clamped = clampValue(plainValue)
      setDraft(formatNumericValue(clamped))
      onChange(clamped)
      return
    }

    event.preventDefault()
    const clamped = clampValue(result)
    setDraft(formatNumericValue(clamped))
    onChange(clamped)
  }

  return (
    <label className="field" htmlFor={fieldId}>
      <span>{label}</span>
      <span className="input-affix">
        {effectivePrefix ? <span className="affix">{effectivePrefix}</span> : null}
        <input
          id={fieldId}
          type="text"
          inputMode={step < 1 ? 'decimal' : 'numeric'}
          autoComplete="off"
          value={visibleValue}
          title={MATH_INPUT_TITLE}
          onFocus={handleFocus}
          onChange={(event) => handleChange(event.target.value)}
          onKeyDown={handleKeyDown}
          onBlur={handleBlur}
        />
        {suffix ? <span className="affix">{suffix}</span> : null}
      </span>
      {hint ? <small>{hint}</small> : null}
    </label>
  )
}
