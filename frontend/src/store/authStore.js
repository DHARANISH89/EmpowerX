import { create } from 'zustand'
import { persist } from 'zustand/middleware'

const DEFAULT_SESSION_TIMEOUT_MS = 15 * 60 * 1000

const resolveSessionTimeoutMs = () => {
  if (typeof window === 'undefined') return DEFAULT_SESSION_TIMEOUT_MS

  const storedTimeout = window.localStorage.getItem('empowerx-session-timeout-ms')
  if (storedTimeout) {
    const parsedValue = Number(storedTimeout)
    if (!Number.isNaN(parsedValue) && parsedValue > 0) {
      return parsedValue
    }
  }

  const envTimeout = Number(import.meta.env?.VITE_SESSION_TIMEOUT_MS)
  if (!Number.isNaN(envTimeout) && envTimeout > 0) {
    return envTimeout
  }

  return DEFAULT_SESSION_TIMEOUT_MS
}

export const useAuthStore = create(
  persist(
    (set) => ({
      user: null,
      accessToken: null,
      refreshToken: null,
      walletAddress: null,
      isAuthenticated: false,
      sessionTimeoutMs: resolveSessionTimeoutMs(),
      lastActivityAt: null,

      setAuth: (user, tokens) => {
        set({
          user,
          accessToken: tokens.access_token,
          refreshToken: tokens.refresh_token,
          isAuthenticated: true,
          lastActivityAt: Date.now(),
        })
      },

      setTokens: (tokens) => {
        set({
          accessToken: tokens.access_token,
          refreshToken: tokens.refresh_token,
        })
      },

      touchSession: () => {
        set({ lastActivityAt: Date.now() })
      },

      setWalletAddress: (walletAddress) => {
        set({ walletAddress })
      },

      clearAuth: () => {
        set({
          user: null,
          accessToken: null,
          refreshToken: null,
          walletAddress: null,
          isAuthenticated: false,
          lastActivityAt: null,
        })
      },
    }),
    {
      name: 'empowerx-auth-storage',
      getStorage: () => localStorage,
    }
  )
)
