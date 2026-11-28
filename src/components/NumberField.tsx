import { useId } from 'react'

interface NumberFieldProps {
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

export function NumberField({
  label,
  value,
  onChange,
  min = 0,
  max,
  step = 0.01,
  prefix,
  suffix,
  hint,
}: NumberFieldProps) {
  const fieldId = useId()

  return (
    <label className="field" htmlFor={fieldId}>
      <span>{label}</span>
      <span className="input-affix">
        {prefix ? <span className="affix">{prefix}</span> : null}
        <input
          id={fieldId}
          type="number"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(event) => onChange(Number(event.target.value))}
        />
        {suffix ? <span className="affix">{suffix}</span> : null}
      </span>
      {hint ? <small>{hint}</small> : null}
    </label>
  )
}
