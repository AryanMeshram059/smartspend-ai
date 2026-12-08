import * as goalService from "../services/goal.service.js"
import {
  todayKey,
  tryAwardXP,
} from "../services/xp.service.js"

export const createGoal = async (
  req,
  res,
  next
) => {
  try {
    const goal =
      await goalService.createGoal(
        req.user.id,
        req.body
      )

    await tryAwardXP(
      req.user.id,
      "GOAL_CREATED",
      `goal:${goal.id}:created`
    )

    res.status(201).json({
      success: true,
      goal,
    })
  } catch (error) {
    next(error)
  }
}

export const getGoals = async (
  req,
  res,
  next
) => {
  try {
    const goals =
      await goalService.getGoals(
        req.user.id
      )

    res.status(200).json({
      success: true,
      goals,
    })
  } catch (error) {
    next(error)
  }
}

export const updateGoal = async (
  req,
  res,
  next
) => {
  try {
    const goal =
      await goalService.updateGoal(
        req.user.id,
        req.params.id,
        req.body
      )

    // At most once per goal per day.
    await tryAwardXP(
      req.user.id,
      "GOAL_UPDATED",
      `goal:${goal.id}:updated:${todayKey()}`
    )

    res.status(200).json({
      success: true,
      goal,
    })
  } catch (error) {
    next(error)
  }
}

export const deleteGoal = async (
  req,
  res,
  next
) => {
  try {
    await goalService.deleteGoal(
      req.user.id,
      req.params.id
    )

    res.status(200).json({
      success: true,
      message: "Goal deleted",
    })
  } catch (error) {
    next(error)
  }
}

export const addSavings = async (
  req,
  res,
  next
) => {
  try {
    const goal =
      await goalService.addSavings(
        req.user.id,
        req.params.id,
        req.body.amount
      )

    // At most once per goal per day.
    await tryAwardXP(
      req.user.id,
      "SAVINGS_ADDED",
      `goal:${goal.id}:savings:${todayKey()}`
    )

    // Completion bonus: once per goal, ever.
    if (goal.justCompleted) {
      await tryAwardXP(
        req.user.id,
        "GOAL_COMPLETED",
        `goal:${goal.id}:completed`
      )
    }

    res.status(200).json({
      success: true,
      goal,
    })
  } catch (error) {
    next(error)
  }
}