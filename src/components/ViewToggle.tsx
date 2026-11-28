interface ViewToggleOption<T extends string> {
  value: T
  label: string
}

interface ViewToggleProps<T extends string> {
  label: string
  value: T
  options: ViewToggleOption<T>[]
  onChange: (value: T) => void
}

export function ViewToggle<T extends string>({ label, value, options, onChange }: ViewToggleProps<T>) {
  return (
    <div className="view-toggle" role="group" aria-label={label}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          className={option.value === value ? 'active' : ''}
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}
