import supabase from "../db/supabase.js"

function assertNumericId(id, label) {
  if (!/^\d+$/.test(String(id))) {
    const error = new Error(
      `${label} was created offline but has no server id yet.`
    )
    error.status = 409
    throw error
  }
}

function parseAmount(value, label, { allowZero }) {
  const amount = Number(value)
  const valid =
    Number.isFinite(amount) &&
    (allowZero ? amount >= 0 : amount > 0)

  if (!valid) {
    const error = new Error(
      `${label} must be ${allowZero ? "zero or more" : "greater than zero"}.`
    )
    error.status = 400
    throw error
  }

  return amount
}

function notFound(message) {
  const error = new Error(message)
  error.status = 404
  throw error
}

export const createGoal = async (userId, goal) => {
  const { data, error } = await supabase
    .from("goals")
    .insert([
      {
        user_id: userId,
        title: goal.title,
        target_amount: parseAmount(goal.target_amount, "Target amount", {
          allowZero: false,
        }),
        current_amount: parseAmount(goal.current_amount || 0, "Saved amount", {
          allowZero: true,
        }),
        deadline: goal.deadline,
        completed: false,
      },
    ])
    .select()
    .single()

  if (error) throw error

  return data
}

export const getGoals = async (userId) => {
  const { data, error } = await supabase
    .from("goals")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", {
      ascending: false,
    })

  if (error) throw error

  return data
}

export const updateGoal = async (
  userId,
  goalId,
  updates
) => {
  assertNumericId(goalId, "Goal")

  // Only these fields are client-editable. `completed` is always derived
  // here, and `user_id`/`id` can never be changed through the API.
  const sanitized = {}
  if (updates.title !== undefined) {
    sanitized.title = String(updates.title).trim()
  }
  if (updates.deadline !== undefined) {
    sanitized.deadline = updates.deadline || null
  }
  if (updates.target_amount !== undefined) {
    sanitized.target_amount = parseAmount(
      updates.target_amount,
      "Target amount",
      { allowZero: false }
    )
  }
  if (updates.current_amount !== undefined) {
    sanitized.current_amount = parseAmount(
      updates.current_amount,
      "Saved amount",
      { allowZero: true }
    )
  }

  if (
    sanitized.target_amount !== undefined ||
    sanitized.current_amount !== undefined
  ) {
    const { data: existing, error: fetchError } = await supabase
      .from("goals")
      .select("target_amount, current_amount")
      .eq("id", goalId)
      .eq("user_id", userId)
      .maybeSingle()

    if (fetchError) throw fetchError
    if (!existing) {
      notFound(
        "Goal no longer exists or belongs to another user."
      )
    }

    const target =
      sanitized.target_amount ?? Number(existing.target_amount)
    const current =
      sanitized.current_amount ?? Number(existing.current_amount)
    sanitized.completed = current >= target
  }

  const { data, error } = await supabase
    .from("goals")
    .update(sanitized)
    .eq("id", goalId)
    .eq("user_id", userId)
    .select()
    .maybeSingle()

  if (error) throw error
  if (!data) {
    notFound(
      "Goal no longer exists or belongs to another user."
    )
  }

  return data
}

export const deleteGoal = async (
  userId,
  goalId
) => {
  assertNumericId(goalId, "Goal")

  const { error } = await supabase
    .from("goals")
    .delete()
    .eq("id", goalId)
    .eq("user_id", userId)

  if (error) throw error

  return true
}

export const addSavings = async (
  userId,
  goalId,
  amount
) => {
  assertNumericId(goalId, "Goal")

  // Negative "savings" would un-complete a goal so it could be completed
  // (and rewarded) again.
  amount = parseAmount(amount, "Savings amount", {
    allowZero: false,
  })

  // Fetch current goal
  const { data: goal, error: fetchError } =
    await supabase
      .from("goals")
      .select("*")
      .eq("id", goalId)
      .eq("user_id", userId)
      .maybeSingle()

  if (fetchError) throw fetchError
  if (!goal) {
    notFound(
      "Goal no longer exists or belongs to another user."
    )
  }

  const newAmount =
    Number(goal.current_amount) + Number(amount)

  const wasCompleted = goal.completed

  const completed =
    newAmount >= Number(goal.target_amount)

  const { data, error } = await supabase
    .from("goals")
    .update({
      current_amount: newAmount,
      completed,
    })
    .eq("id", goalId)
    .eq("user_id", userId)
    .select()
    .maybeSingle()

  if (error) throw error
  if (!data) {
    notFound(
      "Goal no longer exists or belongs to another user."
    )
  }

  return {
    ...data,
    justCompleted:
      !wasCompleted && completed,
  }
}
