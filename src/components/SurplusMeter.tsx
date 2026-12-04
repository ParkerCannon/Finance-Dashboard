export interface SurplusMeterSegment {
  id: string
  label: string
  value: number
  color: string
}

interface SurplusMeterProps {
  applied: number
  base: number
  label?: string
  ariaLabel?: string
  segments?: SurplusMeterSegment[]
}

export function SurplusMeter({
  applied,
  base,
  label = 'applied to principal',
  ariaLabel,
  segments,
}: SurplusMeterProps) {
  const percent = base > 0 ? Math.max(0, (applied / base) * 100) : 0
  const width = Math.min(100, percent)

  if (segments && segments.length > 0) {
    const stacked = segments
      .filter((segment) => segment.value > 0)
      .reduce<Array<SurplusMeterSegment & { percent: number }>>((result, segment) => {
        const usedPercent = result.reduce((total, item) => total + item.percent, 0)
        const remainingPercent = Math.max(0, 100 - usedPercent)
        const segmentPercent =
          base > 0 ? Math.max(0, Math.min(remainingPercent, (segment.value / base) * 100)) : 0
        if (segmentPercent > 0) {
          result.push({ ...segment, percent: segmentPercent })
        }
        return result
      }, [])

    const segmentSummary = stacked
      .map((segment) => `${segment.label} ${Math.round((segment.percent / 100) * (base > 0 ? 100 : 0))}%`)
      .join(', ')

    const resolvedLabel =
      ariaLabel ??
      `${Math.round(width)}% of remaining income ${label}${segmentSummary ? `: ${segmentSummary}` : ''}`

    return (
      <div
        className="surplus-meter surplus-meter-stacked"
        role="img"
        aria-label={resolvedLabel}
      >
        {stacked.map((segment) => (
          <span
            key={segment.id}
            className="surplus-meter-segment"
            style={{ width: `${segment.percent}%`, background: segment.color }}
            title={`${segment.label}: ${Math.round(segment.percent)}%`}
            aria-hidden="true"
          />
        ))}
      </div>
    )
  }

  return (
    <div
      className="surplus-meter"
      role="img"
      aria-label={ariaLabel ?? `${Math.round(percent)}% of remaining income ${label}`}
    >
      <span style={{ width: `${width}%` }} />
    </div>
  )
}
