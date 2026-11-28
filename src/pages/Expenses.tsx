import { useMemo, useState, type FormEvent } from 'react'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { Modal } from '../components/Modal'
import { useFinance } from '../hooks/useFinance'
import { FREQUENCY_LABELS, normalizeToMonthly } from '../lib/calculations'
import { formatCurrency } from '../lib/formatters'
import { normalizeNumericInput } from '../lib/inputParsing'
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
  const [deleteMode, setDeleteMode] = useState<'delete-expenses' | 'reassign'>('reassign')
  const [reassignToId, setReassignToId] = useState('')

  const sortedCategories = useMemo(
    () => [...data.categories].sort((a, b) => a.sortOrder - b.sortOrder),
    [data.categories],
  )

  const categoryById = useMemo(
    () => new Map(data.categories.map((category) => [category.id, category])),
    [data.categories],
  )

  const monthlyByCategory = useMemo(() => {
    const totals = new Map<string, number>()
    for (const expense of data.expenses) {
      const total = totals.get(expense.categoryId) ?? 0
      totals.set(expense.categoryId, total + normalizeToMonthly(expense.amount, expense.frequency))
    }
    return totals
  }, [data.expenses])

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

  const openExpenseForm = (expense?: Expense) => {
    setEditingExpenseId(expense?.id ?? null)
    setExpenseForm({
      name: expense?.name ?? '',
      amount: String(expense?.amount ?? ''),
      frequency: expense?.frequency ?? 'monthly',
      categoryId: expense?.categoryId ?? sortedCategories[0]?.id ?? '',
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
      <section className="panel">
        <div className="panel-header">
          <div>
            <span className="eyebrow">Categories</span>
            <h2>Your custom categories</h2>
          </div>
          <button className="button primary" type="button" onClick={() => openCategoryForm()}>
            + Add category
          </button>
        </div>

        {sortedCategories.length === 0 ? (
          <p className="empty-state">No categories yet. Add one to start tracking expenses.</p>
        ) : (
          <div className="category-grid">
            {sortedCategories.map((category, index) => {
              const expenseCount = data.expenses.filter(
                (expense) => expense.categoryId === category.id,
              ).length
              return (
                <article className="category-card" key={category.id}>
                  <div className="category-card-head">
                    <span className="color-dot" style={{ backgroundColor: category.color }} />
                    <div>
                      <strong>{category.name}</strong>
                      <span>{expenseCount} expenses</span>
                    </div>
                  </div>
                  <div className="category-card-body">
                    <span className={`tag ${category.isEssential ? 'essential' : ''}`}>
                      {category.isEssential ? 'Essential' : 'Discretionary'}
                    </span>
                    <strong>{formatCurrency(monthlyByCategory.get(category.id) ?? 0)}/mo</strong>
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
                    <button type="button" className="text-button" onClick={() => openCategoryForm(category)}>
                      Edit
                    </button>
                    <button
                      type="button"
                      className="text-button danger-text"
                      onClick={() => openCategoryDelete(category)}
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

      <section className="panel">
        <div className="panel-header">
          <div>
            <span className="eyebrow">Expenses</span>
            <h2>Manually entered expenses</h2>
          </div>
          <button
            className="button primary"
            type="button"
            disabled={sortedCategories.length === 0}
            onClick={() => openExpenseForm()}
          >
            + Add expense
          </button>
        </div>

        {data.expenses.length === 0 ? (
          <p className="empty-state">No expenses entered yet. Add one to see your monthly totals.</p>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Expense</th>
                  <th>Category</th>
                  <th>Amount</th>
                  <th>Frequency</th>
                  <th>Monthly</th>
                  <th>Essential</th>
                  <th aria-label="Actions" />
                </tr>
              </thead>
              <tbody>
                {data.expenses.map((expense) => {
                  const category = categoryById.get(expense.categoryId)
                  const essential =
                    expense.isEssentialOverride !== undefined
                      ? expense.isEssentialOverride
                      : (category?.isEssential ?? false)
                  return (
                    <tr key={expense.id}>
                      <td>
                        <strong>{expense.name}</strong>
                        {expense.notes ? <small>{expense.notes}</small> : null}
                      </td>
                      <td>
                        <span className="category-cell">
                          <span
                            className="color-dot small"
                            style={{ backgroundColor: category?.color ?? '#64748b' }}
                          />
                          {category?.name ?? 'Uncategorized'}
                        </span>
                      </td>
                      <td>{formatCurrency(expense.amount)}</td>
                      <td>{FREQUENCY_LABELS[expense.frequency]}</td>
                      <td>{formatCurrency(normalizeToMonthly(expense.amount, expense.frequency))}</td>
                      <td>
                        <span className={`tag ${essential ? 'essential' : ''}`}>
                          {essential ? 'Yes' : 'No'}
                        </span>
                      </td>
                      <td className="row-actions">
                        <button
                          type="button"
                          className="text-button"
                          onClick={() => openExpenseForm(expense)}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className="text-button danger-text"
                          onClick={() => setPendingExpenseDelete(expense)}
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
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
              <input
                autoFocus
                type="text"
                value={categoryForm.name}
                onChange={(event) => setCategoryForm({ ...categoryForm, name: event.target.value })}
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
              <input
                autoFocus
                type="text"
                value={expenseForm.name}
                onChange={(event) => setExpenseForm({ ...expenseForm, name: event.target.value })}
                placeholder="e.g. Internet bill"
              />
            </label>

            <label className="field">
              <span>Amount</span>
              <input
                type="text"
                inputMode="decimal"
                autoComplete="off"
                placeholder="0.00"
                value={expenseForm.amount}
                onChange={(event) =>
                  setExpenseForm({ ...expenseForm, amount: event.target.value })
                }
              />
              <small>Leave blank to save as 0. Decimals are supported.</small>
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
              <textarea
                rows={3}
                value={expenseForm.notes}
                onChange={(event) => setExpenseForm({ ...expenseForm, notes: event.target.value })}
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
