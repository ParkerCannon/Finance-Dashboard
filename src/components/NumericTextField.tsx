import { useId, useState } from 'react'
import { formatNumericValue, normalizeNumericInput, parseNumericInput } from '../lib/inputParsing'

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
}: NumericTextFieldProps) {
  const fieldId = useId()
  const [draft, setDraft] = useState(() => formatNumericValue(value))
  const [focused, setFocused] = useState(false)

  const displayValue = focused ? draft : formatNumericValue(value)

  const handleFocus = () => {
    setDraft(formatNumericValue(value))
    setFocused(true)
  }

  const handleChange = (next: string) => {
    setDraft(next)
    if (next.trim() === '') {
      onChange(0)
      return
    }
    const parsed = parseNumericInput(next)
    if (parsed !== null) onChange(parsed)
  }

  const handleBlur = () => {
    const normalized = normalizeNumericInput(draft, { min, max })
    setDraft(formatNumericValue(normalized))
    onChange(normalized)
    setFocused(false)
  }

  return (
    <label className="field" htmlFor={fieldId}>
      <span>{label}</span>
      <span className="input-affix">
        {prefix ? <span className="affix">{prefix}</span> : null}
        <input
          id={fieldId}
          type="text"
          inputMode={step < 1 ? 'decimal' : 'numeric'}
          autoComplete="off"
          value={displayValue}
          onFocus={handleFocus}
          onChange={(event) => handleChange(event.target.value)}
          onBlur={handleBlur}
        />
        {suffix ? <span className="affix">{suffix}</span> : null}
      </span>
      {hint ? <small>{hint}</small> : null}
    </label>
  )
}
