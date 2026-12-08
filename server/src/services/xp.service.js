import supabase from "../db/supabase.js"

const XP_PER_LEVEL = 250

// Every way to earn XP lives here. Rewards are tied to a specific item
// (a goal, a transaction) through a dedupe key, so repeating an action on
// the same item — or deleting and re-creating things — can't pay out again
// beyond the daily cap.
//
//   amount    XP granted
//   dailyCap  max number of rewarded events of this kind per UTC day
export const XP_RULES = {
  DAILY_LOGIN: { amount: 5, reason: "Daily Login", dailyCap: 1 },
  TRANSACTION_ADDED: { amount: 10, reason: "Added Transaction", dailyCap: 10 },
  TRANSACTION_EDITED: { amount: 2, reason: "Edited Transaction", dailyCap: 5 },
  GOAL_CREATED: { amount: 30, reason: "Created Goal", dailyCap: 3 },
  GOAL_UPDATED: { amount: 5, reason: "Updated Goal", dailyCap: 3 },
  SAVINGS_ADDED: { amount: 20, reason: "Added Savings", dailyCap: 3 },
  GOAL_COMPLETED: { amount: 100, reason: "Completed Goal", dailyCap: 5 },
}

export const todayKey = () => new Date().toISOString().split("T")[0]

const startOfTodayUtc = () => `${todayKey()}T00:00:00.000Z`

export const levelForXp = (xp) => Math.floor(xp / XP_PER_LEVEL) + 1

const skipped = (why) => ({ awarded: false, reason: why })

/**
 * Award XP for one action, at most once per dedupeKey.
 *
 * @param {string} userId
 * @param {keyof XP_RULES} ruleName
 * @param {string} dedupeKey  unique per rewarded event, e.g. `goal:42:completed`
 */
export const awardXP = async (userId, ruleName, dedupeKey) => {
  const rule = XP_RULES[ruleName]
  if (!rule) throw new Error(`Unknown XP rule: ${ruleName}`)
  if (!dedupeKey) throw new Error("awardXP requires a dedupeKey")

  // 1. Daily cap for this kind of action.
  const { count, error: countError } = await supabase
    .from("xp_logs")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .eq("reason", rule.reason)
    .gte("created_at", startOfTodayUtc())

  if (countError) throw countError
  if ((count || 0) >= rule.dailyCap) return skipped("daily_cap")

  // 2. Claim the event. The unique index on (user_id, dedupe_key) makes
  //    this the atomic "have we paid for this already?" check.
  const { error: logError } = await supabase.from("xp_logs").insert([
    {
      user_id: userId,
      xp_earned: rule.amount,
      reason: rule.reason,
      dedupe_key: dedupeKey,
    },
  ])

  if (logError) {
    if (logError.code === "23505") return skipped("already_awarded")
    throw logError
  }

  // 3. Credit the user.
  const { data: user, error: userError } = await supabase
    .from("users")
    .select("xp, level")
    .eq("id", userId)
    .single()

  if (userError) throw userError

  const currentLevel = user.level || 1
  const newXP = (user.xp || 0) + rule.amount
  const newLevel = Math.max(currentLevel, levelForXp(newXP))

  const { error: updateError } = await supabase
    .from("users")
    .update({ xp: newXP, level: newLevel })
    .eq("id", userId)

  if (updateError) throw updateError

  return {
    awarded: true,
    amount: rule.amount,
    xp: newXP,
    level: newLevel,
    leveledUp: newLevel > currentLevel,
  }
}

/** Fire-and-log wrapper: XP problems must never fail the user's request. */
export const tryAwardXP = async (userId, ruleName, dedupeKey) => {
  try {
    return await awardXP(userId, ruleName, dedupeKey)
  } catch (error) {
    console.error(
      `[XP Service] ${ruleName} award failed for ${dedupeKey}:`,
      error.message
    )
    return skipped("error")
  }
}
