import type { AmortizationRow } from '../types/finance'

interface PayoffTimelineProps {
  baseline: AmortizationRow[]
  accelerated: AmortizationRow[]
  acceleratedLabel?: string
  monthsEarlier?: number
}

interface TimelinePoint {
  month: number
  balance: number
}

function toPoints(rows: AmortizationRow[]): TimelinePoint[] {
  if (rows.length === 0) return []
  const startingBalance = rows[0].balance + rows[0].principal
  return [
    { month: 0, balance: startingBalance },
    ...rows.map((row) => ({ month: row.period, balance: row.balance })),
  ]
}

export function PayoffTimeline({
  baseline,
  accelerated,
  acceleratedLabel = 'Accelerated payoff',
  monthsEarlier,
}: PayoffTimelineProps) {
  const baselinePoints = toPoints(baseline)
  const acceleratedPoints = toPoints(accelerated)
  if (baselinePoints.length === 0 || acceleratedPoints.length === 0) {
    return <p className="empty-state">Enter valid loan details to see a payoff timeline.</p>
  }

  const baselineEndPoint = baselinePoints[baselinePoints.length - 1]
  const acceleratedEndPoint = acceleratedPoints[acceleratedPoints.length - 1]
  const baselineMonths = baselineEndPoint.month
  const acceleratedMonths = acceleratedEndPoint.month
  const savedMonths = monthsEarlier ?? Math.max(0, baselineMonths - acceleratedMonths)
  const maxMonth = Math.max(baselineMonths, acceleratedMonths, 1)
  const maxBalance = Math.max(baselinePoints[0].balance, acceleratedPoints[0].balance, 1)
  const plot = (point: TimelinePoint) => ({
    x: 40 + (point.month / maxMonth) * 720,
    y: 220 - (point.balance / maxBalance) * 180,
  })
  const lineFor = (points: TimelinePoint[]) =>
    points
      .map((point) => {
        const { x, y } = plot(point)
        return `${x.toFixed(1)},${y.toFixed(1)}`
      })
      .join(' ')
  const baselineLine = lineFor(baselinePoints)
  const acceleratedLine = lineFor(acceleratedPoints)
  const baselineEnd = plot(baselineEndPoint)
  const acceleratedEnd = plot(acceleratedEndPoint)
  const acceleratedArea = `40,220 ${acceleratedLine} ${acceleratedEnd.x.toFixed(1)},220`
  const gainStartX = acceleratedEnd.x
  const gainEndX = baselineEnd.x

  return (
    <div className="timeline-wrap">
      <svg viewBox="0 0 800 260" role="img" aria-label="Loan balance payoff timeline">
        <line x1="40" y1="220" x2="760" y2="220" className="axis" />
        <line x1="40" y1="40" x2="40" y2="220" className="axis" />
        {savedMonths > 0 && gainEndX > gainStartX ? (
          <>
            <rect
              x={gainStartX}
              y="40"
              width={gainEndX - gainStartX}
              height="180"
              className="timeline-gain"
            />
            {gainEndX - gainStartX > 70 ? (
              <text
                x={(gainStartX + gainEndX) / 2}
                y="56"
                textAnchor="middle"
                className="timeline-gain-label"
              >
                {savedMonths} mo saved
              </text>
            ) : null}
          </>
        ) : null}
        <polygon points={acceleratedArea} className="timeline-area" />
        <polyline points={baselineLine} className="timeline-line baseline" />
        <polyline points={acceleratedLine} className="timeline-line accelerated" />
        <circle cx={baselineEnd.x} cy={baselineEnd.y} r="4" className="timeline-dot baseline" />
        <circle cx={acceleratedEnd.x} cy={acceleratedEnd.y} r="4" className="timeline-dot accelerated" />
        <text x="40" y="238" className="axis-label">
          Month 0
        </text>
        <text x="760" y="238" textAnchor="end" className="axis-label">
          Month {maxMonth}
        </text>
        <text x="45" y="35" className="axis-label">
          {maxBalance.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })}
        </text>
      </svg>
      <div className="timeline-legend">
        <span>
          <i className="legend-line baseline" /> Standard payoff · {baselineMonths} mo
        </span>
        <span>
          <i className="legend-line accelerated" /> {acceleratedLabel} · {acceleratedMonths} mo
        </span>
        {savedMonths > 0 ? <span className="timeline-earlier">{savedMonths} months earlier</span> : null}
      </div>
    </div>
  )
}
