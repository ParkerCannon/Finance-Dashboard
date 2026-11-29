import { formatCurrency } from '../lib/formatters'
import { periodUnitLabel, periodWord, scaleToPeriod, type SpendingPeriod } from '../lib/spendingPeriod'

export interface CategorySpendSlice {
  id: string
  name: string
  color: string
  monthlyTotal: number
  percentage: number
}

interface CategoryPieChartProps {
  slices: CategorySpendSlice[]
  totalMonthly: number
  totalLabel?: string
  period?: SpendingPeriod
  activeCategoryId: string | null
  onActiveCategoryChange: (categoryId: string | null) => void
}

const CENTER = 80
const OUTER_RADIUS = 72
const INNER_RADIUS = 50

function pointForAngle(radius: number, angle: number) {
  const radians = ((angle - 90) * Math.PI) / 180
  return {
    x: CENTER + radius * Math.cos(radians),
    y: CENTER + radius * Math.sin(radians),
  }
}

function donutPath(startAngle: number, endAngle: number): string {
  const outerStart = pointForAngle(OUTER_RADIUS, startAngle)
  const outerEnd = pointForAngle(OUTER_RADIUS, endAngle)
  const innerStart = pointForAngle(INNER_RADIUS, startAngle)
  const innerEnd = pointForAngle(INNER_RADIUS, endAngle)
  const largeArc = endAngle - startAngle > 180 ? 1 : 0

  return [
    `M ${outerStart.x.toFixed(3)} ${outerStart.y.toFixed(3)}`,
    `A ${OUTER_RADIUS} ${OUTER_RADIUS} 0 ${largeArc} 1 ${outerEnd.x.toFixed(3)} ${outerEnd.y.toFixed(3)}`,
    `L ${innerEnd.x.toFixed(3)} ${innerEnd.y.toFixed(3)}`,
    `A ${INNER_RADIUS} ${INNER_RADIUS} 0 ${largeArc} 0 ${innerStart.x.toFixed(3)} ${innerStart.y.toFixed(3)}`,
    'Z',
  ].join(' ')
}

function percentageLabel(value: number): string {
  return `${value.toFixed(1)}%`
}

export function CategoryPieChart({
  slices,
  totalMonthly,
  totalLabel = 'Monthly income',
  period = 'monthly',
  activeCategoryId,
  onActiveCategoryChange,
}: CategoryPieChartProps) {
  const activeSlice = slices.find((slice) => slice.id === activeCategoryId) ?? null
  const visibleSlices = slices.filter((slice) => slice.monthlyTotal > 0)
  const hasActiveSpend = activeSlice !== null && activeSlice.monthlyTotal > 0
  const unitLabel = periodUnitLabel(period)
  const periodName = periodWord(period)
  const amountFor = (monthlyTotal: number) => formatCurrency(scaleToPeriod(monthlyTotal, period))

  const arcs = visibleSlices.reduce<
    Array<{ slice: CategorySpendSlice; startAngle: number; endAngle: number }>
  >((result, slice) => {
    const startAngle = result.length === 0 ? 0 : result[result.length - 1].endAngle
    const endAngle = Math.min(startAngle + slice.percentage * 3.6, 359.999)
    return [...result, { slice, startAngle, endAngle }]
  }, [])

  return (
    <div className="pie-chart-layout">
      <div className="pie-chart-wrap">
        <svg
          className="pie-chart"
          viewBox="0 0 160 160"
          role="img"
          aria-label={`Income and spending breakdown per ${periodName}`}
        >
          {arcs.map(({ slice, startAngle, endAngle }) => {
            const isActive = activeCategoryId === slice.id
            const isDimmed = hasActiveSpend && !isActive
            const label = `${slice.name}: ${percentageLabel(slice.percentage)}, ${amountFor(
              slice.monthlyTotal,
            )} per ${periodName}`

            return (
              <path
                key={slice.id}
                className={`pie-slice${isActive ? ' active' : ''}${isDimmed ? ' dimmed' : ''}`}
                d={donutPath(startAngle, endAngle)}
                fill={slice.color}
                role="button"
                tabIndex={0}
                aria-label={label}
                onMouseEnter={() => onActiveCategoryChange(slice.id)}
                onMouseLeave={() => onActiveCategoryChange(null)}
                onFocus={() => onActiveCategoryChange(slice.id)}
                onBlur={() => onActiveCategoryChange(null)}
                onKeyDown={(event) => {
                  if (event.key === 'Escape') onActiveCategoryChange(null)
                }}
              >
                <title>{label}</title>
              </path>
            )
          })}
        </svg>
        <div className="pie-center" aria-live="polite">
          {activeSlice ? (
            <>
              <span>{activeSlice.name}</span>
              <strong>{percentageLabel(activeSlice.percentage)}</strong>
              <small>{amountFor(activeSlice.monthlyTotal)}{unitLabel}</small>
            </>
          ) : (
            <>
              <span>{totalLabel}</span>
              <strong>{amountFor(totalMonthly)}</strong>
              <small>{visibleSlices.length} slices</small>
            </>
          )}
        </div>
      </div>

      <div className="pie-legend" aria-label={`Income breakdown per ${periodName}`}>
        {visibleSlices.map((slice) => (
          <button
            type="button"
            key={slice.id}
            className={`pie-legend-row${activeCategoryId === slice.id ? ' active' : ''}`}
            onMouseEnter={() => onActiveCategoryChange(slice.id)}
            onMouseLeave={() => onActiveCategoryChange(null)}
            onFocus={() => onActiveCategoryChange(slice.id)}
            onBlur={() => onActiveCategoryChange(null)}
            aria-label={`${slice.name}: ${percentageLabel(slice.percentage)} of ${totalLabel.toLowerCase()}`}
          >
            <span className="color-dot small" style={{ backgroundColor: slice.color }} />
            <span className="pie-legend-copy">
              <strong>{slice.name}</strong>
              <small>{amountFor(slice.monthlyTotal)}{unitLabel}</small>
            </span>
            <span className="pie-legend-percent">{percentageLabel(slice.percentage)}</span>
          </button>
        ))}
      </div>
    </div>
  )
}
