import supabase from "../db/supabase.js"
import { updateLoginStreak } from "../services/streak.service.js"

export const getMe = async (req, res, next) => {
  try {
    console.log(`[Auth Controller] Getting user profile for ${req.user.id}`)
    await updateLoginStreak(req.user.id)

    const { data, error } = await supabase
      .from("users")
      .select("*")
      .eq("id", req.user.id)
      .single()

    if (error) {
      console.error("[Auth Controller] User not found:", error)
      return res.status(404).json({
        success: false,
        message: "User not found",
      })
    }

    console.log(`[Auth Controller] User profile retrieved for ${req.user.id}`)
    res.status(200).json({
      success: true,
      user: data,
    })
  } catch (error) {
    next(error)
  }
}

export const createProfile = async (
  req,
  res,
  next
) => {
  try {
    const { id, name, email } = req.body

    console.log(`[Auth Controller] Creating profile for user ${id}`)

    const { data, error } =
      await supabase
        .from("users")
        .insert([
          {
            id,
            name,
            email,
            level: 1,
            xp: 0,
            streak: 0,
          },
        ])
        .select()

    if (error) {
      console.error("[Auth Controller] Error creating profile:", error)
      throw error
    }

    console.log(`[Auth Controller] Profile created for user ${id}`)
    res.status(201).json({
      success: true,
      user: data[0],
    })
  } catch (error) {
    next(error)
  }
}