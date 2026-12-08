// Per-user fixed-window rate limiter.
//
// In-memory on purpose: zero dependencies and fine for a single server
// instance. When you run more than one instance (or add paid tiers with
// monthly quotas), move the counters to Postgres or Redis so every
// instance sees the same numbers.
//
// Must run AFTER `protect`, because it keys on req.user.id.

export const createUserRateLimit = ({
  windowMs,
  max,
  message = "Too many requests. Please try again later.",
}) => {
  const hits = new Map() // userId -> { count, resetAt }

  // Drop expired entries now and then so memory doesn't grow forever.
  const sweep = setInterval(() => {
    const now = Date.now()
    for (const [key, entry] of hits) {
      if (entry.resetAt <= now) hits.delete(key)
    }
  }, windowMs)
  sweep.unref?.()

  return (req, res, next) => {
    const key = req.user?.id || req.ip
    const now = Date.now()

    let entry = hits.get(key)
    if (!entry || entry.resetAt <= now) {
      entry = { count: 0, resetAt: now + windowMs }
      hits.set(key, entry)
    }

    entry.count += 1

    const remaining = Math.max(0, max - entry.count)
    res.set("RateLimit-Limit", String(max))
    res.set("RateLimit-Remaining", String(remaining))
    res.set(
      "RateLimit-Reset",
      String(Math.ceil((entry.resetAt - now) / 1000))
    )

    if (entry.count > max) {
      res.set(
        "Retry-After",
        String(Math.ceil((entry.resetAt - now) / 1000))
      )
      return res.status(429).json({
        success: false,
        message,
      })
    }

    next()
  }
}

const toInt = (value, fallback) => {
  const n = Number.parseInt(value, 10)
  return Number.isFinite(n) && n > 0 ? n : fallback
}

// Burst guard: stops scripts hammering the endpoint.
export const aiBurstLimit = createUserRateLimit({
  windowMs: 60 * 1000,
  max: toInt(process.env.AI_RATE_PER_MINUTE, 10),
  message:
    "You're sending messages too quickly. Please wait a minute and try again.",
})

// Daily cap: bounds the Gemini bill per user.
export const aiDailyLimit = createUserRateLimit({
  windowMs: 24 * 60 * 60 * 1000,
  max: toInt(process.env.AI_RATE_PER_DAY, 100),
  message:
    "You've reached today's AI message limit. It resets in 24 hours.",
})
