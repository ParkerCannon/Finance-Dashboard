import { formatCurrency } from '../lib/formatters'
import { formatDate } from '../lib/formatters'
import type { SavingsMilestone } from '../types/finance'

interface SavingsTimelineProps {
  milestones: SavingsMilestone[]
}

export function SavingsTimeline({ milestones }: SavingsTimelineProps) {
  if (milestones.length === 0) {
    return <p className="empty-state">Add a target and contribution to see a savings timeline.</p>
  }

  const reached = Math.max(...milestones.map((milestone) => milestone.percent))

  return (
    <div className="savings-timeline">
      <div className="savings-progress-track">
        <div className="savings-progress-fill" style={{ width: `${Math.min(100, reached)}%` }} />
        {milestones.map((milestone) => (
          <div
            className="savings-milestone"
            key={milestone.id}
            style={{ left: `${milestone.percent}%` }}
            title={`${milestone.label}: ${formatCurrency(milestone.balance)} on ${formatDate(milestone.date)}`}
          >
            <span className="savings-milestone-dot" />
            <span className="savings-milestone-label">{milestone.label}</span>
          </div>
        ))}
      </div>
      <div className="savings-milestone-list">
        {milestones.map((milestone) => (
          <div key={milestone.id}>
            <strong>{milestone.label}</strong>
            <span>{formatCurrency(milestone.balance)}</span>
            <small>{formatDate(milestone.date)}</small>
          </div>
        ))}
      </div>
    </div>
  )
}
