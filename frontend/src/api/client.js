import axios from 'axios'
import { useAuthStore } from '../store/authStore'

const baseURL = import.meta.env.VITE_API_URL || 'http://localhost:8000/api/v1'

const client = axios.create({
  baseURL,
  headers: {
    'Content-Type': 'application/json',
  },
})

// Request Interceptor: Attach JWT and Wallet Address
client.interceptors.request.use(
  (config) => {
    const { accessToken, walletAddress } = useAuthStore.getState()
    
    if (accessToken) {
      config.headers.Authorization = `Bearer ${accessToken}`
    }
    
    if (walletAddress) {
      config.headers['X-Wallet-Address'] = walletAddress
    }
    
    return config
  },
  (error) => Promise.reject(error)
)

// Response Interceptor: Handle Token Refresh on 401
let isRefreshing = false
let failedQueue = []

const processQueue = (error, token = null) => {
  failedQueue.forEach((prom) => {
    if (error) {
      prom.reject(error)
    } else {
      prom.resolve(token)
    }
  })
  failedQueue = []
}

client.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config
    
    // Check if error is 401 Unauthorized and not already retrying
    if (error.response?.status === 401 && !originalRequest._retry) {
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject })
        })
          .then((token) => {
            originalRequest.headers.Authorization = `Bearer ${token}`
            return client(originalRequest)
          })
          .catch((err) => Promise.reject(err))
      }

      originalRequest._retry = true
      isRefreshing = true

      const { refreshToken, clearAuth, setTokens } = useAuthStore.getState()

      if (!refreshToken) {
        clearAuth()
        return Promise.reject(error)
      }

      try {
        // We use a clean axios instance to avoid infinite 401 loops
        const response = await axios.post(`${baseURL}/auth/refresh`, {
          refresh_token: refreshToken,
        })
        
        // Extract new tokens from APIResponse wrapper: response.data.data
        const tokens = response.data?.data
        if (tokens?.access_token) {
          setTokens(tokens)
          client.defaults.headers.common['Authorization'] = `Bearer ${tokens.access_token}`
          originalRequest.headers.Authorization = `Bearer ${tokens.access_token}`
          processQueue(null, tokens.access_token)
          isRefreshing = false
          return client(originalRequest)
        } else {
          throw new Error('Invalid token response')
        }
      } catch (refreshError) {
        processQueue(refreshError, null)
        clearAuth()
        isRefreshing = false
        // Optional: Trigger global event or window redirect to login
        window.location.href = '/login'
        return Promise.reject(refreshError)
      }
    }
    
    return Promise.reject(error)
  }
)

export default client
