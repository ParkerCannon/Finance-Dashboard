import { useState } from 'react'
import type { AmortizationRow } from '../types/finance'
import { formatCurrency } from '../lib/formatters'

interface AmortizationTableProps {
  rows: AmortizationRow[]
}

const PAGE_SIZE = 12

export function AmortizationTable({ rows }: AmortizationTableProps) {
  const [page, setPage] = useState(0)
  const pageCount = Math.max(1, Math.ceil(rows.length / PAGE_SIZE))
  const safePage = Math.min(page, pageCount - 1)
  const visibleRows = rows.slice(safePage * PAGE_SIZE, (safePage + 1) * PAGE_SIZE)

  if (rows.length === 0) {
    return <p className="empty-state">Enter valid loan details to see an amortization schedule.</p>
  }

  return (
    <div>
      <div className="table-wrap">
        <table className="data-table compact">
          <thead>
            <tr>
              <th>#</th>
              <th>Payment</th>
              <th>Interest</th>
              <th>Principal</th>
              <th>Balance</th>
            </tr>
          </thead>
          <tbody>
            {visibleRows.map((row) => (
              <tr key={row.period}>
                <td>{row.period}</td>
                <td>{formatCurrency(row.payment)}</td>
                <td>{formatCurrency(row.interest)}</td>
                <td>{formatCurrency(row.principal)}</td>
                <td>{formatCurrency(row.balance)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="pagination">
        <button
          className="button secondary small"
          type="button"
          disabled={safePage === 0}
          onClick={() => setPage(safePage - 1)}
        >
          Previous
        </button>
        <span>
          Page {safePage + 1} of {pageCount}
        </span>
        <button
          className="button secondary small"
          type="button"
          disabled={safePage >= pageCount - 1}
          onClick={() => setPage(safePage + 1)}
        >
          Next
        </button>
      </div>
    </div>
  )
}
