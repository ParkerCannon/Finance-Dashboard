interface SurplusMeterProps {
  applied: number
  suggested: number
}

export function SurplusMeter({ applied, suggested }: SurplusMeterProps) {
  const percent = suggested > 0 ? Math.max(0, (applied / suggested) * 100) : 0
  const width = Math.min(100, percent)

  return (
    <div
      className="surplus-meter"
      role="img"
      aria-label={`${Math.round(percent)}% of the suggested surplus applied`}
    >
      <span style={{ width: `${width}%` }} />
    </div>
  )
}
