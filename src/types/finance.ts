export type ExpenseFrequency =
  | 'weekly'
  | 'biweekly'
  | 'semimonthly'
  | 'monthly'
  | 'quarterly'
  | 'yearly'
  | 'one-time'

export interface Category {
  id: string
  name: string
  color: string
  isEssential: boolean
  sortOrder: number
}

export interface Expense {
  id: string
  name: string
  amount: number
  frequency: ExpenseFrequency
  categoryId: string
  isEssentialOverride?: boolean
  notes?: string
}

export interface IncomeData {
  monthlyTakeHome: number
  annualIncome: number
  otherMonthlyIncome: number
}

export interface FixedEmergencyExpense {
  id: string
  name: string
  amount: number
  notes?: string
}

export interface EmergencyFundSettings {
  targetMonths: number
  incomeLowPercent: number
  incomeHighPercent: number
  currentSavings: number
  fixedExpenses: FixedEmergencyExpense[]
}

export type PayoffView = 'budget' | 'manual'

export type SurplusInputMode = 'amount' | 'percent'

export interface MonthlyBudgetSummary {
  monthlyIncome: number
  monthlyExpenses: number
  remainingIncome: number
  essentialMonthlyExpenses: number
  discretionaryIncome: number
}

export interface BudgetConstraintsSettings {
  enabled: boolean
}

export type BudgetAllocationKind = 'amount' | 'percent'

export interface BudgetAllocationRequest {
  id: string
  label: string
  kind: BudgetAllocationKind
  requested: number
  requestedPercent: number | null
  priority: number
  displayOrder: number
}

export interface BudgetAllocation extends BudgetAllocationRequest {
  effective: number
  effectivePercent: number | null
  clamped: boolean
}

export interface BudgetAllocationSummary {
  enabled: boolean
  remainingIncome: number
  totalRequested: number
  totalAllocated: number
  available: number
  overAllocated: number
  allocations: BudgetAllocation[]
  byId: Record<string, BudgetAllocation>
}

export interface AllocationRequestUpdate {
  allocationId: string
  mode: SurplusInputMode
  value: number | null
}

export interface CalculatorSettings {
  budgetConstraints: BudgetConstraintsSettings
  allocationOrder: string[]
  allocationColors: Record<string, string>
  calculatorOrder: string[]
  loan: {
    view: PayoffView
    inputs: LoanInputs
    budgetExtraPrincipal: number | null
    budgetExtraPrincipalMode: SurplusInputMode
  }
  mortgage: {
    view: PayoffView
    inputs: MortgageInputs
    budgetExtraPrincipal: number | null
    budgetExtraPrincipalMode: SurplusInputMode
  }
  compoundInterest: CompoundInterestInputs
  hourlyIncome: HourlyIncomeInputs
  savingsGoals: SavingsGoal[]
}

export interface FinanceData {
  version: number
  primaryCurrency: string
  income: IncomeData
  categories: Category[]
  expenses: Expense[]
  emergencyFund: EmergencyFundSettings
  dashboardGoalOrder: string[]
  calculators: CalculatorSettings
}

export interface CategoryBreakdown {
  categoryId: string
  name: string
  color: string
  monthlyTotal: number
}

export interface EmergencyFundSummary {
  monthlyIncome: number
  annualIncomeMonthlyEquivalent: number
  monthlyExpenses: number
  essentialMonthlyExpenses: number
  netCashFlow: number
  essentialExpensesSubtotal: number
  fixedCostsTotal: number
  expensesTarget: number
  incomeLowTarget: number
  incomeHighTarget: number
  currentSavings: number
  expensesProgress: number
  incomeLowProgress: number
  incomeHighProgress: number
  monthsCovered: number
  categoryBreakdown: CategoryBreakdown[]
}

export interface AmortizationRow {
  period: number
  payment: number
  interest: number
  principal: number
  extraPrincipal: number
  balance: number
}

export interface MortgageInputs {
  homePrice: number
  downPayment: number
  annualRate: number
  years: number
  extraPrincipal: number
  propertyTax: number
  homeInsurance: number
  hoa: number
  pmi: number
}

export interface MortgageResult {
  loanAmount: number
  principalAndInterest: number
  principalAndInterestWithExtra: number
  totalMonthlyPayment: number
  totalInterest: number
  totalExtraPrincipal: number
  interestSaved: number
  payoffDate: string
  schedule: AmortizationRow[]
}

export interface LoanInputs {
  principal: number
  annualRate: number
  years: number
  extraPrincipal: number
  startDate: string
}

export interface LoanResult {
  monthlyPayment: number
  monthlyPaymentWithExtra: number
  totalInterest: number
  totalRepayment: number
  totalExtraPrincipal: number
  interestSaved: number
  payoffDate: string
  schedule: AmortizationRow[]
}

export interface SavingsGoalInputs {
  goalName: string
  targetAmount: number
  currentSavings: number
  monthlyContribution: number
  monthlyContributionPercent: number
  contributionMode: SurplusInputMode
  useRemainingIncome: boolean
  annualReturn: number
  targetDate: string
}

export interface SavingsGoal extends SavingsGoalInputs {
  id: string
  sortOrder: number
}

export interface SavingsMonthRow {
  month: number
  balance: number
  contributions: number
  interest: number
  date: string
}

export interface SavingsMilestone {
  id: string
  label: string
  percent: number
  balance: number
  date: string
  month: number
}

export interface SavingsGoalResult {
  monthsToGoal: number | null
  payoffDate: string | null
  projectedBalance: number
  totalContributions: number
  totalInterest: number
  requiredMonthlyContribution: number | null
  schedule: SavingsMonthRow[]
  yearly: CompoundYearRow[]
  milestones: SavingsMilestone[]
}

export type CompoundingFrequency = 'annually' | 'semiannually' | 'quarterly' | 'monthly'

export interface CompoundInterestInputs {
  initialDeposit: number
  periodicContribution: number
  annualRate: number
  compounding: CompoundingFrequency
  years: number
  contributionAtBeginning: boolean
}

export interface CompoundYearRow {
  year: number
  contributions: number
  interest: number
  balance: number
}

export interface CompoundInterestResult {
  futureValue: number
  totalContributions: number
  totalInterest: number
  yearly: CompoundYearRow[]
}

export type EmploymentType = 'full-time' | 'part-time'

export interface HourlyIncomeInputs {
  hourlyRate: number
  employmentType: EmploymentType
  hoursPerWeek: number
  weeksWorked: number
  overtimeHoursPerWeek: number
  overtimeMultiplier: number
  bonus: number
  taxPercent: number
}

export interface HourlyIncomeResult {
  regularPay: number
  overtimePay: number
  bonusPay: number
  grossAnnual: number
  estimatedTaxes: number
  netAnnual: number
  grossMonthly: number
  netMonthly: number
  grossWeekly: number
  grossBiweekly: number
  effectiveHourlyRate: number
  totalHoursWorked: number
}
