import { type InputHTMLAttributes, type KeyboardEvent } from 'react'
import { formatNumericValue } from '../lib/inputParsing'
import {
  evaluateMathExpression,
  looksLikeMathExpression,
  MATH_INPUT_TITLE,
} from '../lib/mathExpression'

export interface MathTextInputProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value'> {
  value: string
  onChange: (value: string) => void
}

export function MathTextInput({
  value,
  onChange,
  onKeyDown,
  title,
  ...inputProps
}: MathTextInputProps) {
  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    onKeyDown?.(event)
    if (event.defaultPrevented || event.key !== 'Enter') return

    const result = evaluateMathExpression(event.currentTarget.value)
    if (result === null) {
      if (looksLikeMathExpression(event.currentTarget.value)) event.preventDefault()
      return
    }

    event.preventDefault()
    onChange(formatNumericValue(result))
  }

  return (
    <input
      {...inputProps}
      value={value}
      title={title ?? MATH_INPUT_TITLE}
      onChange={(event) => onChange(event.target.value)}
      onKeyDown={handleKeyDown}
    />
  )
}
