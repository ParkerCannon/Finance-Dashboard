import type { ReactNode } from 'react'

interface SummaryCardProps {
  label: string
  value: string
  detail?: string
  tone?: 'default' | 'positive' | 'negative' | 'accent'
  icon?: ReactNode
}

export function SummaryCard({ label, value, detail, tone = 'default', icon }: SummaryCardProps) {
  return (
    <section className={`summary-card ${tone}`}>
      <div className="summary-card-top">
        <span className="summary-label">{label}</span>
        {icon ? <span className="summary-icon">{icon}</span> : null}
      </div>
      <strong className="summary-value">{value}</strong>
      {detail ? <span className="summary-detail">{detail}</span> : null}
    </section>
  )
}
