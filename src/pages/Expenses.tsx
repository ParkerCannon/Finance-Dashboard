import { useMemo, useState, type FormEvent, type KeyboardEvent } from 'react'
import { CategoryPieChart, type CategorySpendSlice } from '../components/CategoryPieChart'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { MathTextArea } from '../components/MathTextArea'
import { MathTextInput } from '../components/MathTextInput'
import { Modal } from '../components/Modal'
import { ViewToggle } from '../components/ViewToggle'
import { useDragReorder } from '../hooks/useDragReorder'
import { useFinance } from '../hooks/useFinance'
import { useMonthlyBudget } from '../hooks/useMonthlyBudget'
import { FREQUENCY_LABELS, normalizeToMonthly } from '../lib/calculations'
import { formatCurrency } from '../lib/formatters'
import { normalizeNumericInput } from '../lib/inputParsing'
import {
  periodLabel,
  scaleToPeriod,
  type SpendingPeriod,
} from '../lib/spendingPeriod'
import type { Category, Expense, ExpenseFrequency } from '../types/finance'

const CATEGORY_COLORS = [
  '#6366f1',
  '#0ea5e9',
  '#22c55e',
  '#f59e0b',
  '#8b5cf6',
  '#ec4899',
  '#ef4444',
  '#14b8a6',
  '#f97316',
  '#64748b',
]

type EssentialMode = 'default' | 'essential' | 'discretionary'

interface CategoryFormState {
  name: string
  color: string
  isEssential: boolean
}

interface ExpenseFormState {
  name: string
  amount: string
  frequency: ExpenseFrequency
  categoryId: string
  essentialMode: EssentialMode
  notes: string
}

const frequencies = Object.keys(FREQUENCY_LABELS) as ExpenseFrequency[]

function essentialModeFor(expense?: Expense): EssentialMode {
  if (!expense || expense.isEssentialOverride === undefined) return 'default'
  return expense.isEssentialOverride ? 'essential' : 'discretionary'
}

export function Expenses() {
  const {
    data,
    addCategory,
    updateCategory,
    deleteCategory,
    moveCategory,
    reorderCategory,
    addExpense,
    updateExpense,
    deleteExpense,
  } = useFinance()

  const [categoryForm, setCategoryForm] = useState<CategoryFormState | null>(null)
  const [editingCategoryId, setEditingCategoryId] = useState<string | null>(null)
  const [expenseForm, setExpenseForm] = useState<ExpenseFormState | null>(null)
  const [editingExpenseId, setEditingExpenseId] = useState<string | null>(null)
  const [pendingCategoryDelete, setPendingCategoryDelete] = useState<Category | null>(null)
  const [pendingExpenseDelete, setPendingExpenseDelete] = useState<Expense | null>(null)
  const [activeSpendCategoryId, setActiveSpendCategoryId] = useState<string | null>(null)
  const [spendingPeriod, setSpendingPeriod] = useState<SpendingPeriod>('monthly')
  const [deleteMode, setDeleteMode] = useState<'delete-expenses' | 'reassign'>('reassign')
  const [reassignToId, setReassignToId] = useState('')

  const sortedCategories = useMemo(
    () => [...data.categories].sort((a, b) => a.sortOrder - b.sortOrder),
    [data.categories],
  )

  const categoryDrag = useDragReorder({
    axis: 'horizontal',
    onReorder: (id, targetIndex) => reorderCategory(id, targetIndex),
  })

  function handleCategoryKeyDown(
    event: KeyboardEvent<HTMLElement>,
    categoryId: string,
    index: number,
  ) {
    const moveLeft = event.key === 'ArrowLeft' || event.key === 'ArrowUp'
    const moveRight = event.key === 'ArrowRight' || event.key === 'ArrowDown'
    if (!moveLeft && !moveRight) return
    event.preventDefault()
    reorderCategory(categoryId, index + (moveRight ? 1 : -1))
  }

  const expensesByCategory = useMemo(() => {
    const groups = new Map<string, Expense[]>()
    for (const expense of data.expenses) {
      const group = groups.get(expense.categoryId) ?? []
      group.push(expense)
      groups.set(expense.categoryId, group)
    }
    return groups
  }, [data.expenses])

  const monthlyByCategory = useMemo(() => {
    const totals = new Map<string, number>()
    for (const expense of data.expenses) {
      const total = totals.get(expense.categoryId) ?? 0
      totals.set(expense.categoryId, total + normalizeToMonthly(expense.amount, expense.frequency))
    }
    return totals
  }, [data.expenses])

  const budget = useMonthlyBudget()
  const monthlyIncome = budget.monthlyIncome

  const spendingOverview = useMemo(() => {
    const expensesTotal = budget.monthlyExpenses
    const remainingIncome = budget.remainingIncome
    const chartTotal = expensesTotal + remainingIncome
    const percentageFor = (amount: number) =>
      chartTotal > 0 ? (amount / chartTotal) * 100 : 0

    const slices: CategorySpendSlice[] = sortedCategories
      .map((category) => ({
        id: category.id,
        name: category.name,
        color: category.color,
        monthlyTotal: monthlyByCategory.get(category.id) ?? 0,
        percentage: 0,
      }))
      .filter((slice) => slice.monthlyTotal > 0)
      .map((slice) => ({ ...slice, percentage: percentageFor(slice.monthlyTotal) }))

    if (remainingIncome > 0) {
      slices.push({
        id: 'remaining-income',
        name: 'Remaining income',
        color: '#000000',
        monthlyTotal: remainingIncome,
        percentage: percentageFor(remainingIncome),
      })
    }

    return {
      chartTotal,
      expensesTotal,
      remainingIncome,
      slices,
      totalLabel: remainingIncome > 0 ? 'Income' : 'Expenses',
    }
  }, [sortedCategories, monthlyByCategory, budget])

  const openCategoryForm = (category?: Category) => {
    setEditingCategoryId(category?.id ?? null)
    setCategoryForm({
      name: category?.name ?? '',
      color: category?.color ?? CATEGORY_COLORS[data.categories.length % CATEGORY_COLORS.length],
      isEssential: category?.isEssential ?? false,
    })
  }

  const saveCategory = (event: FormEvent) => {
    event.preventDefault()
    if (!categoryForm || categoryForm.name.trim().length === 0) return

    if (editingCategoryId) {
      updateCategory(editingCategoryId, {
        name: categoryForm.name.trim(),
        color: categoryForm.color,
        isEssential: categoryForm.isEssential,
      })
    } else {
      addCategory({
        name: categoryForm.name.trim(),
        color: categoryForm.color,
        isEssential: categoryForm.isEssential,
      })
    }

    setCategoryForm(null)
    setEditingCategoryId(null)
  }

  const openExpenseForm = (expense?: Expense, categoryId?: string) => {
    setEditingExpenseId(expense?.id ?? null)
    setExpenseForm({
      name: expense?.name ?? '',
      amount: String(expense?.amount ?? ''),
      frequency: expense?.frequency ?? 'monthly',
      categoryId: expense?.categoryId ?? categoryId ?? sortedCategories[0]?.id ?? '',
      essentialMode: essentialModeFor(expense),
      notes: expense?.notes ?? '',
    })
  }

  const saveExpense = (event: FormEvent) => {
    event.preventDefault()
    if (!expenseForm || expenseForm.name.trim().length === 0 || !expenseForm.categoryId) return

    const isEssentialOverride =
      expenseForm.essentialMode === 'default'
        ? undefined
        : expenseForm.essentialMode === 'essential'

    const payload = {
      name: expenseForm.name.trim(),
      amount: normalizeNumericInput(expenseForm.amount, { min: 0 }),
      frequency: expenseForm.frequency,
      categoryId: expenseForm.categoryId,
      isEssentialOverride,
      notes: expenseForm.notes.trim() || undefined,
    }

    if (editingExpenseId) {
      updateExpense(editingExpenseId, payload)
    } else {
      addExpense(payload)
    }

    setExpenseForm(null)
    setEditingExpenseId(null)
  }

  const openCategoryDelete = (category: Category) => {
    setPendingCategoryDelete(category)
    const alternatives = sortedCategories.filter((item) => item.id !== category.id)
    setReassignToId(alternatives[0]?.id ?? '')
    setDeleteMode(alternatives.length > 0 ? 'reassign' : 'delete-expenses')
  }

  const confirmCategoryDelete = () => {
    if (!pendingCategoryDelete) return
    deleteCategory(pendingCategoryDelete.id, deleteMode, reassignToId || undefined)
    setPendingCategoryDelete(null)
  }

  const expensesInPendingCategory = pendingCategoryDelete
    ? data.expenses.filter((expense) => expense.categoryId === pendingCategoryDelete.id).length
    : 0

  return (
    <div className="page-stack">
      <section className="panel spending-overview-panel">
        <div className="panel-header">
          <div>
            <span className="eyebrow">Spending overview</span>
            <h2>{periodLabel(spendingPeriod)} income and spending</h2>
            <p className="panel-subtitle">
              Percentages are shares of {periodLabel(spendingPeriod).toLowerCase()} income after
              normalizing expenses. Hover a slice, legend item, or category card to inspect it.
            </p>
          </div>
          <ViewToggle
            label="Spending period"
            value={spendingPeriod}
            options={[
              { value: 'monthly', label: 'Monthly' },
              { value: 'annual', label: 'Annual' },
            ]}
            onChange={setSpendingPeriod}
          />
        </div>

        {spendingOverview.slices.length === 0 ? (
          <p className="empty-state">
            Add income or expenses to see how your money is allocated.
          </p>
        ) : (
          <CategoryPieChart
            slices={spendingOverview.slices}
            totalMonthly={spendingOverview.chartTotal}
            totalLabel={`${periodLabel(spendingPeriod)} ${spendingOverview.totalLabel.toLowerCase()}`}
            period={spendingPeriod}
            activeCategoryId={activeSpendCategoryId}
            onActiveCategoryChange={setActiveSpendCategoryId}
          />
        )}
        <p className="muted chart-income-note">
          {spendingOverview.remainingIncome > 0
            ? `${formatCurrency(
                scaleToPeriod(spendingOverview.remainingIncome, spendingPeriod),
              )} of ${periodLabel(spendingPeriod).toLowerCase()} income remaining after expenses.`
            : monthlyIncome <= 0
              ? 'Add monthly income on the Income page to see what is left after expenses.'
              : `${periodLabel(spendingPeriod)} expenses exceed income by ${formatCurrency(
                  scaleToPeriod(spendingOverview.expensesTotal - monthlyIncome, spendingPeriod),
                )}.`}
        </p>
      </section>

      <section className="panel">
        <div className="panel-header">
          <div>
            <span className="eyebrow">Categories &amp; expenses</span>
            <h2>Your custom categories</h2>
            <p className="panel-subtitle">Add and manage expenses inside each category.</p>
          </div>
          <button className="button primary" type="button" onClick={() => openCategoryForm()}>
            + Add category
          </button>
        </div>

        {sortedCategories.length === 0 ? (
          <p className="empty-state">No categories yet. Add one to start tracking expenses.</p>
        ) : (
          <div className="category-grid expenses-category-grid">
            {sortedCategories.map((category, index) => {
              const expenses = expensesByCategory.get(category.id) ?? []
              return (
                <article
                  className={`${categoryDrag.itemClass(category.id)} category-card expense-category-card${
                    activeSpendCategoryId === category.id ? ' chart-active' : ''
                  }`}
                  key={category.id}
                  draggable
                  tabIndex={0}
                  aria-label={`${category.name} category. Drag to reorder, or use arrow keys.`}
                  title="Drag to reorder"
                  onMouseEnter={() => setActiveSpendCategoryId(category.id)}
                  onMouseLeave={() => setActiveSpendCategoryId(null)}
                  onDragStart={(event) => categoryDrag.start(event, category.id, true)}
                  onDragOver={(event) => categoryDrag.over(event, category.id)}
                  onDrop={(event) =>
                    categoryDrag.drop(
                      event,
                      sortedCategories.map((item) => item.id),
                    )
                  }
                  onDragEnd={categoryDrag.reset}
                  onKeyDown={(event) => handleCategoryKeyDown(event, category.id, index)}
                >
                  <div className="category-card-head">
                    <span className="color-dot" style={{ backgroundColor: category.color }} />
                    <div>
                      <strong>{category.name}</strong>
                      <span>
                        {expenses.length} {expenses.length === 1 ? 'expense' : 'expenses'}
                      </span>
                    </div>
                  </div>
                  <div className="category-card-body">
                    <span className={`tag ${category.isEssential ? 'essential' : ''}`}>
                      {category.isEssential ? 'Essential' : 'Discretionary'}
                    </span>
                    <strong>{formatCurrency(monthlyByCategory.get(category.id) ?? 0)}/mo</strong>
                  </div>
                  <div className="category-expenses">
                    <div className="category-expenses-head">
                      <h3>Expenses</h3>
                      <button
                        type="button"
                        className="button secondary small"
                        onClick={() => openExpenseForm(undefined, category.id)}
                        aria-label={`Add expense to ${category.name}`}
                      >
                        + Add expense
                      </button>
                    </div>
                    {expenses.length === 0 ? (
                      <p className="empty-state compact-empty">
                        No expenses in this category yet.
                      </p>
                    ) : (
                      <ul className="expense-list">
                        {expenses.map((expense) => {
                          const expenseEssential =
                            expense.isEssentialOverride !== undefined
                              ? expense.isEssentialOverride
                              : category.isEssential
                          return (
                            <li className="expense-list-item" key={expense.id}>
                              <div className="expense-list-main">
                                <strong>{expense.name}</strong>
                                <div className="expense-list-meta">
                                  <span>
                                    {formatCurrency(expense.amount)} ·{' '}
                                    {FREQUENCY_LABELS[expense.frequency]}
                                  </span>
                                  <span>
                                    {formatCurrency(
                                      normalizeToMonthly(expense.amount, expense.frequency),
                                    )}
                                    /mo
                                  </span>
                                </div>
                                {expense.notes ? <small>{expense.notes}</small> : null}
                              </div>
                              <span className={`tag small ${expenseEssential ? 'essential' : ''}`}>
                                {expenseEssential ? 'Essential' : 'Discretionary'}
                              </span>
                              <div className="expense-row-actions">
                                <button
                                  type="button"
                                  className="text-button"
                                  onClick={() => openExpenseForm(expense)}
                                  aria-label={`Edit ${expense.name}`}
                                >
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  className="text-button danger-text"
                                  onClick={() => setPendingExpenseDelete(expense)}
                                  aria-label={`Delete ${expense.name}`}
                                >
                                  Delete
                                </button>
                              </div>
                            </li>
                          )
                        })}
                      </ul>
                    )}
                  </div>
                  <div className="card-actions">
                    <button
                      type="button"
                      className="icon-button"
                      disabled={index === 0}
                      onClick={() => moveCategory(category.id, -1)}
                      aria-label={`Move ${category.name} up`}
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      className="icon-button"
                      disabled={index === sortedCategories.length - 1}
                      onClick={() => moveCategory(category.id, 1)}
                      aria-label={`Move ${category.name} down`}
                    >
                      ↓
                    </button>
                    <button
                      type="button"
                      className="text-button"
                      onClick={() => openCategoryForm(category)}
                      aria-label={`Edit ${category.name} category`}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className="text-button danger-text"
                      onClick={() => openCategoryDelete(category)}
                      aria-label={`Delete ${category.name} category`}
                    >
                      Delete
                    </button>
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </section>

      {categoryForm ? (
        <Modal
          title={editingCategoryId ? 'Edit category' : 'Add category'}
          onClose={() => setCategoryForm(null)}
          footer={
            <>
              <button className="button secondary" type="button" onClick={() => setCategoryForm(null)}>
                Cancel
              </button>
              <button className="button primary" type="submit" form="category-form">
                Save category
              </button>
            </>
          }
        >
          <form id="category-form" className="form-grid" onSubmit={saveCategory}>
            <label className="field full-width">
              <span>Category name</span>
              <MathTextInput
                autoFocus
                type="text"
                value={categoryForm.name}
                onChange={(name) => setCategoryForm({ ...categoryForm, name })}
                placeholder="e.g. Rent, Groceries, Travel"
              />
            </label>

            <label className="field full-width">
              <span>Color</span>
              <div className="color-picker">
                <input
                  type="color"
                  value={categoryForm.color}
                  onChange={(event) => setCategoryForm({ ...categoryForm, color: event.target.value })}
                />
                <div className="color-presets">
                  {CATEGORY_COLORS.map((color) => (
                    <button
                      key={color}
                      type="button"
                      className={`color-swatch${categoryForm.color === color ? ' selected' : ''}`}
                      style={{ backgroundColor: color }}
                      onClick={() => setCategoryForm({ ...categoryForm, color })}
                      aria-label={`Use color ${color}`}
                    />
                  ))}
                </div>
              </div>
            </label>

            <label className="checkbox-field full-width">
              <input
                type="checkbox"
                checked={categoryForm.isEssential}
                onChange={(event) =>
                  setCategoryForm({ ...categoryForm, isEssential: event.target.checked })
                }
              />
              <span>
                Essential category
                <small>Essential categories feed the expenses-based emergency fund target.</small>
              </span>
            </label>
          </form>
        </Modal>
      ) : null}

      {expenseForm ? (
        <Modal
          title={editingExpenseId ? 'Edit expense' : 'Add expense'}
          onClose={() => setExpenseForm(null)}
          footer={
            <>
              <button className="button secondary" type="button" onClick={() => setExpenseForm(null)}>
                Cancel
              </button>
              <button className="button primary" type="submit" form="expense-form">
                Save expense
              </button>
            </>
          }
        >
          <form id="expense-form" className="form-grid" onSubmit={saveExpense}>
            <label className="field full-width">
              <span>Expense name</span>
              <MathTextInput
                autoFocus
                type="text"
                value={expenseForm.name}
                onChange={(name) => setExpenseForm({ ...expenseForm, name })}
                placeholder="e.g. Internet bill"
              />
            </label>

            <label className="field">
              <span>Amount</span>
              <MathTextInput
                type="text"
                inputMode="decimal"
                autoComplete="off"
                placeholder="0.00"
                value={expenseForm.amount}
                onChange={(amount) => setExpenseForm({ ...expenseForm, amount })}
              />
              <small>
                Type math and press Enter to calculate. Leave blank to save as 0.
              </small>
            </label>

            <label className="field">
              <span>Frequency</span>
              <select
                value={expenseForm.frequency}
                onChange={(event) =>
                  setExpenseForm({
                    ...expenseForm,
                    frequency: event.target.value as ExpenseFrequency,
                  })
                }
              >
                {frequencies.map((frequency) => (
                  <option key={frequency} value={frequency}>
                    {FREQUENCY_LABELS[frequency]}
                  </option>
                ))}
              </select>
            </label>

            <label className="field full-width">
              <span>Category</span>
              <select
                value={expenseForm.categoryId}
                onChange={(event) => setExpenseForm({ ...expenseForm, categoryId: event.target.value })}
              >
                {sortedCategories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="field full-width">
              <span>Essential treatment</span>
              <select
                value={expenseForm.essentialMode}
                onChange={(event) =>
                  setExpenseForm({
                    ...expenseForm,
                    essentialMode: event.target.value as EssentialMode,
                  })
                }
              >
                <option value="default">Use category default</option>
                <option value="essential">Always essential</option>
                <option value="discretionary">Always discretionary</option>
              </select>
            </label>

            <label className="field full-width">
              <span>Notes</span>
              <MathTextArea
                rows={3}
                value={expenseForm.notes}
                onChange={(notes) => setExpenseForm({ ...expenseForm, notes })}
                placeholder="Optional details"
              />
            </label>
          </form>
        </Modal>
      ) : null}

      {pendingCategoryDelete ? (
        <Modal
          title="Delete category"
          onClose={() => setPendingCategoryDelete(null)}
          footer={
            <>
              <button
                className="button secondary"
                type="button"
                onClick={() => setPendingCategoryDelete(null)}
              >
                Cancel
              </button>
              <button
                className="button danger"
                type="button"
                disabled={deleteMode === 'reassign' && !reassignToId}
                onClick={confirmCategoryDelete}
              >
                Delete category
              </button>
            </>
          }
        >
          <p>
            <strong>{pendingCategoryDelete.name}</strong> has {expensesInPendingCategory} expense
            {expensesInPendingCategory === 1 ? '' : 's'}. Choose what should happen to them.
          </p>
          <div className="radio-stack">
            <label className="checkbox-field">
              <input
                type="radio"
                name="category-delete-mode"
                checked={deleteMode === 'reassign'}
                disabled={sortedCategories.length <= 1}
                onChange={() => setDeleteMode('reassign')}
              />
              <span>
                Reassign expenses
                {sortedCategories.length > 1 ? (
                  <select
                    value={reassignToId}
                    onChange={(event) => setReassignToId(event.target.value)}
                    aria-label="Reassign expenses to category"
                  >
                    {sortedCategories
                      .filter((category) => category.id !== pendingCategoryDelete.id)
                      .map((category) => (
                        <option key={category.id} value={category.id}>
                          {category.name}
                        </option>
                      ))}
                  </select>
                ) : (
                  <small>Add another category first to use this option.</small>
                )}
              </span>
            </label>
            <label className="checkbox-field">
              <input
                type="radio"
                name="category-delete-mode"
                checked={deleteMode === 'delete-expenses'}
                onChange={() => setDeleteMode('delete-expenses')}
              />
              <span>
                Delete these expenses too
                <small>This cannot be undone without a backup.</small>
              </span>
            </label>
          </div>
        </Modal>
      ) : null}

      {pendingExpenseDelete ? (
        <ConfirmDialog
          title="Delete expense"
          message={`Delete "${pendingExpenseDelete.name}"? This cannot be undone without a backup.`}
          confirmLabel="Delete expense"
          onCancel={() => setPendingExpenseDelete(null)}
          onConfirm={() => {
            deleteExpense(pendingExpenseDelete.id)
            setPendingExpenseDelete(null)
          }}
        />
      ) : null}
    </div>
  )
}
