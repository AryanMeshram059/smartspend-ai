import { useEffect, useMemo, useState } from "react"
import { Metric, Page, Panel, SectionTitle } from "./PageComponents.jsx"
import useTransactionStore from "../store/useTransactionStore"
import { formatCurrency } from "../utils/formatCurrency"

const PERIODS = [
  { key: "month", label: "This month" },
  { key: "3m", label: "Last 3 months" },
  { key: "year", label: "This year" },
  { key: "all", label: "All time" },
]

// Start date (YYYY-MM-DD) for each period, or null for "all".
const periodStart = (key) => {
  const now = new Date()
  const fmt = (d) => d.toISOString().split("T")[0]

  if (key === "month") {
    return fmt(new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)))
  }
  if (key === "3m") {
    return fmt(new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 2, 1)))
  }
  if (key === "year") {
    return fmt(new Date(Date.UTC(now.getUTCFullYear(), 0, 1)))
  }
  return null
}

const buildReport = (transactions, periodKey) => {
  const start = periodStart(periodKey)
  const inPeriod = start
    ? transactions.filter((t) => (t.transaction_date || "") >= start)
    : transactions

  let income = 0
  let expenses = 0
  const byCategory = {}

  for (const t of inPeriod) {
    const amount = Number(t.amount || 0)
    if (t.type === "income") {
      income += amount
    } else {
      expenses += amount
      const name = t.category || "Other"
      byCategory[name] = (byCategory[name] || 0) + amount
    }
  }

  const sorted = Object.entries(byCategory).sort((a, b) => b[1] - a[1])
  const top = sorted[0]?.[1] || 0

  const categories = sorted.map(([name, amount]) => ({
    name,
    amount,
    percent: expenses > 0 ? Math.round((amount / expenses) * 100) : 0,
    width: top > 0 ? Math.max(2, Math.round((amount / top) * 100)) : 0,
  }))

  const net = income - expenses
  const savingsRate = income > 0 ? (net / income) * 100 : null

  return {
    count: inPeriod.length,
    income,
    expenses,
    net,
    savingsRate,
    categories,
  }
}

const rateLabel = (rate) => {
  if (rate === null) return "No income recorded"
  if (rate >= 20) return "Healthy rate"
  if (rate >= 0) return "Room to improve"
  return "Spending exceeds income"
}

export default function Reports() {
  const { transactions, loading, fetchTransactions } = useTransactionStore()
  const [period, setPeriod] = useState("month")

  useEffect(() => {
    fetchTransactions()
  }, [fetchTransactions])

  const report = useMemo(
    () => buildReport(transactions || [], period),
    [transactions, period]
  )

  const periodLabel = PERIODS.find((p) => p.key === period)?.label

  return (
    <Page title="Reports">
      <div className="flex flex-wrap gap-2">
        {PERIODS.map((p) => {
          const active = p.key === period
          return (
            <button
              key={p.key}
              onClick={() => setPeriod(p.key)}
              className="rounded-full px-4 py-1.5 text-xs font-semibold"
              style={{
                background: active ? "var(--ss-accent)" : "var(--ss-surface)",
                color: active ? "var(--ss-bg)" : "var(--ss-text-2)",
                border: "1px solid var(--ss-border)",
              }}
            >
              {p.label}
            </button>
          )
        })}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4 md:gap-6">
        <Metric
          label="Total Income"
          value={formatCurrency(report.income)}
          tone="good"
          sub={periodLabel}
        />
        <Metric
          label="Total Expenses"
          value={formatCurrency(report.expenses)}
          tone="bad"
          sub={periodLabel}
        />
        <Metric
          label="Net Savings"
          value={formatCurrency(report.net)}
          tone="accent"
          sub={`${report.count} transactions`}
        />
        <Metric
          label="Savings Rate"
          value={
            report.savingsRate === null
              ? "—"
              : `${report.savingsRate.toFixed(1)}%`
          }
          sub={rateLabel(report.savingsRate)}
        />
      </div>

      <Panel>
        <SectionTitle title="Top Spending Categories" />

        {loading && transactions.length === 0 ? (
          <p style={{ color: "var(--ss-text-3)", fontSize: 14 }}>
            Loading transactions…
          </p>
        ) : report.categories.length === 0 ? (
          <p style={{ color: "var(--ss-text-3)", fontSize: 14 }}>
            No expenses in this period yet.
          </p>
        ) : (
          <div className="flex flex-col gap-5">
            {report.categories.map((category) => (
              <div key={category.name} className="min-w-0">
                <div className="mb-2 flex min-w-0 items-center justify-between gap-3">
                  <span
                    className="min-w-0 truncate"
                    style={{
                      color: "var(--ss-text-1)",
                      fontSize: 14,
                      fontWeight: 600,
                    }}
                  >
                    {category.name}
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
                    {formatCurrency(category.amount)} ({category.percent}%)
                  </span>
                </div>
                <div
                  className="h-2 w-full overflow-hidden rounded-full"
                  style={{ background: "var(--ss-surface-2)" }}
                >
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${category.width}%`,
                      background: "var(--ss-accent)",
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </Panel>
    </Page>
  )
}
