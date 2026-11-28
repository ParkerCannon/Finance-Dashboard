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

export interface FinanceData {
  version: number
  income: IncomeData
  categories: Category[]
  expenses: Expense[]
  emergencyFund: EmergencyFundSettings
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
