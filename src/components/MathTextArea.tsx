import { type KeyboardEvent, type TextareaHTMLAttributes } from 'react'
import { formatNumericValue } from '../lib/inputParsing'
import {
  evaluateMathExpression,
  looksLikeMathExpression,
  MATH_INPUT_TITLE,
} from '../lib/mathExpression'

export interface MathTextAreaProps
  extends Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'onChange' | 'value'> {
  value: string
  onChange: (value: string) => void
}

export function MathTextArea({
  value,
  onChange,
  onKeyDown,
  title,
  ...textareaProps
}: MathTextAreaProps) {
  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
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
    <textarea
      {...textareaProps}
      value={value}
      title={title ?? MATH_INPUT_TITLE}
      onChange={(event) => onChange(event.target.value)}
      onKeyDown={handleKeyDown}
    />
  )
}
