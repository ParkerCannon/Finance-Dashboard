import type { jsPDF } from 'jspdf'
import type { FinanceData } from '../types/finance'
import {
  buildFinancialProfile,
  profilePdfFileName,
  type BuildFinancialProfileOptions,
  type FinancialProfileReport,
  type ProfileDetailRow,
} from './financialProfile'

type Rgb = [number, number, number]
type Align = 'left' | 'right'

export interface ExportProfilePdfOptions extends BuildFinancialProfileOptions {
  fileName?: string
}

interface TableColumn<T> {
  header: string
  width: number
  align?: Align
  value: (row: T) => string
  color?: (row: T) => Rgb
}

const PAGE_WIDTH = 210
const PAGE_HEIGHT = 297
const MARGIN = 16
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2
const BOTTOM_LIMIT = PAGE_HEIGHT - 26

const NAVY: Rgb = [15, 23, 42]
const INK: Rgb = [30, 41, 59]
const MUTED: Rgb = [100, 116, 139]
const PRIMARY: Rgb = [99, 102, 241]
const SURFACE: Rgb = [241, 245, 249]
const LINE: Rgb = [226, 232, 240]
const WHITE: Rgb = [255, 255, 255]

function setFill(doc: jsPDF, color: Rgb): void {
  doc.setFillColor(color[0], color[1], color[2])
}

function setStroke(doc: jsPDF, color: Rgb): void {
  doc.setDrawColor(color[0], color[1], color[2])
}

function setText(doc: jsPDF, color: Rgb): void {
  doc.setTextColor(color[0], color[1], color[2])
}

function colorFromHex(hex: string): Rgb {
  const clean = hex.replace('#', '')
  const normalized =
    clean.length === 3
      ? clean
          .split('')
          .map((character) => `${character}${character}`)
          .join('')
      : clean
  const value = Number.parseInt(normalized.slice(0, 6), 16)
  if (!Number.isFinite(value)) return PRIMARY
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255]
}

function drawPageHeader(doc: jsPDF, report: FinancialProfileReport): void {
  setFill(doc, NAVY)
  doc.roundedRect(MARGIN, MARGIN, CONTENT_WIDTH, 40, 5, 5, 'F')
  setFill(doc, PRIMARY)
  doc.rect(MARGIN, MARGIN + 5, 3, 30, 'F')

  setText(doc, WHITE)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(21)
  doc.text('Finance ThinkDash', MARGIN + 12, MARGIN + 17)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(10)
  doc.text('Financial profile', MARGIN + 12, MARGIN + 27)
  doc.setFontSize(8)
  doc.setTextColor(203, 213, 225)
  doc.text(`Generated ${report.generatedAt}`, MARGIN + 12, MARGIN + 35)
  doc.text(`Currency: ${report.currency}`, PAGE_WIDTH - MARGIN - 12, MARGIN + 17, {
    align: 'right',
  })
  if (report.versionLabel) {
    doc.text(report.versionLabel, PAGE_WIDTH - MARGIN - 12, MARGIN + 27, { align: 'right' })
  }
}

function drawSectionTitle(doc: jsPDF, title: string, subtitle: string, y: number): number {
  setText(doc, INK)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(12)
  doc.text(title, MARGIN, y)
  if (subtitle) {
    setText(doc, MUTED)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8)
    doc.text(subtitle, MARGIN, y + 6)
  }
  return y + (subtitle ? 14 : 9)
}

function drawStatCards(
  doc: jsPDF,
  stats: FinancialProfileReport['stats'],
  y: number,
): number {
  const gap = 6
  const cardWidth = (CONTENT_WIDTH - gap) / 2
  const cardHeight = 23

  stats.forEach((stat, index) => {
    const column = index % 2
    const row = Math.floor(index / 2)
    const x = MARGIN + column * (cardWidth + gap)
    const cardY = y + row * (cardHeight + gap)

    setFill(doc, SURFACE)
    setStroke(doc, LINE)
    doc.roundedRect(x, cardY, cardWidth, cardHeight, 3, 3, 'FD')
    setFill(doc, PRIMARY)
    doc.circle(x + 6, cardY + 7, 1.6, 'F')

    setText(doc, MUTED)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8)
    doc.text(stat.label, x + 11, cardY + 9)
    setText(doc, INK)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(12)
    doc.text(stat.value, x + 6, cardY + 18)
  })

  return y + Math.ceil(stats.length / 2) * (cardHeight + gap)
}

function ensureRoom(doc: jsPDF, needed: number, y: number, report: FinancialProfileReport): number {
  if (y + needed <= BOTTOM_LIMIT) return y
  doc.addPage()
  drawPageHeader(doc, report)
  return MARGIN + 50
}

function drawCell(
  doc: jsPDF,
  value: string,
  x: number,
  y: number,
  width: number,
  rowHeight: number,
  align: Align,
  dotColor?: Rgb,
): void {
  const textX = dotColor ? x + 10 : x + 3
  const textWidth = width - (dotColor ? 13 : 6)
  const lines = doc.splitTextToSize(value, textWidth) as string[]
  const lineHeight = 4.2
  const startY = y + (rowHeight - lines.length * lineHeight) / 2 + lineHeight
  const textOptions = { align }

  if (dotColor) {
    setFill(doc, dotColor)
    doc.circle(x + 4, y + rowHeight / 2, 2, 'F')
  }

  setText(doc, INK)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8.5)
  lines.forEach((line, index) => {
    const positionX = align === 'right' ? x + width - 3 : textX
    doc.text(line, positionX, startY + index * lineHeight, textOptions)
  })
}

function drawTable<T>(
  doc: jsPDF,
  title: string,
  subtitle: string,
  columns: Array<TableColumn<T>>,
  rows: T[],
  startY: number,
  report: FinancialProfileReport,
): number {
  let y = ensureRoom(doc, 30, startY, report)
  y = drawSectionTitle(doc, title, subtitle, y) + 2

  const tableWidth = columns.reduce((total, column) => total + column.width, 0)
  const headerHeight = 9
  setFill(doc, PRIMARY)
  doc.roundedRect(MARGIN, y, tableWidth, headerHeight, 2, 2, 'F')

  let columnX = MARGIN
  setText(doc, WHITE)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(8)
  for (const column of columns) {
    doc.text(column.header, column.align === 'right' ? columnX + column.width - 3 : columnX + 3, y + 6, {
      align: column.align ?? 'left',
    })
    columnX += column.width
  }
  y += headerHeight

  rows.forEach((row, rowIndex) => {
    const rowHeight = 9
    y = ensureRoom(doc, rowHeight, y, report)
    if (rowIndex % 2 === 0) {
      setFill(doc, SURFACE)
      doc.rect(MARGIN, y, tableWidth, rowHeight, 'F')
    }

    let cellX = MARGIN
    for (const column of columns) {
      drawCell(
        doc,
        column.value(row),
        cellX,
        y,
        column.width,
        rowHeight,
        column.align ?? 'left',
        column.color?.(row),
      )
      cellX += column.width
    }
    setStroke(doc, LINE)
    doc.line(MARGIN, y + rowHeight, MARGIN + tableWidth, y + rowHeight)
    y += rowHeight
  })

  if (rows.length === 0) {
    y = ensureRoom(doc, 9, y, report)
    setText(doc, MUTED)
    doc.setFont('helvetica', 'italic')
    doc.setFontSize(8)
    doc.text('Nothing saved here yet.', MARGIN + 3, y + 6)
    y += 9
  }

  return y + 8
}

function drawNotes(doc: jsPDF, report: FinancialProfileReport, startY: number): number {
  const y = ensureRoom(doc, 26, startY, report)
  setFill(doc, SURFACE)
  setStroke(doc, LINE)
  doc.roundedRect(MARGIN, y, CONTENT_WIDTH, 24, 3, 3, 'FD')

  setText(doc, INK)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(9)
  doc.text('How these numbers are calculated', MARGIN + 6, y + 7)
  setText(doc, MUTED)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8)
  const lines = doc.splitTextToSize(
    'Expenses are normalized to monthly amounts using each expense frequency. Annual values are monthly amounts multiplied by 12. Percentages are shares of income after expenses. This profile was generated locally in your browser; no financial data was sent anywhere.',
    CONTENT_WIDTH - 12,
  ) as string[]
  lines.forEach((line, index) => doc.text(line, MARGIN + 6, y + 13 + index * 4))
  return y + 30
}

function drawFooters(doc: jsPDF): void {
  const pageCount = doc.getNumberOfPages()
  for (let page = 1; page <= pageCount; page += 1) {
    doc.setPage(page)
    setStroke(doc, LINE)
    doc.line(MARGIN, PAGE_HEIGHT - 17, PAGE_WIDTH - MARGIN, PAGE_HEIGHT - 17)
    setText(doc, MUTED)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(7.5)
    doc.text('Finance ThinkDash · local-only financial profile', MARGIN, PAGE_HEIGHT - 10)
    doc.text(`Page ${page} of ${pageCount}`, PAGE_WIDTH - MARGIN, PAGE_HEIGHT - 10, {
      align: 'right',
    })
  }
}

export async function buildProfilePdfDocument(
  data: FinanceData,
  options: ExportProfilePdfOptions = {},
): Promise<jsPDF> {
  const { jsPDF: PdfDocument } = await import('jspdf')
  const report = buildFinancialProfile(data, options)
  const doc = new PdfDocument({ unit: 'mm', format: 'a4' })
  doc.setProperties({
    title: 'Finance ThinkDash Financial Profile',
    subject: 'Local financial profile export',
    creator: 'Finance ThinkDash',
  })
  drawPageHeader(doc, report)

  let y = MARGIN + 50
  y = drawStatCards(doc, report.stats, y) + 10
  y = drawTable(
    doc,
    'Spending overview',
    'Monthly and annualized amounts by category.',
    [
      { header: 'Category', width: 66, value: (row) => row.name, color: (row) => colorFromHex(row.color) },
      { header: 'Monthly', width: 38, align: 'right', value: (row) => row.monthly },
      { header: 'Annual', width: 40, align: 'right', value: (row) => row.annual },
      { header: 'Share', width: 34, align: 'right', value: (row) => row.percentage },
    ],
    report.spendingRows,
    y,
    report,
  )
  y = drawTable(
    doc,
    'Emergency fund',
    'Targets use essential expenses and the income range you saved.',
    [
      { header: 'Assumption', width: 90, value: (row: ProfileDetailRow) => row.label },
      { header: 'Value', width: 88, align: 'right', value: (row: ProfileDetailRow) => row.value },
    ],
    report.emergencyRows,
    y,
    report,
  )
  y = drawTable(
    doc,
    'Savings goals',
    'Contributions come from your current surplus allocation.',
    [
      { header: 'Goal', width: 48, value: (row) => row.name },
      { header: 'Target', width: 32, align: 'right', value: (row) => row.target },
      { header: 'Saved', width: 32, align: 'right', value: (row) => row.saved },
      { header: 'Monthly', width: 34, align: 'right', value: (row) => row.contribution },
      { header: 'Progress', width: 32, align: 'right', value: (row) => row.progress },
    ],
    report.goalRows,
    y,
    report,
  )
  y = drawTable(
    doc,
    'Surplus allocation priorities',
    'Effective amounts after budget constraints.',
    [
      { header: 'Allocation', width: 78, value: (row) => row.name },
      { header: 'Priority', width: 20, align: 'right', value: (row) => String(row.priority) },
      { header: 'Percent', width: 32, align: 'right', value: (row) => row.percent },
      { header: 'Amount', width: 48, align: 'right', value: (row) => row.amount },
    ],
    report.allocationRows,
    y,
    report,
  )
  drawNotes(doc, report, y)
  drawFooters(doc)
  return doc
}

export async function exportProfilePdf(
  data: FinanceData,
  options: ExportProfilePdfOptions = {},
): Promise<void> {
  const doc = await buildProfilePdfDocument(data, options)
  doc.save(options.fileName ?? profilePdfFileName(options.generatedAt ?? new Date()))
}
