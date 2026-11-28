import type { CompoundYearRow } from '../types/finance'
import { formatCurrency } from '../lib/formatters'

interface GrowthChartProps {
  rows: CompoundYearRow[]
  label?: string
  initialBalance?: number
}

function formatYear(year: number): string {
  return Number.isInteger(year) ? String(year) : year.toFixed(2)
}

export function GrowthChart({
  rows,
  label = 'Compound interest growth chart',
  initialBalance,
}: GrowthChartProps) {
  if (rows.length === 0) {
    return <p className="empty-state">Enter a positive time horizon to see the growth chart.</p>
  }

  const startBalance = Math.max(0, initialBalance ?? rows[0].balance)
  const chartRows: CompoundYearRow[] = [
    { year: 0, balance: startBalance, contributions: 0, interest: 0 },
    ...rows.filter((row) => row.year > 0),
  ]
  const lastRow = chartRows[chartRows.length - 1]
  const maxBalance = Math.max(...chartRows.map((row) => row.balance), 1)
  const points = chartRows.map((row, index) => {
    const x = chartRows.length === 1 ? 40 : 40 + (index / (chartRows.length - 1)) * 720
    const y = 220 - (row.balance / maxBalance) * 180
    return { x, y, row }
  })
  const polyline = points.map((point) => `${point.x},${point.y}`).join(' ')
  const area = `40,220 ${polyline} ${points[points.length - 1].x},220`
  const lastPoint = points[points.length - 1]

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
          Year {formatYear(lastRow.year)}
        </text>
        <text x="45" y="35" className="axis-label">
          {formatCurrency(maxBalance)}
        </text>
        <text
          x={Math.min(lastPoint.x + 8, 752)}
          y={Math.max(lastPoint.y - 8, 28)}
          className="chart-value-label"
        >
          {formatCurrency(lastRow.balance)}
        </text>
      </svg>
    </div>
  )
}
