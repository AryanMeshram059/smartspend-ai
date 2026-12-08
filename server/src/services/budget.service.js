import supabase from "../db/supabase.js"

function httpError(message, status) {
  const error = new Error(message)
  error.status = status
  return error
}

function assertNumericId(id) {
  if (!/^\d+$/.test(String(id))) {
    throw httpError(
      "Budget was created offline but has no server id yet.",
      409
    )
  }
}

function parseLimit(value) {
  const amount = Number(value)
  if (!Number.isFinite(amount) || amount <= 0) {
    throw httpError("Budget limit must be a positive number.", 400)
  }
  return amount
}

function parseCategory(value) {
  const category = String(value || "").trim()
  if (!category || category.length > 50) {
    throw httpError("Budget category is required (max 50 characters).", 400)
  }
  return category
}

// First and last day of the current month as YYYY-MM-DD (UTC, matching how
// transaction_date is written in transaction.service.js).
function currentMonthRange() {
  const now = new Date()
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1))
  const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0))
  const fmt = (d) => d.toISOString().split("T")[0]
  return { start: fmt(start), end: fmt(end) }
}

// One query for all of this month's expenses, summed per category in JS.
// Cheaper than one query per budget.
async function getMonthlySpendByCategory(userId) {
  const { start, end } = currentMonthRange()

  const { data, error } = await supabase
    .from("transactions")
    .select("amount, category")
    .eq("user_id", userId)
    .eq("type", "expense")
    .gte("transaction_date", start)
    .lte("transaction_date", end)

  if (error) throw error

  const totals = {}
  for (const t of data) {
    const key = String(t.category || "Other").toLowerCase()
    totals[key] = (totals[key] || 0) + Number(t.amount || 0)
  }
  return totals
}

function withSpent(budget, spendByCategory) {
  const limit = Number(budget.limit_amount)
  const spent = spendByCategory[budget.category.toLowerCase()] || 0
  return {
    ...budget,
    limit,
    spent,
    remaining: limit - spent,
  }
}

export const getBudgets = async (userId) => {
  const [{ data, error }, spend] = await Promise.all([
    supabase
      .from("budgets")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: true }),
    getMonthlySpendByCategory(userId),
  ])

  if (error) throw error

  return data.map((b) => withSpent(b, spend))
}

export const createBudget = async (userId, body) => {
  const category = parseCategory(body.category)
  const limitAmount = parseLimit(body.limit_amount ?? body.limit)

  // Re-creating a budget for an existing category just updates its limit.
  const { data, error } = await supabase
    .from("budgets")
    .upsert(
      {
        user_id: userId,
        category,
        limit_amount: limitAmount,
        period: "monthly",
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id,category,period" }
    )
    .select()
    .single()

  if (error) throw error

  const spend = await getMonthlySpendByCategory(userId)
  return withSpent(data, spend)
}

export const updateBudget = async (userId, budgetId, body) => {
  assertNumericId(budgetId)

  const updates = { updated_at: new Date().toISOString() }
  if (body.category !== undefined) {
    updates.category = parseCategory(body.category)
  }
  if (body.limit_amount !== undefined || body.limit !== undefined) {
    updates.limit_amount = parseLimit(body.limit_amount ?? body.limit)
  }

  const { data, error } = await supabase
    .from("budgets")
    .update(updates)
    .eq("id", budgetId)
    .eq("user_id", userId)
    .select()
    .maybeSingle()

  if (error) {
    if (error.code === "23505") {
      throw httpError("You already have a budget for that category.", 409)
    }
    throw error
  }
  if (!data) {
    throw httpError("Budget no longer exists or belongs to another user.", 404)
  }

  const spend = await getMonthlySpendByCategory(userId)
  return withSpent(data, spend)
}

export const deleteBudget = async (userId, budgetId) => {
  assertNumericId(budgetId)

  const { error } = await supabase
    .from("budgets")
    .delete()
    .eq("id", budgetId)
    .eq("user_id", userId)

  if (error) throw error

  return true
}
