interface SurplusMeterProps {
  applied: number
  base: number
  label?: string
}

export function SurplusMeter({ applied, base, label = 'applied to principal' }: SurplusMeterProps) {
  const percent = base > 0 ? Math.max(0, (applied / base) * 100) : 0
  const width = Math.min(100, percent)

  return (
    <div
      className="surplus-meter"
      role="img"
      aria-label={`${Math.round(percent)}% of remaining income ${label}`}
    >
      <span style={{ width: `${width}%` }} />
    </div>
  )
}
