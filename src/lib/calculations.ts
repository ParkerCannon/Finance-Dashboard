import type {
  AmortizationRow,
  CategoryBreakdown,
  CompoundingFrequency,
  CompoundInterestInputs,
  CompoundInterestResult,
  CompoundYearRow,
  EmergencyFundSummary,
  Expense,
  ExpenseFrequency,
  FinanceData,
  HourlyIncomeInputs,
  HourlyIncomeResult,
  LoanInputs,
  LoanResult,
  MortgageInputs,
  MortgageResult,
} from '../types/finance'

export const FREQUENCY_LABELS: Record<ExpenseFrequency, string> = {
  weekly: 'Weekly',
  biweekly: 'Every 2 weeks',
  semimonthly: 'Twice per month',
  monthly: 'Monthly',
  quarterly: 'Quarterly',
  yearly: 'Yearly',
  'one-time': 'One-time',
}

const MONTHLY_MULTIPLIERS: Record<Exclude<ExpenseFrequency, 'one-time'>, number> = {
  weekly: 52 / 12,
  biweekly: 26 / 12,
  semimonthly: 2,
  monthly: 1,
  quarterly: 1 / 3,
  yearly: 1 / 12,
}

const COMPOUNDING_PERIODS: Record<CompoundingFrequency, number> = {
  annually: 1,
  semiannually: 2,
  quarterly: 4,
  monthly: 12,
}

export function asNumber(value: number): number {
  return Number.isFinite(value) ? value : 0
}

export function clampNonNegative(value: number): number {
  return Math.max(0, asNumber(value))
}

export function roundCurrency(value: number): number {
  return Math.round((asNumber(value) + Number.EPSILON) * 100) / 100
}

export function normalizeToMonthly(amount: number, frequency: ExpenseFrequency): number {
  if (frequency === 'one-time') return 0
  return clampNonNegative(amount) * MONTHLY_MULTIPLIERS[frequency]
}

export function isExpenseEssential(expense: Expense, essentialCategoryIds: Set<string>): boolean {
  if (expense.isEssentialOverride !== undefined) return expense.isEssentialOverride
  return essentialCategoryIds.has(expense.categoryId)
}

function dateToInputString(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function addMonths(startDate: Date, months: number): string {
  const date = new Date(startDate)
  const day = date.getDate()
  date.setDate(1)
  date.setMonth(date.getMonth() + months)
  const lastDayOfTargetMonth = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate()
  date.setDate(Math.min(day, lastDayOfTargetMonth))
  return dateToInputString(date)
}

function parseStartDate(value: string): Date {
  const parsed = new Date(`${value}T00:00:00`)
  return Number.isNaN(parsed.getTime()) ? new Date() : parsed
}

function standardPayment(principal: number, monthlyRate: number, periods: number): number {
  if (principal <= 0 || periods <= 0) return 0
  if (monthlyRate === 0) return principal / periods
  const growth = Math.pow(1 + monthlyRate, periods)
  return (principal * monthlyRate * growth) / (growth - 1)
}

function buildAmortizationSchedule(
  principal: number,
  annualRate: number,
  years: number,
): { payment: number; schedule: AmortizationRow[]; totalInterest: number } {
  const periods = Math.max(0, Math.round(years * 12))
  const monthlyRate = annualRate / 100 / 12
  const payment = standardPayment(principal, monthlyRate, periods)
  const schedule: AmortizationRow[] = []
  let balance = principal
  let totalInterest = 0

  for (let period = 1; period <= periods && balance > 0.000001; period += 1) {
    const interest = balance * monthlyRate
    const requestedPrincipal = payment - interest
    const principalPaid = Math.min(Math.max(requestedPrincipal, 0), balance)
    const actualPayment = principalPaid + interest
    balance = Math.max(0, balance - principalPaid)
    totalInterest += interest

    schedule.push({
      period,
      payment: roundCurrency(actualPayment),
      interest: roundCurrency(interest),
      principal: roundCurrency(principalPaid),
      balance: roundCurrency(balance),
    })
  }

  return { payment, schedule, totalInterest }
}

export function calculateEmergencyFund(data: FinanceData): EmergencyFundSummary {
  const essentialCategoryIds = new Set(
    data.categories.filter((category) => category.isEssential).map((category) => category.id),
  )
  const breakdownMap = new Map<string, CategoryBreakdown>()

  for (const category of data.categories) {
    breakdownMap.set(category.id, {
      categoryId: category.id,
      name: category.name,
      color: category.color,
      monthlyTotal: 0,
    })
  }

  let monthlyExpenses = 0
  let essentialMonthlyExpenses = 0

  for (const expense of data.expenses) {
    const monthlyAmount = normalizeToMonthly(expense.amount, expense.frequency)
    monthlyExpenses += monthlyAmount

    const breakdown = breakdownMap.get(expense.categoryId)
    if (breakdown) breakdown.monthlyTotal += monthlyAmount

    if (isExpenseEssential(expense, essentialCategoryIds)) {
      essentialMonthlyExpenses += monthlyAmount
    }
  }

  const categoryBreakdown = Array.from(breakdownMap.values())
    .filter((item) => item.monthlyTotal > 0)
    .sort((a, b) => b.monthlyTotal - a.monthlyTotal)

  const settings = data.emergencyFund
  const fixedCostsTotal = (settings.fixedExpenses ?? []).reduce(
    (sum, expense) => sum + clampNonNegative(expense.amount),
    0,
  )
  const essentialExpensesSubtotal =
    essentialMonthlyExpenses * clampNonNegative(settings.targetMonths)
  const expensesTarget = essentialExpensesSubtotal + fixedCostsTotal
  const incomeLowTarget =
    clampNonNegative(data.income.annualIncome) * clampNonNegative(settings.incomeLowPercent) / 100
  const incomeHighTarget =
    clampNonNegative(data.income.annualIncome) * clampNonNegative(settings.incomeHighPercent) / 100
  const currentSavings = clampNonNegative(settings.currentSavings)
  const monthlyIncome =
    clampNonNegative(data.income.monthlyTakeHome) + clampNonNegative(data.income.otherMonthlyIncome)

  return {
    monthlyIncome,
    annualIncomeMonthlyEquivalent: clampNonNegative(data.income.annualIncome) / 12,
    monthlyExpenses,
    essentialMonthlyExpenses,
    netCashFlow: monthlyIncome - monthlyExpenses,
    essentialExpensesSubtotal,
    fixedCostsTotal,
    expensesTarget,
    incomeLowTarget,
    incomeHighTarget,
    currentSavings,
    expensesProgress: expensesTarget > 0 ? currentSavings / expensesTarget : 0,
    incomeLowProgress: incomeLowTarget > 0 ? currentSavings / incomeLowTarget : 0,
    incomeHighProgress: incomeHighTarget > 0 ? currentSavings / incomeHighTarget : 0,
    monthsCovered: essentialMonthlyExpenses > 0 ? currentSavings / essentialMonthlyExpenses : 0,
    categoryBreakdown,
  }
}

export function calculateMortgage(inputs: MortgageInputs): MortgageResult {
  const loanAmount = clampNonNegative(inputs.homePrice - inputs.downPayment)
  const years = clampNonNegative(inputs.years)
  const { payment, schedule, totalInterest } = buildAmortizationSchedule(
    loanAmount,
    asNumber(inputs.annualRate),
    years,
  )
  const extras =
    clampNonNegative(inputs.propertyTax) +
    clampNonNegative(inputs.homeInsurance) +
    clampNonNegative(inputs.hoa) +
    clampNonNegative(inputs.pmi)

  return {
    loanAmount,
    principalAndInterest: payment,
    totalMonthlyPayment: payment + extras,
    totalInterest,
    payoffDate: addMonths(new Date(), Math.round(years * 12)),
    schedule,
  }
}

export function calculateLoan(inputs: LoanInputs): LoanResult {
  const principal = clampNonNegative(inputs.principal)
  const years = clampNonNegative(inputs.years)
  const startDate = parseStartDate(inputs.startDate)
  const { payment, schedule, totalInterest } = buildAmortizationSchedule(
    principal,
    asNumber(inputs.annualRate),
    years,
  )

  return {
    monthlyPayment: payment,
    totalInterest,
    totalRepayment: principal + totalInterest,
    payoffDate: addMonths(startDate, Math.round(years * 12)),
    schedule,
  }
}

export function calculateCompoundInterest(inputs: CompoundInterestInputs): CompoundInterestResult {
  const periodsPerYear = COMPOUNDING_PERIODS[inputs.compounding]
  const periods = Math.max(0, Math.round(clampNonNegative(inputs.years) * periodsPerYear))
  const ratePerPeriod = asNumber(inputs.annualRate) / 100 / periodsPerYear
  const contributionPerPeriod = (clampNonNegative(inputs.periodicContribution) * 12) / periodsPerYear
  const initial = clampNonNegative(inputs.initialDeposit)

  let balance = initial
  let contributions = 0
  const yearly: CompoundYearRow[] = []

  for (let period = 1; period <= periods; period += 1) {
    let interestEarned = 0

    if (inputs.contributionAtBeginning) {
      balance += contributionPerPeriod
      contributions += contributionPerPeriod
      interestEarned = balance * ratePerPeriod
      balance += interestEarned
    } else {
      interestEarned = balance * ratePerPeriod
      balance += interestEarned
      balance += contributionPerPeriod
      contributions += contributionPerPeriod
    }

    if (period % periodsPerYear === 0) {
      yearly.push({
        year: period / periodsPerYear,
        contributions: roundCurrency(contributions),
        interest: roundCurrency(Math.max(0, balance - initial - contributions)),
        balance: roundCurrency(balance),
      })
    }
  }

  const futureValue = balance
  const totalInterest = Math.max(0, futureValue - initial - contributions)

  return {
    futureValue,
    totalContributions: contributions,
    totalInterest,
    yearly,
  }
}

export function calculateHourlyIncome(inputs: HourlyIncomeInputs): HourlyIncomeResult {
  const rate = clampNonNegative(inputs.hourlyRate)
  const hours = clampNonNegative(inputs.hoursPerWeek)
  const weeks = clampNonNegative(inputs.weeksWorked)
  const overtimeHours = clampNonNegative(inputs.overtimeHoursPerWeek)
  const overtimeMultiplier =
    inputs.overtimeMultiplier > 0 ? asNumber(inputs.overtimeMultiplier) : 1.5
  const bonus = clampNonNegative(inputs.bonus)

  const regularPay = rate * hours * weeks
  const overtimePay = rate * overtimeMultiplier * overtimeHours * weeks
  const bonusPay = bonus
  const grossAnnual = regularPay + overtimePay + bonusPay
  const estimatedTaxes = grossAnnual * clampNonNegative(inputs.taxPercent) / 100
  const netAnnual = grossAnnual - estimatedTaxes
  const totalHoursWorked = (hours + overtimeHours) * weeks

  return {
    regularPay,
    overtimePay,
    bonusPay,
    grossAnnual,
    estimatedTaxes,
    netAnnual,
    grossMonthly: grossAnnual / 12,
    netMonthly: netAnnual / 12,
    grossWeekly: grossAnnual / 52,
    grossBiweekly: grossAnnual / 26,
    effectiveHourlyRate: totalHoursWorked > 0 ? grossAnnual / totalHoursWorked : 0,
    totalHoursWorked,
  }
}
