import type { FinanceData } from '../types/finance'
import { normalizeData } from './storage'

export function backupFileName(date = new Date()): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `finance-dashboard-backup-${year}-${month}-${day}.json`
}

export function exportData(data: FinanceData): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = backupFileName()
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  URL.revokeObjectURL(url)
}

export async function parseImportedData(text: string): Promise<FinanceData> {
  const parsed: unknown = JSON.parse(text)
  return normalizeData(parsed)
}
