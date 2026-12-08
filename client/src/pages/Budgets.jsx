import { useEffect, useState } from "react"
import { Page, Panel, PrimaryButton } from "./PageComponents.jsx"
import useBudgetStore from "../store/useBudgetStore"
import { categories as baseCategories } from "../constants/categories"
import { formatCurrency } from "../utils/formatCurrency"

// Categories the server auto-detects (transaction.service.js) plus the
// ones users pick manually, so budgets line up with real transactions.
const CATEGORY_SUGGESTIONS = Array.from(
  new Set([
    ...baseCategories,
    "Transport",
    "Subscriptions",
    "Other",
  ])
)

const inputStyle = {
  background: "var(--ss-surface-2)",
  border: "1px solid var(--ss-border)",
  color: "var(--ss-text-1)",
}

const getErrorMessage = (err) =>
  err?.response?.data?.message || err?.message || "Something went wrong."

function BudgetForm({ initial, onSubmit, onCancel, submitLabel }) {
  const [category, setCategory] = useState(initial?.category || "")
  const [limit, setLimit] = useState(
    initial?.limit ? String(initial.limit) : ""
  )
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")

  const handleSubmit = async (e) => {
    e.preventDefault()
    const amount = Number(limit)

    if (!category.trim()) return setError("Pick a category.")
    if (!Number.isFinite(amount) || amount <= 0) {
      return setError("Enter a limit greater than zero.")
    }

    setSaving(true)
    setError("")
    try {
      await onSubmit({ category: category.trim(), limit_amount: amount })
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-3">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-xs font-semibold" style={{ color: "var(--ss-text-3)" }}>
          Category
          <input
            list="budget-categories"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            placeholder="e.g. Food"
            className="rounded-xl px-3 py-2 text-sm"
            style={inputStyle}
          />
        </label>
        <label className="flex flex-col gap-1 text-xs font-semibold" style={{ color: "var(--ss-text-3)" }}>
          Monthly limit (₹)
          <input
            type="number"
            inputMode="decimal"
            min="1"
            step="1"
            value={limit}
            onChange={(e) => setLimit(e.target.value)}
            placeholder="5000"
            className="rounded-xl px-3 py-2 text-sm"
            style={inputStyle}
          />
        </label>
      </div>

      {error && (
        <p style={{ color: "var(--ss-negative)", fontSize: 13 }}>{error}</p>
      )}

      <div className="flex justify-end gap-2">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="rounded-xl px-4 py-2 text-sm font-semibold"
            style={{ color: "var(--ss-text-2)" }}
          >
            Cancel
          </button>
        )}
        <button
          type="submit"
          disabled={saving}
          className="rounded-xl px-5 py-2 text-sm font-semibold disabled:opacity-60"
          style={{ background: "var(--ss-accent)", color: "var(--ss-bg)" }}
        >
          {saving ? "Saving…" : submitLabel}
        </button>
      </div>
    </form>
  )
}

function BudgetItem({ budget, onEdit, onDelete }) {
  const ratio = budget.limit > 0 ? budget.spent / budget.limit : 0
  const used = Math.round(ratio * 100)
  const over = budget.spent > budget.limit
  const barColor = over
    ? "var(--ss-negative)"
    : used >= 85
      ? "var(--ss-warning, var(--ss-accent))"
      : "var(--ss-accent)"

  return (
    <Panel className="min-w-0 space-y-4">
      <div className="flex min-w-0 items-start justify-between gap-4">
        <span
          className="min-w-0 truncate"
          style={{ color: "var(--ss-text-1)", fontSize: 14, fontWeight: 700 }}
        >
          {budget.category}
        </span>
        <span
          className="shrink-0 whitespace-nowrap"
          style={{
            color: "var(--ss-text-2)",
            fontFamily: "JetBrains Mono, monospace",
            fontSize: "clamp(11px, 3vw, 13px)",
            fontWeight: 600,
          }}
        >
          {formatCurrency(budget.spent)} / {formatCurrency(budget.limit)}
        </span>
      </div>

      <div
        className="h-2 w-full overflow-hidden rounded-full"
        style={{ background: "var(--ss-surface-2)" }}
      >
        <div
          className="h-full rounded-full transition-all"
          style={{ width: `${Math.min(100, used)}%`, background: barColor }}
        />
      </div>

      <div className="flex items-center justify-between gap-3">
        <div className="flex gap-3 text-xs font-semibold">
          <button onClick={onEdit} style={{ color: "var(--ss-accent)" }}>
            Edit
          </button>
          <button onClick={onDelete} style={{ color: "var(--ss-text-3)" }}>
            Delete
          </button>
        </div>
        <p
          style={{
            color: over ? "var(--ss-negative)" : "var(--ss-text-3)",
            fontSize: 12,
          }}
        >
          {over
            ? `${formatCurrency(budget.spent - budget.limit)} over budget`
            : `${used}% used · ${formatCurrency(budget.limit - budget.spent)} left`}
        </p>
      </div>
    </Panel>
  )
}

export default function Budgets() {
  const {
    budgets,
    loading,
    error,
    fetchBudgets,
    addBudget,
    editBudget,
    removeBudget,
  } = useBudgetStore()

  const [adding, setAdding] = useState(false)
  const [editingId, setEditingId] = useState(null)

  useEffect(() => {
    fetchBudgets()
  }, [fetchBudgets])

  const totalLimit = budgets.reduce((sum, b) => sum + Number(b.limit || 0), 0)
  const totalSpent = budgets.reduce((sum, b) => sum + Number(b.spent || 0), 0)

  const handleDelete = async (budget) => {
    if (!window.confirm(`Delete the ${budget.category} budget?`)) return
    try {
      await removeBudget(budget.id)
    } catch (err) {
      window.alert(getErrorMessage(err))
    }
  }

  return (
    <Page
      title="Budgets"
      actions={
        !adding && (
          <PrimaryButton onClick={() => setAdding(true)}>
            New budget
          </PrimaryButton>
        )
      }
    >
      <datalist id="budget-categories">
        {CATEGORY_SUGGESTIONS.map((c) => (
          <option key={c} value={c} />
        ))}
      </datalist>

      {budgets.length > 0 && (
        <p style={{ color: "var(--ss-text-2)", fontSize: 14 }}>
          This month: {formatCurrency(totalSpent)} spent of{" "}
          {formatCurrency(totalLimit)} budgeted
        </p>
      )}

      {adding && (
        <Panel>
          <BudgetForm
            submitLabel="Create budget"
            onCancel={() => setAdding(false)}
            onSubmit={async (data) => {
              await addBudget(data)
              setAdding(false)
            }}
          />
        </Panel>
      )}

      {error && (
        <Panel>
          <p style={{ color: "var(--ss-negative)", fontSize: 14 }}>
            Couldn't load budgets: {error}
          </p>
        </Panel>
      )}

      {loading && budgets.length === 0 ? (
        <p style={{ color: "var(--ss-text-3)", fontSize: 14 }}>
          Loading budgets…
        </p>
      ) : budgets.length === 0 && !error && !adding ? (
        <Panel className="text-center">
          <p style={{ color: "var(--ss-text-1)", fontWeight: 700 }}>
            No budgets yet
          </p>
          <p className="mt-2" style={{ color: "var(--ss-text-3)", fontSize: 14 }}>
            Set a monthly limit for a category and SmartSpend will track
            your spending against it.
          </p>
          <div className="mt-5 flex justify-center">
            <PrimaryButton onClick={() => setAdding(true)}>
              Create your first budget
            </PrimaryButton>
          </div>
        </Panel>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 md:gap-6">
          {budgets.map((budget) =>
            editingId === budget.id ? (
              <Panel key={budget.id}>
                <BudgetForm
                  initial={budget}
                  submitLabel="Save"
                  onCancel={() => setEditingId(null)}
                  onSubmit={async (data) => {
                    await editBudget(budget.id, data)
                    setEditingId(null)
                  }}
                />
              </Panel>
            ) : (
              <BudgetItem
                key={budget.id}
                budget={budget}
                onEdit={() => setEditingId(budget.id)}
                onDelete={() => handleDelete(budget)}
              />
            )
          )}
        </div>
      )}
    </Page>
  )
}
