import type { FinanceData } from '../types/finance'
import {
  buildBudgetAllocationRequests,
  calculateEmergencyFund,
  calculateHourlyIncome,
  calculateMonthlyBudget,
  calculateSavingsGoal,
  normalizeToMonthly,
  resolveBudgetAllocations,
  roundCurrency,
  savingsAllocationId,
} from './calculations'
import {
  formatCurrencyIn,
  formatDate,
  formatNumber,
  formatPercent,
} from './formatters'
import { periodUnitLabel, scaleToPeriod } from './spendingPeriod'

export interface ProfileStat {
  label: string
  value: string
}

export interface ProfileSpendingRow {
  name: string
  color: string
  monthly: string
  annual: string
  percentage: string
  monthlyValue: number
  shareValue: number
}

export interface ProfileDetailRow {
  label: string
  value: string
}

export interface ProfileGoalRow {
  name: string
  target: string
  saved: string
  contribution: string
  progress: string
  timeline: string
}

export interface ProfileAllocationRow {
  name: string
  priority: number
  percent: string
  amount: string
}

export interface ProfileAnnualIncomeSpent {
  amount: string
  annualIncome: string
  percent: string
  summary: string
}

export interface FinancialProfileReport {
  generatedAt: string
  currency: string
  versionLabel: string
  annualIncomeSpent: ProfileAnnualIncomeSpent
  stats: ProfileStat[]
  incomeSnapshotMetrics: ProfileStat[]
  spendingRows: ProfileSpendingRow[]
  spendingTotal: ProfileDetailRow
  remainingIncome: ProfileDetailRow
  emergencyRows: ProfileDetailRow[]
  goalRows: ProfileGoalRow[]
  allocationRows: ProfileAllocationRow[]
}

export interface BuildFinancialProfileOptions {
  generatedAt?: Date
  versionLabel?: string
}

export function profilePdfFileName(date = new Date()): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `finance-thinkdash-profile-${year}-${month}-${day}.pdf`
}

function formatGeneratedAt(date: Date): string {
  return date.toLocaleString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}

function formatTimeline(months: number | null, payoffDate: string | null): string {
  if (months === 0) return 'Funded'
  if (months === null || !payoffDate) return 'No projection'
  return `${formatNumber(months)} months · ${formatDate(payoffDate)}`
}

export function buildFinancialProfile(
  data: FinanceData,
  options: BuildFinancialProfileOptions = {},
): FinancialProfileReport {
  const generatedAt = options.generatedAt ?? new Date()
  const currency = data.primaryCurrency
  const money = (value: number) => formatCurrencyIn(roundCurrency(value), currency)
  const budget = calculateMonthlyBudget(data)
  const emergency = calculateEmergencyFund(data)
  const allocations = resolveBudgetAllocations(
    buildBudgetAllocationRequests(data, budget),
    budget.remainingIncome,
    data.calculators.budgetConstraints.enabled,
  )

  const monthlyByCategory = new Map<string, number>()
  for (const expense of data.expenses) {
    const categoryId = expense.categoryId
    monthlyByCategory.set(
      categoryId,
      (monthlyByCategory.get(categoryId) ?? 0) +
        normalizeToMonthly(expense.amount, expense.frequency),
    )
  }

  const chartTotal = budget.monthlyExpenses + budget.remainingIncome
  const percentageFor = (amount: number) => (chartTotal > 0 ? (amount / chartTotal) * 100 : 0)
  const spendingRows: ProfileSpendingRow[] = data.categories
    .map((category) => ({
      name: category.name,
      color: category.color,
      monthlyTotal: monthlyByCategory.get(category.id) ?? 0,
    }))
    .filter((row) => row.monthlyTotal > 0)
    .sort((a, b) => b.monthlyTotal - a.monthlyTotal)
    .map((row) => ({
      name: row.name,
      color: row.color,
      monthly: money(row.monthlyTotal),
      annual: money(scaleToPeriod(row.monthlyTotal, 'annual')),
      percentage: formatPercent(percentageFor(row.monthlyTotal)),
      monthlyValue: roundCurrency(row.monthlyTotal),
      shareValue: percentageFor(row.monthlyTotal),
    }))

  if (budget.remainingIncome > 0) {
    spendingRows.push({
      name: 'Remaining income',
      color: '#94A3B8',
      monthly: money(budget.remainingIncome),
      annual: money(scaleToPeriod(budget.remainingIncome, 'annual')),
      percentage: formatPercent(percentageFor(budget.remainingIncome)),
      monthlyValue: roundCurrency(budget.remainingIncome),
      shareValue: percentageFor(budget.remainingIncome),
    })
  }

  const goals = [...data.calculators.savingsGoals].sort((a, b) => a.sortOrder - b.sortOrder)
  const goalRows: ProfileGoalRow[] = goals.map((goal) => {
    const monthlyContribution = allocations.byId[savingsAllocationId(goal.id)]?.effective ?? 0
    const projection = calculateSavingsGoal({ ...goal, monthlyContribution })
    const progress = goal.targetAmount > 0 ? (goal.currentSavings / goal.targetAmount) * 100 : 0
    return {
      name: goal.goalName || 'Savings goal',
      target: money(goal.targetAmount),
      saved: money(goal.currentSavings),
      contribution: `${money(monthlyContribution)}/mo`,
      progress: formatPercent(progress),
      timeline: formatTimeline(projection.monthsToGoal, projection.payoffDate),
    }
  })

  const allocationRows: ProfileAllocationRow[] = allocations.allocations.map((allocation) => ({
    name: allocation.label,
    priority: allocation.priority,
    percent: allocation.effectivePercent === null ? '—' : formatPercent(allocation.effectivePercent),
    amount: money(allocation.effective),
  }))

  const annualSpent = scaleToPeriod(budget.monthlyExpenses, 'annual')
  const annualIncome = scaleToPeriod(budget.monthlyIncome, 'annual')
  const annualIncomeSpentPercent = annualIncome > 0 ? (annualSpent / annualIncome) * 100 : 0
  const hourly = calculateHourlyIncome(data.calculators.hourlyIncome)

  const settings = data.emergencyFund
  const incomeLowPercent = Math.min(settings.incomeLowPercent, settings.incomeHighPercent)
  const incomeHighPercent = Math.max(settings.incomeLowPercent, settings.incomeHighPercent)

  return {
    generatedAt: formatGeneratedAt(generatedAt),
    currency,
    versionLabel: options.versionLabel ?? '',
    annualIncomeSpent: {
      amount: money(annualSpent),
      annualIncome: money(annualIncome),
      percent: formatPercent(annualIncomeSpentPercent),
      summary:
        annualIncome > 0
          ? `${money(annualSpent)} spent of ${money(annualIncome)} annual income · ${formatPercent(annualIncomeSpentPercent)}`
          : `${money(annualSpent)} spent annually · Annual income not set`,
    },
    stats: [
      { label: 'Monthly income', value: money(budget.monthlyIncome) },
      { label: 'Monthly expenses', value: money(budget.monthlyExpenses) },
      { label: 'Remaining income', value: money(budget.remainingIncome) },
      { label: 'Annual income on file', value: money(data.income.annualIncome) },
    ],
    incomeSnapshotMetrics: [
      { label: 'Estimated take-home pay for the year', value: money(hourly.netAnnual) },
      { label: 'Tax withholding', value: formatPercent(data.calculators.hourlyIncome.taxPercent) },
      { label: 'Estimated taxes', value: money(hourly.estimatedTaxes) },
      { label: 'Overtime pay', value: money(hourly.overtimePay) },
      { label: 'Current savings', value: money(data.emergencyFund.currentSavings) },
    ],
    spendingRows,
    spendingTotal: {
      label: 'Total tracked',
      value: `${money(budget.monthlyExpenses)}/mo · ${money(
        scaleToPeriod(budget.monthlyExpenses, 'annual'),
      )}${periodUnitLabel('annual')}`,
    },
    remainingIncome: {
      label: 'Remaining income',
      value: `${money(budget.remainingIncome)}/mo · ${money(
        scaleToPeriod(budget.remainingIncome, 'annual'),
      )}${periodUnitLabel('annual')}`,
    },
    emergencyRows: [
      { label: 'Target months', value: `${formatNumber(settings.targetMonths)} months` },
      { label: 'Essential expenses', value: `${money(emergency.essentialMonthlyExpenses)}/mo` },
      { label: 'Fixed emergency costs', value: money(emergency.fixedCostsTotal) },
      { label: 'Expenses-based target', value: money(emergency.expensesTarget) },
      {
        label: `Income target (${formatNumber(incomeLowPercent)}%–${formatNumber(incomeHighPercent)}%)`,
        value: `${money(emergency.incomeLowTarget)} – ${money(emergency.incomeHighTarget)}`,
      },
      { label: 'Current savings', value: money(emergency.currentSavings) },
      { label: 'Months covered', value: `${formatNumber(emergency.monthsCovered)} months` },
    ],
    goalRows,
    allocationRows,
  }
}
