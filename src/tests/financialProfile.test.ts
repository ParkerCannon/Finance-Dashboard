import { describe, expect, it } from 'vitest'
import { buildFinancialProfile, profilePdfFileName } from '../lib/financialProfile'
import { createDefaultData } from '../lib/storage'

describe('financial profile report', () => {
  it('builds monthly and annual spending rows from saved data', () => {
    const data = createDefaultData()
    const category = data.categories[0]
    category.isEssential = true
    data.income.monthlyTakeHome = 4000
    data.income.annualIncome = 48000
    data.expenses = [
      {
        id: 'rent',
        name: 'Rent',
        amount: 1200,
        frequency: 'monthly',
        categoryId: category.id,
      },
    ]

    const report = buildFinancialProfile(data, {
      generatedAt: new Date(2026, 10, 29, 12, 0),
      versionLabel: '1.0.0 (abc1234)',
    })
    const rent = report.spendingRows.find((row) => row.name === category.name)

    expect(report.versionLabel).toBe('1.0.0 (abc1234)')
    expect(report.currency).toBe('USD')
    expect(rent).toMatchObject({
      monthly: '$1,200.00',
      annual: '$14,400.00',
    })
    expect(report.annualIncomeSpent).toMatchObject({
      amount: '$14,400.00',
      annualIncome: '$48,000.00',
      percent: '30%',
    })
    expect(report.annualIncomeSpent.summary).toContain('spent of')
    expect(report.incomeSnapshotMetrics).toHaveLength(5)
    expect(report.incomeSnapshotMetrics.map((metric) => metric.label)).toEqual([
      'Estimated take-home pay for the year',
      'Tax withholding',
      'Estimated taxes',
      'Overtime pay',
      'Current savings',
    ])
    expect(report.emergencyRows.find((row) => row.label === 'Target months')?.value).toBe(
      '12 months',
    )
  })

  it('creates a dated PDF filename', () => {
    expect(profilePdfFileName(new Date(2026, 10, 29))).toBe('finance-thinkdash-profile-2026-11-29.pdf')
  })
})
