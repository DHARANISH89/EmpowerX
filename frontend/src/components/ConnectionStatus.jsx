import React from 'react'
import { Wifi, WifiOff, RefreshCw } from 'lucide-react'

export const ConnectionStatus = ({ isConnected, error }) => {
  if (isConnected) {
    return (
      <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-sm font-medium">
        <Wifi className="h-4 w-4 animate-pulse" />
        <span>Connected</span>
      </div>
    )
  }

  if (error) {
    return (
      <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-rose-500/10 text-rose-400 border border-rose-500/20 text-sm font-medium">
        <WifiOff className="h-4 w-4" />
        <span>Disconnected</span>
      </div>
    )
  }

  return (
    <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-amber-500/10 text-amber-400 border border-amber-500/20 text-sm font-medium">
      <RefreshCw className="h-4 w-4 animate-spin" />
      <span>Reconnecting...</span>
    </div>
  )
}
export default ConnectionStatus
