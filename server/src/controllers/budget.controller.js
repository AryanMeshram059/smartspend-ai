import * as budgetService from "../services/budget.service.js"

export const getBudgets = async (req, res, next) => {
  try {
    const data = await budgetService.getBudgets(req.user.id)
    res.status(200).json({ success: true, data })
  } catch (error) {
    next(error)
  }
}

export const createBudget = async (req, res, next) => {
  try {
    const data = await budgetService.createBudget(req.user.id, req.body)
    res.status(201).json({ success: true, data })
  } catch (error) {
    next(error)
  }
}

export const updateBudget = async (req, res, next) => {
  try {
    const data = await budgetService.updateBudget(
      req.user.id,
      req.params.id,
      req.body
    )
    res.status(200).json({ success: true, data })
  } catch (error) {
    next(error)
  }
}

export const deleteBudget = async (req, res, next) => {
  try {
    await budgetService.deleteBudget(req.user.id, req.params.id)
    res.status(200).json({ success: true })
  } catch (error) {
    next(error)
  }
}
