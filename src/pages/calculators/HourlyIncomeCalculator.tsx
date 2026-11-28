import { useEffect, useMemo, useState } from 'react'
import { NumberField } from '../../components/NumberField'
import { ResultTile } from '../../components/ResultTile'
import { useFinance } from '../../hooks/useFinance'
import { calculateHourlyIncome } from '../../lib/calculations'
import { formatCurrency, formatNumber } from '../../lib/formatters'
import type { EmploymentType, HourlyIncomeInputs } from '../../types/finance'

const initialInputs: HourlyIncomeInputs = {
  hourlyRate: 25,
  employmentType: 'full-time',
  hoursPerWeek: 40,
  weeksWorked: 52,
  overtimeHoursPerWeek: 0,
  overtimeMultiplier: 1.5,
  bonus: 0,
  taxPercent: 0,
}

export function HourlyIncomeCalculator() {
  const { applyHourlyIncome } = useFinance()
  const [inputs, setInputs] = useState<HourlyIncomeInputs>(initialInputs)
  const [applied, setApplied] = useState(false)
  const result = useMemo(() => calculateHourlyIncome(inputs), [inputs])

  useEffect(() => {
    if (!applied) return
    const timeout = window.setTimeout(() => setApplied(false), 4000)
    return () => window.clearTimeout(timeout)
  }, [applied])

  const set = <K extends keyof HourlyIncomeInputs,>(key: K, value: HourlyIncomeInputs[K]) =>
    setInputs((current) => ({ ...current, [key]: value }))

  const setEmploymentType = (type: EmploymentType) =>
    setInputs((current) => ({
      ...current,
      employmentType: type,
      hoursPerWeek: type === 'full-time' ? 40 : 20,
    }))

  const applyToIncome = () => {
    applyHourlyIncome(result.grossAnnual, result.netMonthly)
    setApplied(true)
  }

  return (
    <div className="page-stack">
      <section className="panel">
        <div className="panel-header">
          <div>
            <span className="eyebrow">Hourly to annual</span>
            <h2>Pay details</h2>
          </div>
        </div>

        <div className="segmented-control" role="group" aria-label="Employment type">
          <button
            type="button"
            className={inputs.employmentType === 'full-time' ? 'active' : ''}
            onClick={() => setEmploymentType('full-time')}
          >
            Full-time
          </button>
          <button
            type="button"
            className={inputs.employmentType === 'part-time' ? 'active' : ''}
            onClick={() => setEmploymentType('part-time')}
          >
            Part-time
          </button>
        </div>

        <div className="form-grid">
          <NumberField
            label="Hourly rate"
            prefix="$"
            step={0.01}
            value={inputs.hourlyRate}
            onChange={(value) => set('hourlyRate', value)}
          />
          <NumberField
            label="Hours per week"
            suffix="hrs"
            step={1}
            value={inputs.hoursPerWeek}
            onChange={(value) => set('hoursPerWeek', value)}
          />
          <NumberField
            label="Weeks worked per year"
            suffix="weeks"
            step={1}
            value={inputs.weeksWorked}
            onChange={(value) => set('weeksWorked', value)}
          />
          <NumberField
            label="Overtime hours per week"
            suffix="hrs"
            step={1}
            value={inputs.overtimeHoursPerWeek}
            onChange={(value) => set('overtimeHoursPerWeek', value)}
          />
          <NumberField
            label="Overtime multiplier"
            suffix="×"
            step={0.1}
            value={inputs.overtimeMultiplier}
            onChange={(value) => set('overtimeMultiplier', value)}
          />
          <NumberField
            label="Bonuses"
            prefix="$"
            value={inputs.bonus}
            onChange={(value) => set('bonus', value)}
          />
          <NumberField
            label="Estimated tax / withholding"
            suffix="%"
            step={1}
            max={100}
            value={inputs.taxPercent}
            onChange={(value) => set('taxPercent', value)}
            hint="Optional. Enter 0 for gross-only results."
          />
        </div>
      </section>

      <section className="panel">
        <div className="panel-header">
          <div>
            <span className="eyebrow">Results</span>
            <h2>Estimated annual pay</h2>
          </div>
          <button className="button primary" type="button" onClick={applyToIncome}>
            Use as income
          </button>
        </div>
        {applied ? (
          <p className="inline-success">
            Applied to your Income page. Annual income uses gross pay; monthly take-home uses the
            estimated net amount.
          </p>
        ) : null}
        <div className="result-grid">
          <ResultTile label="Gross annual income" value={formatCurrency(result.grossAnnual)} emphasis />
          <ResultTile label="Estimated take-home" value={formatCurrency(result.netAnnual)} />
          <ResultTile label="Gross monthly" value={formatCurrency(result.grossMonthly)} />
          <ResultTile label="Estimated monthly take-home" value={formatCurrency(result.netMonthly)} />
          <ResultTile label="Gross weekly" value={formatCurrency(result.grossWeekly)} />
          <ResultTile label="Gross biweekly" value={formatCurrency(result.grossBiweekly)} />
          <ResultTile label="Regular pay" value={formatCurrency(result.regularPay)} />
          <ResultTile label="Overtime pay" value={formatCurrency(result.overtimePay)} />
          <ResultTile label="Estimated taxes" value={formatCurrency(result.estimatedTaxes)} />
          <ResultTile
            label="Effective hourly rate"
            value={formatCurrency(result.effectiveHourlyRate)}
          />
        </div>
        <p className="muted">
          Based on {formatNumber(result.totalHoursWorked)} total hours worked per year. Overtime
          multiplier is editable and defaults to 1.5×; this is an estimate, not tax or employment
          advice.
        </p>
      </section>
    </div>
  )
}
