interface SurplusMeterProps {
  applied: number
  base: number
}

export function SurplusMeter({ applied, base }: SurplusMeterProps) {
  const percent = base > 0 ? Math.max(0, (applied / base) * 100) : 0
  const width = Math.min(100, percent)

  return (
    <div
      className="surplus-meter"
      role="img"
      aria-label={`${Math.round(percent)}% of remaining income applied to principal`}
    >
      <span style={{ width: `${width}%` }} />
    </div>
  )
}
