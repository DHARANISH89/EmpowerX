import { useEffect, useRef, useState, useCallback } from 'react'
import { useAuthStore } from '../store/authStore'

export const useWebSocket = (onMessageCallback) => {
  const [isConnected, setIsConnected] = useState(false)
  const [error, setError] = useState(null)
  const socketRef = useRef(null)
  const reconnectTimeoutRef = useRef(null)
  const reconnectAttemptsRef = useRef(0)
  
  const accessToken = useAuthStore((state) => state.accessToken)

  const connect = useCallback(() => {
    if (!accessToken) {
      setError('No access token available for WebSocket')
      return
    }

    // Clean up existing connection
    if (socketRef.current) {
      socketRef.current.close()
    }

    const wsProtocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
    // Base URL support
    const apiHost = import.meta.env.VITE_API_WS_URL || 'localhost:8000'
    const wsUrl = `${wsProtocol}//${apiHost}/api/v1/ws/translation?token=${accessToken}`

    console.log('Connecting to WebSocket:', `${wsProtocol}//${apiHost}/api/v1/ws/translation?token=***`)
    
    const ws = new WebSocket(wsUrl)
    socketRef.current = ws

    ws.onopen = () => {
      console.log('WebSocket connection established')
      setIsConnected(true)
      setError(null)
      reconnectAttemptsRef.current = 0 // Reset reconnect attempts
    }

    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data)
        if (onMessageCallback) {
          onMessageCallback(data)
        }
      } catch (err) {
        console.error('Error parsing WebSocket message:', err)
      }
    }

    ws.onclose = (event) => {
      setIsConnected(false)
      console.log(`WebSocket connection closed: code=${event.code}, reason=${event.reason}`)
      
      // Don't reconnect if it was a clean close by client
      if (event.code !== 1000 && event.code !== 1001) {
        attemptReconnect()
      }
    }

    ws.onerror = (err) => {
      console.error('WebSocket error:', err)
      setError('WebSocket connection error')
    }
  }, [accessToken, onMessageCallback])

  const attemptReconnect = useCallback(() => {
    // Prevent multiple reconnect loops
    if (reconnectTimeoutRef.current) {
      clearTimeout(reconnectTimeoutRef.current)
    }

    const attempts = reconnectAttemptsRef.current
    // Exponential backoff: 1s, 2s, 4s, 8s, up to 30s
    const delay = Math.min(1000 * Math.pow(2, attempts), 30000)
    
    console.log(`Attempting reconnect in ${delay / 1000}s (Attempt ${attempts + 1})`)
    
    reconnectTimeoutRef.current = setTimeout(() => {
      reconnectAttemptsRef.current += 1
      connect()
    }, delay)
  }, [connect])

  const sendMessage = useCallback((message) => {
    if (socketRef.current && socketRef.current.readyState === WebSocket.OPEN) {
      socketRef.current.send(JSON.stringify(message))
      return true
    }
    console.warn('WebSocket is not open. Message not sent.')
    return false
  }, [])

  useEffect(() => {
    connect()

    return () => {
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current)
      }
      if (socketRef.current) {
        socketRef.current.close(1000, 'Component unmounted')
      }
    }
  }, [connect])

  return {
    isConnected,
    error,
    sendMessage,
  }
}
