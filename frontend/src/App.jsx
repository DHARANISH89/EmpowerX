import { useEffect } from 'react'
import { BrowserRouter, Routes, Route, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useAuthStore } from './store/authStore'
import Dashboard from './pages/Dashboard'
import DiscoverMe from './pages/DiscoverMe'
import SpeechToText from './pages/SpeechToText'
import History from './pages/History'
import Settings from './pages/Settings'
import Login from './pages/Login'
import Register from './pages/Register'

const isTokenExpired = (token) => {
  if (!token) return true

  try {
    const parts = token.split('.')
    if (parts.length < 2) return true

    const base64Payload = parts[1].replace(/-/g, '+').replace(/_/g, '/')
    const paddedPayload = base64Payload.padEnd(Math.ceil(base64Payload.length / 4) * 4, '=')
    const payload = JSON.parse(atob(paddedPayload))

    return typeof payload.exp === 'number' ? payload.exp * 1000 <= Date.now() : false
  } catch {
    return true
  }
}

const PublicRoute = ({ children }) => {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated)
  const accessToken = useAuthStore((state) => state.accessToken)
  const isSessionActive = isAuthenticated && accessToken && !isTokenExpired(accessToken)

  return isSessionActive ? <Navigate to="/" replace /> : children
}

// Higher-order component to restrict access to authenticated sessions
const ProtectedRoute = ({ children }) => {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated)
  const accessToken = useAuthStore((state) => state.accessToken)
  const isSessionActive = isAuthenticated && accessToken && !isTokenExpired(accessToken)

  return isSessionActive ? children : <Navigate to="/login" replace />
}

const SessionGuard = () => {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated)
  const accessToken = useAuthStore((state) => state.accessToken)
  const sessionTimeoutMs = useAuthStore((state) => state.sessionTimeoutMs)
  const lastActivityAt = useAuthStore((state) => state.lastActivityAt)
  const clearAuth = useAuthStore((state) => state.clearAuth)
  const touchSession = useAuthStore((state) => state.touchSession)
  const location = useLocation()
  const navigate = useNavigate()

  useEffect(() => {
    if (!isAuthenticated || !accessToken) return

    if (isTokenExpired(accessToken)) {
      clearAuth()
      if (location.pathname !== '/login') {
        navigate('/login', { replace: true })
      }
      return
    }

    const timeoutFromLastActivity = Math.max((lastActivityAt ?? Date.now()) + sessionTimeoutMs - Date.now(), 1000)
    const timeoutId = window.setTimeout(() => {
      clearAuth()
      navigate('/login', { replace: true })
    }, timeoutFromLastActivity)

    const handleActivity = () => {
      touchSession()
    }

    const activityEvents = ['mousemove', 'keydown', 'click', 'scroll', 'touchstart', 'mousedown']
    activityEvents.forEach((eventName) => {
      window.addEventListener(eventName, handleActivity, { passive: true })
    })

    return () => {
      window.clearTimeout(timeoutId)
      activityEvents.forEach((eventName) => {
        window.removeEventListener(eventName, handleActivity)
      })
    }
  }, [accessToken, clearAuth, isAuthenticated, lastActivityAt, location.pathname, navigate, sessionTimeoutMs, touchSession])

  return null
}

function App() {
  return (
    <BrowserRouter>
      <SessionGuard />
      <Routes>
        {/* Public authentication screens */}
        <Route path="/login" element={<PublicRoute><Login /></PublicRoute>} />
        <Route path="/register" element={<PublicRoute><Register /></PublicRoute>} />

        {/* Protected dashboard views */}
        <Route
          path="/"
          element={
            <ProtectedRoute>
              <Dashboard />
            </ProtectedRoute>
          }
        />

        <Route
          path="/discover"
          element={
            <ProtectedRoute>
              <DiscoverMe />
            </ProtectedRoute>
          }
        />

        <Route
          path="/speech"
          element={
            <ProtectedRoute>
              <SpeechToText />
            </ProtectedRoute>
          }
        />

        <Route
          path="/history"
          element={
            <ProtectedRoute>
              <History />
            </ProtectedRoute>
          }
        />

        <Route
          path="/settings"
          element={
            <ProtectedRoute>
              <Settings />
            </ProtectedRoute>
          }
        />

        {/* Catch-all redirect to Dashboard home */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}

export default App
