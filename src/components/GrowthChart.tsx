import type { CompoundYearRow } from '../types/finance'
import { formatCurrency } from '../lib/formatters'

interface GrowthChartProps {
  rows: CompoundYearRow[]
  label?: string
}

export function GrowthChart({ rows, label = 'Compound interest growth chart' }: GrowthChartProps) {
  if (rows.length === 0) {
    return <p className="empty-state">Enter a positive time horizon to see the growth chart.</p>
  }

  const maxBalance = Math.max(...rows.map((row) => row.balance), 1)
  const points = rows.map((row, index) => {
    const x = rows.length === 1 ? 40 : 40 + (index / (rows.length - 1)) * 720
    const y = 220 - (row.balance / maxBalance) * 180
    return { x, y, row }
  })
  const polyline = points.map((point) => `${point.x},${point.y}`).join(' ')
  const area = `40,220 ${polyline} ${points[points.length - 1].x},220`

  return (
    <div className="chart-svg-wrap">
      <svg viewBox="0 0 800 260" role="img" aria-label={label}>
        <line x1="40" y1="220" x2="760" y2="220" className="axis" />
        <line x1="40" y1="40" x2="40" y2="220" className="axis" />
        <polygon points={area} className="chart-area" />
        <polyline points={polyline} className="chart-line" />
        {points.map((point) => (
          <circle key={point.row.year} cx={point.x} cy={point.y} r="3" className="chart-dot" />
        ))}
        <text x="40" y="238" className="axis-label">
          Year 0
        </text>
        <text x="760" y="238" textAnchor="end" className="axis-label">
          Year {rows[rows.length - 1].year}
        </text>
        <text x="45" y="35" className="axis-label">
          {formatCurrency(maxBalance)}
        </text>
      </svg>
    </div>
  )
}
