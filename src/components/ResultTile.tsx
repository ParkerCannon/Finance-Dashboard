interface ResultTileProps {
  label: string
  value: string
  emphasis?: boolean
}

export function ResultTile({ label, value, emphasis = false }: ResultTileProps) {
  return (
    <div className={`result-tile${emphasis ? ' emphasis' : ''}`}>
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  )
}
