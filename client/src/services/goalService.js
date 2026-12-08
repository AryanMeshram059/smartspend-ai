import supabase from "../lib/supabase"
import {
  CACHE_KEYS,
  fetchJsonWithCache,
  saveCachedData,
} from "../pwa/cacheManager"

const API_URL = `${import.meta.env.VITE_API_URL}/api`

const getToken = async () => {
  const {
    data: { session },
  } = await supabase.auth.getSession()

  return session?.access_token
}

const goalService = {
  async getGoals() {
    const token = await getToken()

    return fetchJsonWithCache({
      url: `${API_URL}/goals`,
      cacheKey: CACHE_KEYS.goals,
      options: {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      },
    })
  },

  async createGoal(data) {
    const token = await getToken()

    const response = await fetch(
      `${API_URL}/goals`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(data),
      }
    )

    const result = await response.json()

    // Invalidate dashboard cache after creating goal
    saveCachedData(CACHE_KEYS.dashboard, null)

    return result
  },

  async updateGoal(id, data) {
    const token = await getToken()

    const response = await fetch(
      `${API_URL}/goals/${id}`,
      {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(data),
      }
    )

    const result = await response.json()

    // Invalidate dashboard cache after updating goal
    saveCachedData(CACHE_KEYS.dashboard, null)

    return result
  },

  async addSavings(id, amount) {
    const token = await getToken()

    const response = await fetch(
      `${API_URL}/goals/${id}/add`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          amount,
        }),
      }
    )

    const result = await response.json()

    // Invalidate dashboard cache after adding savings
    saveCachedData(CACHE_KEYS.dashboard, null)

    return result
  },

  async deleteGoal(id) {
    const token = await getToken()

    const response = await fetch(
      `${API_URL}/goals/${id}`,
      {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    )

    const result = await response.json()

    // Invalidate dashboard cache after deleting goal
    saveCachedData(CACHE_KEYS.dashboard, null)

    return result
  },
}

export default goalService
