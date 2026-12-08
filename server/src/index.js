import express from "express"
import cors from "cors"
import helmet from "helmet"
import dotenv from "dotenv"

import authRoutes from "./routes/auth.routes.js"
import testRoutes from "./routes/test.routes.js"
import transactionRoutes from "./routes/transaction.routes.js"
import dashboardRoutes from "./routes/dashboard.routes.js"
import aiRoutes from "./routes/ai.routes.js"
import chatRoutes from "./routes/chat.routes.js"
import goalRoutes from "./routes/goal.routes.js"
import budgetRoutes from "./routes/budget.routes.js"

import errorMiddleware from "./middleware/error.middleware.js"

dotenv.config()

const app = express()

const allowedOrigins = process.env.CORS_ORIGINS
  ? process.env.CORS_ORIGINS.split(",").map((o) => o.trim())
  : [
      "http://localhost:5173",
      "https://smartspend-ai-brown-eta.vercel.app",
    ];

app.use(
  cors({
    origin: allowedOrigins,
    credentials: true,
  })
);
app.use(helmet())
app.use(express.json())

app.get("/", (req, res) => {
  res.json({
    message: "SmartSpend AI Backend Running",
  })
})

// Diagnostic routes can write arbitrary XP and read raw tables, so they are
// only mounted when explicitly enabled outside production.
if (
  process.env.NODE_ENV !== "production" &&
  process.env.ENABLE_TEST_ROUTES === "true"
) {
  app.use("/api", testRoutes)
}

app.use("/api/auth", authRoutes)
app.use("/api/transactions", transactionRoutes)
app.use("/api/dashboard",dashboardRoutes)
app.use("/api/ai", aiRoutes)
app.use("/api/chat", chatRoutes)
app.use("/api/goals", goalRoutes)
app.use("/api/budgets", budgetRoutes)

app.use(errorMiddleware)

const PORT = process.env.PORT || 5000

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`)
})