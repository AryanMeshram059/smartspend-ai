import supabase from "../db/supabase.js"
import { tryAwardXP } from "./xp.service.js"

export const updateLoginStreak = async (
  userId
) => {
  try {
    const today = new Date()
      .toISOString()
      .split("T")[0]

    console.log(`[Streak Service] Updating streak for user ${userId}, today is ${today}`)

    // Already counted today?
    const { data: todayLog, error: todayError } =
      await supabase
        .from("streak_logs")
        .select("id")
        .eq("user_id", userId)
        .eq("streak_date", today)
        .maybeSingle()

    if (todayError) throw todayError

    // Already logged today
    if (todayLog) {
      console.log(`[Streak Service] User ${userId} already logged in today`)
      return
    }

    // Check yesterday
    const yesterday = new Date()
    yesterday.setDate(yesterday.getDate() - 1)

    const yesterdayDate = yesterday
      .toISOString()
      .split("T")[0]

    const {
      data: yesterdayLog,
      error: yesterdayError,
    } = await supabase
      .from("streak_logs")
      .select("id")
      .eq("user_id", userId)
      .eq("streak_date", yesterdayDate)
      .maybeSingle()

    if (yesterdayError) throw yesterdayError

    // Get current streak
    const {
      data: user,
      error: userError,
    } = await supabase
      .from("users")
      .select("streak")
      .eq("id", userId)
      .single()

    if (userError) throw userError

    const currentStreak = user.streak || 0
    const newStreak = yesterdayLog
      ? currentStreak + 1
      : 1

    console.log(`[Streak Service] Updating streak for user ${userId}: old=${currentStreak}, new=${newStreak}`)

    // Update streak
    const { error: updateError } =
      await supabase
        .from("users")
        .update({
          streak: newStreak,
        })
        .eq("id", userId)

    if (updateError) throw updateError

    console.log(`[Streak Service] Streak updated successfully for user ${userId}`)

    // Save today's login
    const { error: insertError } =
      await supabase
        .from("streak_logs")
        .insert([
          {
            user_id: userId,
            streak_date: today,
          },
        ])

    if (insertError) throw insertError

    console.log(`[Streak Service] Streak log inserted for user ${userId}`)

    // Daily login XP
    // Don't let XP problems fail the streak update.
    await tryAwardXP(
      userId,
      "DAILY_LOGIN",
      `login:${today}`
    )
  } catch (error) {
    console.error("[Streak Service] Failed to update streak:", error)
    throw error
  }
}