interface SurplusMeterProps {
  applied: number
  suggested: number
}

export function SurplusMeter({ applied, suggested }: SurplusMeterProps) {
  const percent = suggested > 0 ? Math.min(100, Math.max(0, (applied / suggested) * 100)) : 0

  return (
    <div
      className="surplus-meter"
      role="img"
      aria-label={`${percent.toFixed(0)}% of the suggested surplus applied`}
    >
      <span style={{ width: `${percent}%` }} />
    </div>
  )
}
