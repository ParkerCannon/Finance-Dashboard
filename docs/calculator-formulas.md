# Calculator formulas and verification

Last verified: 2026-11-27

All calculators keep full floating-point precision internally and round only for display. Results are estimates, not financial, tax, or legal advice.

## Sources used for cross-checking

- Mortgage and loan amortization formula: [Bankrate amortization calculator](https://www.bankrate.com/mortgages/amortization-calculator) and [Bankrate loan payment guide](https://bankrate.com/loans/personal-loans/how-to-calculate-loan-payments)
- Amortization mechanics: [Investopedia amortization](https://www.investopedia.com/terms/a/amortization.asp)
- Compound interest: [Investopedia compounding](https://www.investopedia.com/terms/c/compounding.asp) and [Investopedia future value](https://www.investopedia.com/terms/f/futurevalue.asp)
- Hourly to annual income: [Indeed hourly-to-salary guide](https://indeed.com/career-advice/pay-salary/hourly-to-salary), [ADP hourly paycheck calculator](https://adp.com/resources/tools/calculators/hourly-paycheck-calculator), and [Investopedia payroll](https://www.investopedia.com/terms/p/payroll.asp)

## Mortgage and loan payments

Formula:

```txt
M = P × [r(1+r)^n / ((1+r)^n - 1)]
```

Where:

- `P` = principal
- `r` = annual rate / 12
- `n` = number of monthly payments

For a zero-interest loan, the payment is `P / n`.

Amortization rows:

```txt
interest = remaining balance × monthly rate
principal = payment - interest
new balance = remaining balance - principal
```

The final payment is adjusted so the balance never goes negative.

### Mortgage reference case

Inputs:

- Home price: `$200,000`
- Down payment: `$0`
- Rate: `6%`
- Term: `30 years`
- Taxes, insurance, HOA, PMI: `$0`

Expected:

- Principal and interest: `$1,199.10`
- Total interest: `$231,676.38`

### Loan reference case

Inputs:

- Principal: `$10,000`
- APR: `12%`
- Term: `2 years`

Expected:

- Monthly payment: `$470.73`
- Total interest: `$1,297.63`
- Total repayment: `$11,297.63`

## Compound interest

Formula for end-of-period contributions:

```txt
FV = PV(1+i)^n + PMT × [((1+i)^n - 1) / i]
```

Formula for beginning-of-period contributions multiplies the annuity portion by `(1 + i)`.

The app converts a monthly contribution into the contribution per compounding period:

```txt
contribution per period = monthly contribution × 12 / periods per year
```

Compounding periods per year:

- Annually: 1
- Semiannually: 2
- Quarterly: 4
- Monthly: 12

### Reference case

Inputs:

- Initial deposit: `$1,000`
- Monthly contribution: `$100`
- Annual return: `6%`
- Compounding: monthly
- Years: `10`
- Contributions at end of period

Expected:

- Future value: `$18,207.33`
- Contributions: `$12,000.00`
- Interest earned: `$5,207.33`

## Hourly to annual income

Formula:

```txt
regular pay = hourly rate × hours/week × weeks worked
overtime pay = overtime hours/week × weeks worked × hourly rate × overtime multiplier
gross annual = regular pay + overtime pay + bonuses
estimated taxes = gross annual × tax percentage
estimated take-home = gross annual - estimated taxes
```

The default overtime multiplier is `1.5×` and is editable. It is an assumption, not a legal determination.

### Reference case

Inputs:

- Hourly rate: `$25`
- Hours per week: `40`
- Weeks worked: `52`
- Overtime hours per week: `5`
- Overtime multiplier: `1.5`
- Bonus: `$1,000`
- Tax percentage: `20%`

Expected:

- Regular pay: `$52,000.00`
- Overtime pay: `$9,750.00`
- Gross annual: `$62,750.00`
- Estimated taxes: `$12,550.00`
- Estimated take-home: `$50,200.00`

## Emergency fund

Expenses-based target:

```txt
essential monthly expenses × target months
```

Income-based target range:

```txt
annual income × low percentage
annual income × high percentage
```

Progress:

```txt
progress = current savings / target
months covered = current savings / essential monthly expenses
```

### Reference case

Inputs:

- Essential monthly expenses: `$3,000`
- Target months: `6`
- Annual income: `$100,000`
- Income range: `10%–30%`
- Current savings: `$9,000`

Expected:

- Expenses-based target: `$18,000`
- Income-based target range: `$10,000–$30,000`
- Expenses-based progress: `50%`
- Months covered: `3`
