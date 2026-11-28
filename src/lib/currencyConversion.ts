import type { FinanceData } from '../types/finance'
import { normalizeCurrencyCode } from './formatters'

function scale(value: number, rate: number): number {
  return Number.isFinite(value) ? value * rate : 0
}

function scaleNullable(value: number | null, rate: number): number | null {
  return value === null ? null : scale(value, rate)
}

export function convertFinanceData(
  data: FinanceData,
  rate: number,
  nextCurrency: string,
): FinanceData {
  const multiplier = Number.isFinite(rate) && rate > 0 ? rate : 1

  return {
    ...data,
    primaryCurrency: normalizeCurrencyCode(nextCurrency),
    income: {
      monthlyTakeHome: scale(data.income.monthlyTakeHome, multiplier),
      annualIncome: scale(data.income.annualIncome, multiplier),
      otherMonthlyIncome: scale(data.income.otherMonthlyIncome, multiplier),
    },
    expenses: data.expenses.map((expense) => ({
      ...expense,
      amount: scale(expense.amount, multiplier),
    })),
    emergencyFund: {
      ...data.emergencyFund,
      currentSavings: scale(data.emergencyFund.currentSavings, multiplier),
      fixedExpenses: data.emergencyFund.fixedExpenses.map((expense) => ({
        ...expense,
        amount: scale(expense.amount, multiplier),
      })),
    },
    calculators: {
      ...data.calculators,
      loan: {
        ...data.calculators.loan,
        inputs: {
          ...data.calculators.loan.inputs,
          principal: scale(data.calculators.loan.inputs.principal, multiplier),
          extraPrincipal: scale(data.calculators.loan.inputs.extraPrincipal, multiplier),
        },
        budgetExtraPrincipal: scaleNullable(
          data.calculators.loan.budgetExtraPrincipal,
          multiplier,
        ),
      },
      mortgage: {
        ...data.calculators.mortgage,
        inputs: {
          ...data.calculators.mortgage.inputs,
          homePrice: scale(data.calculators.mortgage.inputs.homePrice, multiplier),
          downPayment: scale(data.calculators.mortgage.inputs.downPayment, multiplier),
          extraPrincipal: scale(data.calculators.mortgage.inputs.extraPrincipal, multiplier),
          propertyTax: scale(data.calculators.mortgage.inputs.propertyTax, multiplier),
          homeInsurance: scale(data.calculators.mortgage.inputs.homeInsurance, multiplier),
          hoa: scale(data.calculators.mortgage.inputs.hoa, multiplier),
          pmi: scale(data.calculators.mortgage.inputs.pmi, multiplier),
        },
        budgetExtraPrincipal: scaleNullable(
          data.calculators.mortgage.budgetExtraPrincipal,
          multiplier,
        ),
      },
      compoundInterest: {
        ...data.calculators.compoundInterest,
        initialDeposit: scale(data.calculators.compoundInterest.initialDeposit, multiplier),
        periodicContribution: scale(
          data.calculators.compoundInterest.periodicContribution,
          multiplier,
        ),
      },
      hourlyIncome: {
        ...data.calculators.hourlyIncome,
        hourlyRate: scale(data.calculators.hourlyIncome.hourlyRate, multiplier),
        bonus: scale(data.calculators.hourlyIncome.bonus, multiplier),
      },
      savingsGoals: data.calculators.savingsGoals.map((goal) => ({
        ...goal,
        targetAmount: scale(goal.targetAmount, multiplier),
        currentSavings: scale(goal.currentSavings, multiplier),
        monthlyContribution: scale(goal.monthlyContribution, multiplier),
      })),
    },
  }
}
