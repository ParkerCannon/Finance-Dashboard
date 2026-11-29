import type {
  AmortizationRow,
  BudgetAllocation,
  BudgetAllocationRequest,
  BudgetAllocationSummary,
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
  MonthlyBudgetSummary,
  MortgageInputs,
  MortgageResult,
  SavingsGoalInputs,
  SavingsGoalResult,
  SavingsMilestone,
  SurplusInputMode,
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

export function resolveBudgetExtraPrincipal(
  suggested: number,
  percentBase: number,
  override: number | null,
  mode: SurplusInputMode,
): number {
  if (override === null) return clampNonNegative(suggested)
  if (mode === 'percent') {
    return clampNonNegative(percentBase) * (clampNonNegative(override) / 100)
  }
  return clampNonNegative(override)
}

export function roundCurrency(value: number): number {
  return Math.round((asNumber(value) + Number.EPSILON) * 100) / 100
}

export function percentOfBase(amount: number, base: number): number {
  if (clampNonNegative(base) === 0) return 0
  return (clampNonNegative(amount) / base) * 100
}

export function resolveMonthlyContribution(
  inputs: SavingsGoalInputs,
  remainingIncome: number,
): number {
  if (inputs.contributionMode === 'percent') {
    return clampNonNegative(remainingIncome) * (clampNonNegative(inputs.monthlyContributionPercent) / 100)
  }
  return inputs.useRemainingIncome
    ? clampNonNegative(remainingIncome)
    : clampNonNegative(inputs.monthlyContribution)
}

export const SAVINGS_ALLOCATION_PREFIX = 'savings:'
export const EMERGENCY_FUND_GOAL_ID = 'emergency-fund'

export function savingsAllocationId(goalId: string): string {
  return `${SAVINGS_ALLOCATION_PREFIX}${goalId}`
}

export function resolveBudgetAllocations(
  requests: BudgetAllocationRequest[],
  remainingIncome: number,
  enabled: boolean,
): BudgetAllocationSummary {
  const pool = clampNonNegative(remainingIncome)
  const cleanRequests = requests.map((request) => ({
    ...request,
    requested: clampNonNegative(request.requested),
    requestedPercent:
      request.kind === 'percent' ? clampNonNegative(request.requestedPercent ?? 0) : null,
  }))
  const totalRequested = cleanRequests.reduce((total, request) => total + request.requested, 0)

  const ordered = [...cleanRequests].sort(
    (a, b) => b.priority - a.priority || a.displayOrder - b.displayOrder,
  )
  const effectiveById = new Map<string, number>()

  if (!enabled) {
    for (const request of cleanRequests) effectiveById.set(request.id, request.requested)
  } else {
    let available = pool
    for (const request of ordered) {
      const effective = Math.min(request.requested, available)
      effectiveById.set(request.id, effective)
      available -= effective
    }
  }

  const allocations = ordered.map((request) => {
    const effective = effectiveById.get(request.id) ?? 0
    return {
      ...request,
      effective,
      effectivePercent:
        request.kind === 'percent' ? roundCurrency(percentOfBase(effective, pool)) : null,
      clamped: enabled && effective < request.requested - 0.005,
    }
  })

  const totalAllocated = allocations.reduce((total, allocation) => total + allocation.effective, 0)
  const byId = allocations.reduce<Record<string, BudgetAllocation>>((result, allocation) => {
    result[allocation.id] = allocation
    return result
  }, {})

  return {
    enabled,
    remainingIncome: pool,
    totalRequested,
    totalAllocated,
    available: Math.max(0, pool - totalAllocated),
    overAllocated: enabled ? Math.max(0, totalRequested - pool) : 0,
    allocations,
    byId,
  }
}

export function buildBudgetAllocationRequests(
  data: FinanceData,
  budget: MonthlyBudgetSummary,
): BudgetAllocationRequest[] {
  const requests: BudgetAllocationRequest[] = []
  const remainingIncome = clampNonNegative(budget.remainingIncome)
  const priorityById = new Map(
    data.calculators.allocationOrder.map((allocationId, index) => [
      allocationId,
      data.calculators.allocationOrder.length - index,
    ]),
  )
  const priorityFor = (allocationId: string): number => priorityById.get(allocationId) ?? 0

  if (data.calculators.loan.view === 'budget') {
    const loan = data.calculators.loan
    const baseline = calculateLoan({ ...loan.inputs, extraPrincipal: 0 })
    const suggested = Math.max(0, remainingIncome - baseline.monthlyPayment)
    const isPercent = loan.budgetExtraPrincipalMode === 'percent'
    const requestedPercent = isPercent
      ? loan.budgetExtraPrincipal === null
        ? roundCurrency(percentOfBase(suggested, remainingIncome))
        : clampNonNegative(loan.budgetExtraPrincipal)
      : null
    requests.push({
      id: 'loan',
      label: 'Loan remaining surplus applied',
      kind: isPercent ? 'percent' : 'amount',
      requested: resolveBudgetExtraPrincipal(
        suggested,
        remainingIncome,
        loan.budgetExtraPrincipal,
        loan.budgetExtraPrincipalMode,
      ),
      requestedPercent,
      priority: priorityFor('loan'),
      displayOrder: 0,
    })
  }

  if (data.calculators.mortgage.view === 'budget') {
    const mortgage = data.calculators.mortgage
    const baseline = calculateMortgage({ ...mortgage.inputs, extraPrincipal: 0 })
    const suggested = Math.max(0, remainingIncome - baseline.totalMonthlyPayment)
    const isPercent = mortgage.budgetExtraPrincipalMode === 'percent'
    const requestedPercent = isPercent
      ? mortgage.budgetExtraPrincipal === null
        ? roundCurrency(percentOfBase(suggested, remainingIncome))
        : clampNonNegative(mortgage.budgetExtraPrincipal)
      : null
    requests.push({
      id: 'mortgage',
      label: 'Mortgage remaining surplus applied',
      kind: isPercent ? 'percent' : 'amount',
      requested: resolveBudgetExtraPrincipal(
        suggested,
        remainingIncome,
        mortgage.budgetExtraPrincipal,
        mortgage.budgetExtraPrincipalMode,
      ),
      requestedPercent,
      priority: priorityFor('mortgage'),
      displayOrder: 1,
    })
  }

  const goals = [...data.calculators.savingsGoals].sort((a, b) => a.sortOrder - b.sortOrder)
  for (const goal of goals) {
    const isPercent = goal.contributionMode === 'percent' || goal.useRemainingIncome
    const requestedPercent = isPercent
      ? goal.contributionMode === 'percent'
        ? clampNonNegative(goal.monthlyContributionPercent)
        : 100
      : null
    requests.push({
      id: savingsAllocationId(goal.id),
      label: `${goal.goalName || 'Savings goal'} remaining surplus allocated`,
      kind: isPercent ? 'percent' : 'amount',
      requested: resolveMonthlyContribution(goal, remainingIncome),
      requestedPercent,
      priority: priorityFor(savingsAllocationId(goal.id)),
      displayOrder: 2 + goal.sortOrder,
    })
  }

  return requests
}

export function surplusPercentFromAmount(suggested: number, amount: number): number {
  const base = clampNonNegative(suggested)
  if (base === 0) return 100
  return Math.max(0, roundCurrency((clampNonNegative(amount) / base) * 100))
}

export function normalizeToMonthly(amount: number, frequency: ExpenseFrequency): number {
  if (frequency === 'one-time') return clampNonNegative(amount) / 12
  return clampNonNegative(amount) * MONTHLY_MULTIPLIERS[frequency]
}

export function isExpenseEssential(expense: Expense, essentialCategoryIds: Set<string>): boolean {
  if (expense.isEssentialOverride !== undefined) return expense.isEssentialOverride
  return essentialCategoryIds.has(expense.categoryId)
}

export function calculateMonthlyBudget(data: FinanceData): MonthlyBudgetSummary {
  const monthlyIncome =
    clampNonNegative(data.income.monthlyTakeHome) +
    clampNonNegative(data.income.otherMonthlyIncome)
  const essentialCategoryIds = new Set(
    data.categories.filter((category) => category.isEssential).map((category) => category.id),
  )
  let monthlyExpenses = 0
  let essentialMonthlyExpenses = 0

  for (const expense of data.expenses) {
    const amount = normalizeToMonthly(expense.amount, expense.frequency)
    monthlyExpenses += amount
    if (isExpenseEssential(expense, essentialCategoryIds)) essentialMonthlyExpenses += amount
  }

  return {
    monthlyIncome,
    monthlyExpenses,
    remainingIncome: Math.max(0, monthlyIncome - monthlyExpenses),
    essentialMonthlyExpenses,
    discretionaryIncome: Math.max(0, monthlyIncome - essentialMonthlyExpenses),
  }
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
  extraPrincipal = 0,
): {
  payment: number
  schedule: AmortizationRow[]
  totalInterest: number
  totalExtraPrincipal: number
} {
  const periods = Math.max(0, Math.round(years * 12))
  const monthlyRate = annualRate / 100 / 12
  const payment = standardPayment(principal, monthlyRate, periods)
  const extraPayment = clampNonNegative(extraPrincipal)
  const schedule: AmortizationRow[] = []
  let balance = principal
  let totalInterest = 0
  let totalExtraPrincipal = 0

  for (let period = 1; period <= periods && balance > 0.000001; period += 1) {
    const interest = balance * monthlyRate
    const requestedPrincipal = payment - interest
    const scheduledPrincipalPaid = Math.min(Math.max(requestedPrincipal, 0), balance)
    const extraPaid = Math.min(extraPayment, Math.max(0, balance - scheduledPrincipalPaid))
    const principalPaid = scheduledPrincipalPaid + extraPaid
    const actualPayment = principalPaid + interest
    balance = Math.max(0, balance - principalPaid)
    totalInterest += interest
    totalExtraPrincipal += extraPaid

    schedule.push({
      period,
      payment: roundCurrency(actualPayment),
      interest: roundCurrency(interest),
      principal: roundCurrency(principalPaid),
      extraPrincipal: roundCurrency(extraPaid),
      balance: roundCurrency(balance),
    })
  }

  return { payment, schedule, totalInterest, totalExtraPrincipal }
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
  const annualRate = asNumber(inputs.annualRate)
  const years = clampNonNegative(inputs.years)
  const extraPrincipal = clampNonNegative(inputs.extraPrincipal)
  const { payment, schedule, totalInterest, totalExtraPrincipal } = buildAmortizationSchedule(
    loanAmount,
    annualRate,
    years,
    extraPrincipal,
  )
  const baselineInterest = extraPrincipal
    ? buildAmortizationSchedule(loanAmount, annualRate, years).totalInterest
    : totalInterest
  const extras =
    clampNonNegative(inputs.propertyTax) +
    clampNonNegative(inputs.homeInsurance) +
    clampNonNegative(inputs.hoa) +
    clampNonNegative(inputs.pmi)

  return {
    loanAmount,
    principalAndInterest: payment,
    principalAndInterestWithExtra: payment + extraPrincipal,
    totalMonthlyPayment: payment + extraPrincipal + extras,
    totalInterest,
    totalExtraPrincipal,
    interestSaved: Math.max(0, baselineInterest - totalInterest),
    payoffDate: addMonths(new Date(), schedule.length),
    schedule,
  }
}

export function calculateLoan(inputs: LoanInputs): LoanResult {
  const principal = clampNonNegative(inputs.principal)
  const annualRate = asNumber(inputs.annualRate)
  const years = clampNonNegative(inputs.years)
  const extraPrincipal = clampNonNegative(inputs.extraPrincipal)
  const startDate = parseStartDate(inputs.startDate)
  const { payment, schedule, totalInterest, totalExtraPrincipal } = buildAmortizationSchedule(
    principal,
    annualRate,
    years,
    extraPrincipal,
  )
  const baselineInterest = extraPrincipal
    ? buildAmortizationSchedule(principal, annualRate, years).totalInterest
    : totalInterest

  return {
    monthlyPayment: payment,
    monthlyPaymentWithExtra: payment + extraPrincipal,
    totalInterest,
    totalRepayment: principal + totalInterest,
    totalExtraPrincipal,
    interestSaved: Math.max(0, baselineInterest - totalInterest),
    payoffDate: addMonths(startDate, schedule.length),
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

function monthsUntilDate(value: string): number | null {
  if (!value || value.trim().length === 0) return null
  const target = new Date(`${value}T00:00:00`)
  if (Number.isNaN(target.getTime())) return null
  const now = new Date()
  const months =
    (target.getFullYear() - now.getFullYear()) * 12 + (target.getMonth() - now.getMonth())
  return Math.max(0, months)
}

function requiredSavingsContribution(target: number, current: number, months: number, rate: number): number {
  const remaining = Math.max(0, target - current)
  if (remaining === 0 || months <= 0) return remaining
  if (rate === 0) return remaining / months
  const growth = Math.pow(1 + rate, months)
  return Math.max(0, (remaining * rate) / (growth - 1))
}

export function calculateSavingsGoal(inputs: SavingsGoalInputs): SavingsGoalResult {
  const target = clampNonNegative(inputs.targetAmount)
  const starting = clampNonNegative(inputs.currentSavings)
  const contribution = clampNonNegative(inputs.monthlyContribution)
  const monthlyRate = asNumber(inputs.annualReturn) / 100 / 12
  const startDate = new Date()
  const schedule: SavingsGoalResult['schedule'] = []
  let balance = starting
  let totalContributions = 0
  let totalInterest = 0

  for (let month = 1; month <= 1200 && balance < target; month += 1) {
    const interest = balance * monthlyRate
    balance += interest + contribution
    totalContributions += contribution
    totalInterest += interest
    schedule.push({
      month,
      balance: roundCurrency(balance),
      contributions: roundCurrency(totalContributions),
      interest: roundCurrency(totalInterest),
      date: addMonths(startDate, month),
    })
    if (balance >= target) break
  }

  const reachedRow = target <= starting ? null : schedule.find((row) => row.balance >= target)
  const monthsToGoal = target <= starting ? 0 : reachedRow?.month ?? null
  const payoffDate =
    target <= starting ? dateToInputString(startDate) : reachedRow?.date ?? null

  const yearly: CompoundYearRow[] = []
  for (const row of schedule) {
    if (row.month % 12 === 0) {
      yearly.push({
        year: row.month / 12,
        contributions: row.contributions,
        interest: row.interest,
        balance: row.balance,
      })
    }
  }
  const lastRow = schedule[schedule.length - 1]
  if (lastRow && lastRow.month % 12 !== 0) {
    yearly.push({
      year: lastRow.month / 12,
      contributions: lastRow.contributions,
      interest: lastRow.interest,
      balance: lastRow.balance,
    })
  }

  const milestones: SavingsMilestone[] = [25, 50, 75, 100]
    .map((percent) => {
      const threshold = (target * percent) / 100
      if (threshold <= starting) {
        return {
          id: `milestone-${percent}`,
          label: `${percent}%`,
          percent,
          balance: roundCurrency(starting),
          date: dateToInputString(startDate),
          month: 0,
        }
      }
      const row = schedule.find((item) => item.balance >= threshold)
      if (!row) return null
      return {
        id: `milestone-${percent}`,
        label: `${percent}%`,
        percent,
        balance: row.balance,
        date: row.date,
        month: row.month,
      }
    })
    .filter((milestone): milestone is SavingsMilestone => milestone !== null)

  const deadlineMonths = monthsUntilDate(inputs.targetDate)
  const requiredMonthlyContribution =
    deadlineMonths === null
      ? null
      : requiredSavingsContribution(target, starting, deadlineMonths + 1, monthlyRate)

  return {
    monthsToGoal,
    payoffDate,
    projectedBalance: roundCurrency(lastRow?.balance ?? starting),
    totalContributions: roundCurrency(totalContributions),
    totalInterest: roundCurrency(Math.max(0, totalInterest)),
    requiredMonthlyContribution,
    schedule,
    yearly,
    milestones,
  }
}

export function calculateHourlyIncome(inputs: HourlyIncomeInputs): HourlyIncomeResult {
  const rate = clampNonNegative(inputs.hourlyRate)
  const hours = clampNonNegative(inputs.hoursPerWeek)
  const weeks = Math.min(52, clampNonNegative(inputs.weeksWorked))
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
