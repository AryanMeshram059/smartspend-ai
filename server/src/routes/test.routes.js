import express from "express"
import supabase from "../db/supabase.js"
import { awardXP } from "../services/xp.service.js"
import protect from "../middleware/auth.middleware.js"

const router = express.Router()

router.get("/test-db", async (req, res) => {
  const { data, error } = await supabase
    .from("test")
    .select("*")

  if (error) {
    return res.status(500).json({
      error: error.message,
    })
  }

  res.json(data)
})

// Comprehensive diagnostic endpoint
router.get("/test-diagnostics", protect, async (req, res) => {
  try {
    const userId = req.user.id
    console.log(`\n[DIAGNOSTIC] Starting diagnostic test for user ${userId}\n`)

    const diagnostics = {
      timestamp: new Date().toISOString(),
      userId: userId,
      tests: {},
    }

    // Test 1: Can we read the user?
    console.log("[DIAGNOSTIC] Test 1: Reading user from database...")
    try {
      const { data: userData, error: readError } = await supabase
        .from("users")
        .select("id, name, email, xp, level, streak")
        .eq("id", userId)
        .single()

      if (readError) throw readError

      diagnostics.tests.readUser = {
        success: true,
        data: userData,
      }
      console.log("[DIAGNOSTIC] ✅ Read user successful:", userData)
    } catch (err) {
      diagnostics.tests.readUser = {
        success: false,
        error: err.message,
      }
      console.log("[DIAGNOSTIC] ❌ Read user failed:", err.message)
    }

    // Test 2: Can we update XP directly?
    console.log("\n[DIAGNOSTIC] Test 2: Direct update to xp=999...")
    try {
      const { error: updateError, data: updateData } = await supabase
        .from("users")
        .update({ xp: 999 })
        .eq("id", userId)

      if (updateError) throw updateError

      diagnostics.tests.directUpdate = {
        success: true,
        updateResult: updateData,
      }
      console.log("[DIAGNOSTIC] ✅ Direct update successful")

      // Verify the update
      const { data: verifyData, error: verifyError } = await supabase
        .from("users")
        .select("xp")
        .eq("id", userId)
        .single()

      if (verifyError) throw verifyError

      diagnostics.tests.directUpdateVerify = {
        xp: verifyData.xp,
      }
      console.log("[DIAGNOSTIC] ✅ Verified XP is now:", verifyData.xp)
    } catch (err) {
      diagnostics.tests.directUpdate = {
        success: false,
        error: err.message,
      }
      console.log("[DIAGNOSTIC] ❌ Direct update failed:", err.message)
    }

    // Test 3: Reset and try awardXP function
    console.log("\n[DIAGNOSTIC] Test 3: Resetting XP to 0...")
    try {
      await supabase.from("users").update({ xp: 0, level: 1 }).eq("id", userId)
      console.log("[DIAGNOSTIC] ✅ XP reset to 0")
    } catch (err) {
      console.log("[DIAGNOSTIC] ❌ Reset failed:", err.message)
    }

    console.log("\n[DIAGNOSTIC] Test 4: Calling awardXP function...")
    try {
      const result = await awardXP(userId, "TRANSACTION_ADDED", `diagnostic:${Date.now()}`)

      diagnostics.tests.awardXP = {
        success: true,
        result,
      }
      console.log("[DIAGNOSTIC] ✅ awardXP successful:", result)

      // Verify
      const { data: finalData } = await supabase
        .from("users")
        .select("xp, level")
        .eq("id", userId)
        .single()

      diagnostics.tests.awardXPVerify = finalData
      console.log("[DIAGNOSTIC] ✅ Verified final XP:", finalData)
    } catch (err) {
      diagnostics.tests.awardXP = {
        success: false,
        error: err.message,
      }
      console.log("[DIAGNOSTIC] ❌ awardXP failed:", err.message)
    }

    // Test 5: Check xp_logs table
    console.log("\n[DIAGNOSTIC] Test 5: Checking xp_logs table...")
    try {
      const { data: logs, error: logsError } = await supabase
        .from("xp_logs")
        .select("*")
        .eq("user_id", userId)
        .limit(5)

      if (logsError) throw logsError

      diagnostics.tests.xpLogs = {
        success: true,
        count: logs.length,
        latestLogs: logs,
      }
      console.log("[DIAGNOSTIC] ✅ xp_logs table readable. Found", logs.length, "logs")
    } catch (err) {
      diagnostics.tests.xpLogs = {
        success: false,
        error: err.message,
      }
      console.log("[DIAGNOSTIC] ❌ xp_logs check failed:", err.message)
    }

    console.log("\n[DIAGNOSTIC] Diagnostic complete\n")
    res.json(diagnostics)
  } catch (error) {
    console.error("[DIAGNOSTIC] Unexpected error:", error)
    res.status(500).json({
      success: false,
      error: error.message,
    })
  }
})

// Test endpoint to check if we can read users
router.get("/test-read-users", protect, async (req, res) => {
  try {
    const userId = req.user.id
    console.log(`[Test] Reading user ${userId}`)

    const { data, error } = await supabase
      .from("users")
      .select("*")
      .eq("id", userId)
      .single()

    if (error) {
      console.error("[Test] Error reading user:", error)
      return res.status(500).json({
        success: false,
        error: error.message,
      })
    }

    console.log("[Test] User data:", data)
    res.json({
      success: true,
      user: data,
    })
  } catch (error) {
    console.error("[Test] Unexpected error:", error)
    res.status(500).json({
      success: false,
      error: error.message,
    })
  }
})

// Simple direct update test
router.post("/test-direct-update", protect, async (req, res) => {
  try {
    const userId = req.user.id
    console.log(`[Test] Direct update test for user ${userId}`)

    // Try a simple direct update
    const { error, data } = await supabase
      .from("users")
      .update({
        xp: 100,
        level: 2,
      })
      .eq("id", userId)

    console.log("[Test] Update response - error:", error, "data:", data)

    if (error) {
      console.error("[Test] Error updating user:", error)
      return res.status(500).json({
        success: false,
        error: error.message,
        errorCode: error.code,
      })
    }

    // Verify the update by reading back
    const { data: userData, error: readError } = await supabase
      .from("users")
      .select("xp, level")
      .eq("id", userId)
      .single()

    if (readError) {
      console.error("[Test] Error reading back:", readError)
      return res.status(500).json({
        success: false,
        error: "Update succeeded but read failed: " + readError.message,
      })
    }

    console.log("[Test] Updated user data:", userData)
    res.json({
      success: true,
      message: "Direct update successful",
      data: userData,
    })
  } catch (error) {
    console.error("[Test] Unexpected error:", error)
    res.status(500).json({
      success: false,
      error: error.message,
    })
  }
})

// Test endpoint to debug XP awards
router.post("/test-xp", protect, async (req, res) => {
  try {
    const userId = req.user.id
    // Dev-only: exercise a real rule (caps and dedupe still apply).
    const rule = req.body.rule || "TRANSACTION_ADDED"
    const dedupeKey = req.body.dedupeKey || `test:${Date.now()}`

    console.log(`[Test] XP endpoint: rule ${rule} (${dedupeKey}) for user ${userId}`)

    const result = await awardXP(
      userId,
      rule,
      dedupeKey
    )

    res.json({
      success: true,
      message: "XP awarded successfully",
      result,
    })
  } catch (error) {
    console.error("[Test] XP endpoint error:", error)
    res.status(500).json({
      success: false,
      error: error.message,
    })
  }
})

// Test endpoint to check user XP directly
router.get("/test-user-xp", protect, async (req, res) => {
  try {
    const userId = req.user.id

    const { data: user, error } = await supabase
      .from("users")
      .select("*")
      .eq("id", userId)
      .single()

    if (error) throw error

    res.json({
      success: true,
      user,
    })
  } catch (error) {
    console.error("[Test] Test user XP endpoint error:", error)
    res.status(500).json({
      success: false,
      error: error.message,
    })
  }
})

export default router