interface ProgressBarProps {
  value: number
  label?: string
  showValue?: boolean
}

export function ProgressBar({ value, label, showValue = true }: ProgressBarProps) {
  const bounded = Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0))
  const percent = bounded * 100

  return (
    <div className="progress-block">
      {label || showValue ? (
        <div className="progress-header">
          {label ? <span>{label}</span> : null}
          {showValue ? <span>{percent.toFixed(1)}%</span> : null}
        </div>
      ) : null}
      <div
        className="progress-track"
        role="progressbar"
        aria-valuenow={Number(percent.toFixed(1))}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={label ?? 'Progress'}
      >
        <div className="progress-fill" style={{ width: `${percent}%` }} />
      </div>
    </div>
  )
}
