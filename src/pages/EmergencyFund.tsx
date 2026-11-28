import { Link } from 'react-router-dom'
import { useState, type FormEvent } from 'react'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { MathTextArea } from '../components/MathTextArea'
import { MathTextInput } from '../components/MathTextInput'
import { Modal } from '../components/Modal'
import { NumericTextField } from '../components/NumericTextField'
import { ProgressBar } from '../components/ProgressBar'
import { useFinance } from '../hooks/useFinance'
import { calculateEmergencyFund, clampNonNegative } from '../lib/calculations'
import { formatCurrency, formatNumber } from '../lib/formatters'
import type { FixedEmergencyExpense } from '../types/finance'

interface FixedExpenseFormState {
  name: string
  amount: number
  notes: string
}

export function EmergencyFund() {
  const {
    data,
    setEmergencyFund,
    addFixedEmergencyExpense,
    updateFixedEmergencyExpense,
    deleteFixedEmergencyExpense,
  } = useFinance()
  const summary = calculateEmergencyFund(data)
  const settings = data.emergencyFund
  const fixedExpenses = settings.fixedExpenses ?? []

  const [fixedExpenseForm, setFixedExpenseForm] = useState<FixedExpenseFormState | null>(null)
  const [editingFixedExpenseId, setEditingFixedExpenseId] = useState<string | null>(null)
  const [pendingFixedExpenseDelete, setPendingFixedExpenseDelete] =
    useState<FixedEmergencyExpense | null>(null)

  const incomeRangeLow = Math.min(settings.incomeLowPercent, settings.incomeHighPercent)
  const incomeRangeHigh = Math.max(settings.incomeLowPercent, settings.incomeHighPercent)

  const openFixedExpenseForm = (expense?: FixedEmergencyExpense) => {
    setEditingFixedExpenseId(expense?.id ?? null)
    setFixedExpenseForm({
      name: expense?.name ?? '',
      amount: expense?.amount ?? 0,
      notes: expense?.notes ?? '',
    })
  }

  const saveFixedExpense = (event: FormEvent) => {
    event.preventDefault()
    if (!fixedExpenseForm || fixedExpenseForm.name.trim().length === 0) return

    const payload = {
      name: fixedExpenseForm.name.trim(),
      amount: clampNonNegative(fixedExpenseForm.amount),
      notes: fixedExpenseForm.notes.trim() || undefined,
    }

    if (editingFixedExpenseId) {
      updateFixedEmergencyExpense(editingFixedExpenseId, payload)
    } else {
      addFixedEmergencyExpense(payload)
    }

    setFixedExpenseForm(null)
    setEditingFixedExpenseId(null)
  }

  return (
    <div className="page-stack">
      <section className="panel narrow-panel">
        <div className="panel-header">
          <div>
            <span className="eyebrow">Emergency fund</span>
            <h2>Your assumptions</h2>
          </div>
        </div>
        <div className="form-grid">
          <NumericTextField
            label="Current emergency savings"
            prefix="$"
            value={settings.currentSavings}
            onChange={(value) => setEmergencyFund({ currentSavings: value })}
          />
          <NumericTextField
            label="Target months of essential expenses"
            suffix="months"
            step={1}
            value={settings.targetMonths}
            onChange={(value) => setEmergencyFund({ targetMonths: value })}
          />
          <NumericTextField
            label="Income-based low %"
            suffix="%"
            step={1}
            min={0}
            max={100}
            value={settings.incomeLowPercent}
            onChange={(value) => setEmergencyFund({ incomeLowPercent: value })}
          />
          <NumericTextField
            label="Income-based high %"
            suffix="%"
            step={1}
            min={0}
            max={100}
            value={settings.incomeHighPercent}
            onChange={(value) => setEmergencyFund({ incomeHighPercent: value })}
          />
        </div>
        <p className="muted">
          Annual income comes from the <Link to="/income">Income</Link> page. Essential expenses come
          from categories marked essential, unless an individual expense overrides that setting.
          One-time costs added below are included in the expenses-based target.
        </p>
      </section>

      <section className="panel">
        <div className="panel-header">
          <div>
            <span className="eyebrow">Fixed emergency costs</span>
            <h2>One-time expenses to cover</h2>
            <p className="panel-subtitle">
              Add costs like a car repair or health insurance deductible. These amounts are added
              directly to your emergency fund target.
            </p>
          </div>
          <button
            className="button primary"
            type="button"
            onClick={() => openFixedExpenseForm()}
          >
            + Add fixed expense
          </button>
        </div>

        {fixedExpenses.length === 0 ? (
          <p className="empty-state">
            No fixed emergency expenses yet. Add a one-time cost you want the fund to cover.
          </p>
        ) : (
          <ul className="fixed-expense-list">
            {fixedExpenses.map((expense) => (
              <li className="fixed-expense-row" key={expense.id}>
                <div className="fixed-expense-copy">
                  <strong>{expense.name}</strong>
                  {expense.notes ? <small>{expense.notes}</small> : null}
                </div>
                <strong className="fixed-expense-amount">{formatCurrency(expense.amount)}</strong>
                <div className="row-actions">
                  <button
                    type="button"
                    className="text-button"
                    onClick={() => openFixedExpenseForm(expense)}
                    aria-label={`Edit ${expense.name}`}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    className="text-button danger-text"
                    onClick={() => setPendingFixedExpenseDelete(expense)}
                    aria-label={`Delete ${expense.name}`}
                  >
                    Delete
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
        <p className="muted fixed-expense-note">
          {formatCurrency(summary.fixedCostsTotal)} added to the target from fixed expenses. These
          are one-time amounts, not monthly spending.
        </p>
      </section>

      <div className="two-column-grid">
        <section className="panel">
          <span className="eyebrow">Method 1</span>
          <h2>Essential expenses + fixed costs</h2>
          <div className="big-number">{formatCurrency(summary.expensesTarget)}</div>
          <div className="target-breakdown">
            <div>
              <span>
                Essential expenses ({formatCurrency(summary.essentialMonthlyExpenses)} ×{' '}
                {formatNumber(settings.targetMonths)} months)
              </span>
              <strong>{formatCurrency(summary.essentialExpensesSubtotal)}</strong>
            </div>
            <div>
              <span>Fixed emergency costs</span>
              <strong>{formatCurrency(summary.fixedCostsTotal)}</strong>
            </div>
          </div>
          <ProgressBar label="Progress" value={summary.expensesProgress} />
          <p className="muted">
            {summary.expensesTarget > summary.currentSavings
              ? `${formatCurrency(summary.expensesTarget - summary.currentSavings)} still needed`
              : 'Target funded'}
          </p>
        </section>

        <section className="panel">
          <span className="eyebrow">Method 2</span>
          <h2>Annual income range</h2>
          <div className="big-number">
            {formatCurrency(summary.incomeLowTarget)} – {formatCurrency(summary.incomeHighTarget)}
          </div>
          <p className="muted">
            {formatCurrency(data.income.annualIncome)} annual income × {formatNumber(incomeRangeLow)}%–
            {formatNumber(incomeRangeHigh)}%
          </p>
          <ProgressBar label="Progress to low end" value={summary.incomeLowProgress} />
          <ProgressBar label="Progress to high end" value={summary.incomeHighProgress} />
        </section>
      </div>

      <section className="panel">
        <div className="panel-header">
          <div>
            <span className="eyebrow">Summary</span>
            <h2>Where you stand</h2>
          </div>
        </div>
        <div className="stat-row">
          <div className="stat-tile">
            <span>Current savings</span>
            <strong>{formatCurrency(summary.currentSavings)}</strong>
          </div>
          <div className="stat-tile">
            <span>Essential expenses / month</span>
            <strong>{formatCurrency(summary.essentialMonthlyExpenses)}</strong>
          </div>
          <div className="stat-tile">
            <span>Months covered</span>
            <strong>{formatNumber(summary.monthsCovered)}</strong>
          </div>
          <div className="stat-tile">
            <span>Monthly cash flow</span>
            <strong>{formatCurrency(summary.netCashFlow)}</strong>
          </div>
        </div>
      </section>

      {fixedExpenseForm ? (
        <Modal
          title={editingFixedExpenseId ? 'Edit fixed emergency expense' : 'Add fixed emergency expense'}
          onClose={() => setFixedExpenseForm(null)}
          footer={
            <>
              <button
                className="button secondary"
                type="button"
                onClick={() => setFixedExpenseForm(null)}
              >
                Cancel
              </button>
              <button className="button primary" type="submit" form="fixed-expense-form">
                Save expense
              </button>
            </>
          }
        >
          <form id="fixed-expense-form" className="form-grid" onSubmit={saveFixedExpense}>
            <label className="field full-width">
              <span>Expense name</span>
              <MathTextInput
                autoFocus
                type="text"
                value={fixedExpenseForm.name}
                onChange={(name) => setFixedExpenseForm({ ...fixedExpenseForm, name })}
                placeholder="e.g. Car repair fund"
              />
            </label>

            <NumericTextField
              label="Amount"
              prefix="$"
              min={0}
              value={fixedExpenseForm.amount}
              onChange={(value) => setFixedExpenseForm({ ...fixedExpenseForm, amount: value })}
              hint="One-time amount to include in your emergency fund target."
            />

            <label className="field full-width">
              <span>Notes</span>
              <MathTextArea
                rows={3}
                value={fixedExpenseForm.notes}
                onChange={(notes) => setFixedExpenseForm({ ...fixedExpenseForm, notes })}
                placeholder="Optional details"
              />
            </label>
          </form>
        </Modal>
      ) : null}

      {pendingFixedExpenseDelete ? (
        <ConfirmDialog
          title="Delete fixed emergency expense"
          message={`Delete "${pendingFixedExpenseDelete.name}"? It will no longer be included in your emergency fund target.`}
          confirmLabel="Delete expense"
          onCancel={() => setPendingFixedExpenseDelete(null)}
          onConfirm={() => {
            deleteFixedEmergencyExpense(pendingFixedExpenseDelete.id)
            setPendingFixedExpenseDelete(null)
          }}
        />
      ) : null}
    </div>
  )
}
