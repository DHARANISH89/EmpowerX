import React from 'react'

export const ConfidenceBadge = ({ confidence }) => {
  if (confidence === undefined || confidence === null) return null

  // Ensure value is a percentage or fraction
  const pct = confidence <= 1 ? confidence * 100 : confidence
  const fraction = confidence <= 1 ? confidence : confidence / 100

  let colorClass = ''
  let label = ''

  if (fraction >= 0.8) {
    colorClass = 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/25 glow-emerald'
    label = 'High'
  } else if (fraction >= 0.6) {
    colorClass = 'bg-amber-500/10 text-amber-400 border border-amber-500/25 glow-amber'
    label = 'Medium'
  } else {
    colorClass = 'bg-rose-500/10 text-rose-400 border border-rose-500/25 glow-rose'
    label = 'Low'
  }

  return (
    <div className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold tracking-wide backdrop-blur-sm transition-all duration-300 ${colorClass}`}>
      <span className="h-1.5 w-1.5 rounded-full bg-current animate-pulse"></span>
      <span>{pct.toFixed(0)}% Confidence ({label})</span>
    </div>
  )
}
export default ConfidenceBadge
