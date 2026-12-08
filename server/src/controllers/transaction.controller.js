import * as transactionService from "../services/transaction.service.js"
import {
  todayKey,
  tryAwardXP,
} from "../services/xp.service.js"

export const createTransaction = async (
  req,
  res,
  next
) => {
  try {
    const transaction =
      await transactionService.createTransaction(
        req.user.id,
        req.body
      )

    await tryAwardXP(
      req.user.id,
      "TRANSACTION_ADDED",
      `txn:${transaction.id}:created`
    )

    res.status(201).json({
      success: true,
      transaction,
    })
  } catch (error) {
    next(error)
  }
}

export const getTransactions = async (
  req,
  res,
  next
) => {
  try {
    const transactions =
      await transactionService.getTransactions(
        req.user.id
      )

    res.status(200).json({
      success: true,
      transactions,
    })
  } catch (error) {
    next(error)
  }
}

export const updateTransaction = async (
  req,
  res,
  next
) => {
  try {
    const transaction =
      await transactionService.updateTransaction(
        req.user.id,
        req.params.id,
        req.body
      )

    // At most once per transaction per day.
    await tryAwardXP(
      req.user.id,
      "TRANSACTION_EDITED",
      `txn:${transaction.id}:edited:${todayKey()}`
    )

    res.status(200).json({
      success: true,
      transaction,
    })
  } catch (error) {
    next(error)
  }
}

export const deleteTransaction = async (
  req,
  res,
  next
) => {
  try {
    await transactionService.deleteTransaction(
      req.user.id,
      req.params.id
    )

    res.status(200).json({
      success: true,
      message: "Transaction deleted",
    })
  } catch (error) {
    next(error)
  }
}