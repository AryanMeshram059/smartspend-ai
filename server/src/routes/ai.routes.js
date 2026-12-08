import express from "express"
import { chatWithAI } from "../ai/ai.controller.js"
import protect from "../middleware/auth.middleware.js"
import {
  aiBurstLimit,
  aiDailyLimit,
} from "../middleware/rateLimit.middleware.js"

const router = express.Router()

router.post(
  "/chat",
  protect,
  aiBurstLimit,
  aiDailyLimit,
  chatWithAI
)

export default router