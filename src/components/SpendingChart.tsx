import type { CategoryBreakdown } from '../types/finance'
import { formatCurrency } from '../lib/formatters'

interface SpendingChartProps {
  items: CategoryBreakdown[]
}

export function SpendingChart({ items }: SpendingChartProps) {
  if (items.length === 0) {
    return <p className="empty-state">Add expenses to see your category breakdown.</p>
  }

  const max = Math.max(...items.map((item) => item.monthlyTotal), 1)

  return (
    <div className="spending-chart">
      {items.map((item) => (
        <div className="chart-row" key={item.categoryId}>
          <div className="chart-row-header">
            <span>{item.name}</span>
            <strong>{formatCurrency(item.monthlyTotal)}/mo</strong>
          </div>
          <div className="chart-track">
            <div
              className="chart-fill"
              style={{
                width: `${(item.monthlyTotal / max) * 100}%`,
                backgroundColor: item.color,
              }}
            />
          </div>
        </div>
      ))}
    </div>
  )
}
