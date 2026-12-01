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

export type ProfilePdfTheme = 'dark' | 'light'

export interface ExportProfilePdfOptions extends BuildFinancialProfileOptions {
  fileName?: string
  theme?: ProfilePdfTheme
}

interface TableColumn<T> {
  header: string
  width: number
  align?: Align
  value: (row: T) => string
  color?: (row: T) => Rgb
}

interface PdfThemeColors {
  pageBg: Rgb
  navy: Rgb
  ink: Rgb
  muted: Rgb
  primary: Rgb
  surface: Rgb
  rowAlt: Rgb
  line: Rgb
  white: Rgb
}

const PAGE_WIDTH = 210
const PAGE_HEIGHT = 297
const MARGIN = 16
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2
const BOTTOM_LIMIT = PAGE_HEIGHT - 26

const DARK_THEME: PdfThemeColors = {
  pageBg: [11, 18, 32],
  navy: [17, 24, 39],
  ink: [241, 245, 249],
  muted: [148, 163, 184],
  primary: [129, 140, 248],
  surface: [30, 41, 59],
  rowAlt: [22, 32, 51],
  line: [51, 65, 85],
  white: [255, 255, 255],
}

const LIGHT_THEME: PdfThemeColors = {
  pageBg: [248, 250, 252],
  navy: [30, 41, 59],
  ink: [15, 23, 42],
  muted: [71, 85, 105],
  primary: [79, 70, 229],
  surface: [255, 255, 255],
  rowAlt: [241, 245, 249],
  line: [203, 213, 225],
  white: [255, 255, 255],
}

let C: PdfThemeColors = DARK_THEME

function setFill(doc: jsPDF, color: Rgb): void {
  doc.setFillColor(color[0], color[1], color[2])
}

function setStroke(doc: jsPDF, color: Rgb): void {
  doc.setDrawColor(color[0], color[1], color[2])
}

function setText(doc: jsPDF, color: Rgb): void {
  doc.setTextColor(color[0], color[1], color[2])
}

function drawPageBackground(doc: jsPDF): void {
  setFill(doc, C.pageBg)
  doc.rect(0, 0, PAGE_WIDTH, PAGE_HEIGHT, 'F')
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
  if (!Number.isFinite(value)) return C.primary
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255]
}

function drawAnnualIncomeHero(doc: jsPDF, report: FinancialProfileReport, y: number): number {
  const height = 18
  setFill(doc, C.surface)
  setStroke(doc, C.line)
  doc.roundedRect(MARGIN, y, CONTENT_WIDTH, height, 4, 4, 'FD')
  setFill(doc, C.primary)
  doc.roundedRect(MARGIN, y, 4, height, 4, 4, 'F')
  doc.rect(MARGIN + 2, y, 2, height, 'F')

  setText(doc, C.muted)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(7.5)
  doc.text('ANNUAL INCOME SPENT', MARGIN + 10, y + 6.5)

  setText(doc, C.ink)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(10.5)
  const summaryLines = doc.splitTextToSize(report.annualIncomeSpent.summary, CONTENT_WIDTH - 16) as string[]
  doc.text(summaryLines[0] ?? report.annualIncomeSpent.summary, MARGIN + 10, y + 13.5)
  return y + height + 4
}

function drawPageHeader(doc: jsPDF, report: FinancialProfileReport, top = MARGIN): number {
  const height = 40
  setFill(doc, C.navy)
  doc.roundedRect(MARGIN, top, CONTENT_WIDTH, height, 5, 5, 'F')
  setFill(doc, C.primary)
  doc.rect(MARGIN, top + 5, 3, 30, 'F')

  setText(doc, C.white)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(21)
  doc.text('Finance ThinkDash', MARGIN + 12, top + 17)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(10)
  doc.text('Financial profile', MARGIN + 12, top + 27)
  doc.setFontSize(8)
  doc.setTextColor(203, 213, 225)
  doc.text(`Generated ${report.generatedAt}`, MARGIN + 12, top + 35)
  doc.text(`Currency: ${report.currency}`, PAGE_WIDTH - MARGIN - 12, top + 17, {
    align: 'right',
  })
  if (report.versionLabel) {
    doc.text(report.versionLabel, PAGE_WIDTH - MARGIN - 12, top + 27, { align: 'right' })
  }
  return top + height
}

function drawSectionTitle(doc: jsPDF, title: string, subtitle: string, y: number): number {
  setText(doc, C.ink)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(12)
  doc.text(title, MARGIN, y)
  if (subtitle) {
    setText(doc, C.muted)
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
  const gap = 4
  const cardWidth = (CONTENT_WIDTH - gap) / 2
  const cardHeight = 20

  stats.forEach((stat, index) => {
    const column = index % 2
    const row = Math.floor(index / 2)
    const x = MARGIN + column * (cardWidth + gap)
    const cardY = y + row * (cardHeight + gap)

    setFill(doc, C.surface)
    setStroke(doc, C.line)
    doc.roundedRect(x, cardY, cardWidth, cardHeight, 3, 3, 'FD')
    setFill(doc, C.primary)
    doc.circle(x + 6, cardY + 6.5, 1.5, 'F')

    setText(doc, C.muted)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(7.5)
    doc.text(stat.label, x + 11, cardY + 8)
    setText(doc, C.ink)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(11)
    doc.text(stat.value, x + 6, cardY + 16)
  })

  return y + Math.ceil(stats.length / 2) * (cardHeight + gap)
}

function drawCompactMetrics(doc: jsPDF, metrics: Array<{ label: string; value: string }>, y: number): number {
  if (metrics.length === 0) return y
  const gap = 3
  const cardWidth = (CONTENT_WIDTH - gap * (metrics.length - 1)) / metrics.length
  const cardHeight = 16

  metrics.forEach((metric, index) => {
    const x = MARGIN + index * (cardWidth + gap)
    setFill(doc, C.surface)
    setStroke(doc, C.line)
    doc.roundedRect(x, y, cardWidth, cardHeight, 2, 2, 'FD')

    setText(doc, C.muted)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(6.5)
    const labelLines = doc.splitTextToSize(metric.label, cardWidth - 4) as string[]
    doc.text(labelLines.slice(0, 2), x + 2, y + 4.5)

    setText(doc, C.ink)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(8.5)
    const valueLines = doc.splitTextToSize(metric.value, cardWidth - 4) as string[]
    doc.text(valueLines[0] ?? metric.value, x + 2, y + 13)
  })

  return y + cardHeight + 4
}

function ensureRoom(doc: jsPDF, needed: number, y: number, report: FinancialProfileReport): number {
  if (y + needed <= BOTTOM_LIMIT) return y
  doc.addPage()
  drawPageBackground(doc)
  const headerBottom = drawPageHeader(doc, report, MARGIN)
  return headerBottom + 10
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

  setText(doc, C.ink)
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
  left = MARGIN,
): number {
  let y = ensureRoom(doc, 30, startY, report)
  if (title) {
    y = drawSectionTitle(doc, title, subtitle, y) + 2
  }

  const tableWidth = columns.reduce((total, column) => total + column.width, 0)
  const headerHeight = 9
  setFill(doc, C.primary)
  doc.roundedRect(left, y, tableWidth, headerHeight, 2, 2, 'F')

  let columnX = left
  setText(doc, C.white)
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
    setFill(doc, rowIndex % 2 === 0 ? C.surface : C.rowAlt)
    doc.rect(left, y, tableWidth, rowHeight, 'F')

    let cellX = left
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
    setStroke(doc, C.line)
    doc.line(left, y + rowHeight, left + tableWidth, y + rowHeight)
    y += rowHeight
  })

  if (rows.length === 0) {
    y = ensureRoom(doc, 9, y, report)
    setText(doc, C.muted)
    doc.setFont('helvetica', 'italic')
    doc.setFontSize(8)
    doc.text('Nothing saved here yet.', left + 3, y + 6)
    y += 9
  }

  return y + 8
}

function drawSpendingPieChart(
  doc: jsPDF,
  report: FinancialProfileReport,
  startY: number,
  ensure = true,
): number {
  const rows = report.spendingRows.filter((row) => row.monthlyValue > 0)
  if (rows.length === 0) return startY

  const chartSize = 46
  const chartHeight = chartSize + 4
  let y = ensure ? ensureRoom(doc, chartHeight, startY, report) : startY
  const chartX = MARGIN + (CONTENT_WIDTH - chartSize) / 2

  if (typeof document !== 'undefined') {
    const canvas = document.createElement('canvas')
    const scale = 8
    canvas.width = chartSize * scale
    canvas.height = chartSize * scale
    const ctx = canvas.getContext('2d')
    if (ctx) {
      const total = rows.reduce((sum, row) => sum + row.monthlyValue, 0)
      const cx = canvas.width / 2
      const cy = canvas.height / 2
      const radius = (canvas.width / 2) - 4 * scale
      let startAngle = -Math.PI / 2

      ctx.clearRect(0, 0, canvas.width, canvas.height)
      const slices: Array<{ startAngle: number; endAngle: number }> = []
      for (const row of rows) {
        const slice = total > 0 ? (row.monthlyValue / total) * Math.PI * 2 : 0
        const endAngle = startAngle + slice
        slices.push({ startAngle, endAngle })
        ctx.beginPath()
        ctx.moveTo(cx, cy)
        ctx.arc(cx, cy, radius, startAngle, endAngle)
        ctx.closePath()
        ctx.fillStyle = row.color
        ctx.fill()
        startAngle = endAngle
      }

      if (slices.length > 1) {
        ctx.save()
        ctx.globalCompositeOperation = 'destination-out'
        ctx.strokeStyle = 'rgba(0, 0, 0, 1)'
        ctx.lineWidth = 1.5 * scale
        ctx.lineCap = 'round'
        for (const slice of slices) {
          ctx.beginPath()
          ctx.moveTo(cx, cy)
          ctx.lineTo(
            cx + Math.cos(slice.startAngle) * radius,
            cy + Math.sin(slice.startAngle) * radius,
          )
          ctx.stroke()
        }
        ctx.restore()
      }

      const dataUrl = canvas.toDataURL('image/png')
      doc.addImage(dataUrl, 'PNG', chartX, y, chartSize, chartSize)
    }
  }

  return y + chartHeight
}

function drawSpendingBreakdowns(
  doc: jsPDF,
  report: FinancialProfileReport,
  startY: number,
  ensure = true,
): number {
  const rows = report.spendingRows
  const gap = 6
  const tableWidth = (CONTENT_WIDTH - gap) / 2
  const columns = {
    name: 36,
    amount: 28,
    share: tableWidth - 36 - 28,
  }
  const labelHeight = 6
  const headerHeight = 8
  const rowHeight = 8
  const blockHeight = labelHeight + headerHeight + Math.max(rows.length, 1) * rowHeight + 4
  let y = ensure ? ensureRoom(doc, blockHeight, startY, report) : startY

  const drawBreakdown = (left: number, label: string, amountValue: (row: FinancialProfileReport['spendingRows'][number]) => string) => {
    setText(doc, C.muted)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(7.5)
    doc.text(label, left, y + 4.5)

    const tableY = y + labelHeight
    setFill(doc, C.primary)
    doc.roundedRect(left, tableY, tableWidth, headerHeight, 2, 2, 'F')
    setText(doc, C.white)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(7.5)
    doc.text('Category', left + 3, tableY + 5.5)
    doc.text('Amount', left + columns.name + columns.amount - 3, tableY + 5.5, { align: 'right' })
    doc.text('Share', left + tableWidth - 3, tableY + 5.5, { align: 'right' })

    let rowY = tableY + headerHeight
    rows.forEach((row, rowIndex) => {
      setFill(doc, rowIndex % 2 === 0 ? C.surface : C.rowAlt)
      doc.rect(left, rowY, tableWidth, rowHeight, 'F')
      drawCell(doc, row.name, left, rowY, columns.name, rowHeight, 'left', colorFromHex(row.color))
      drawCell(doc, amountValue(row), left + columns.name, rowY, columns.amount, rowHeight, 'right')
      drawCell(doc, row.percentage, left + columns.name + columns.amount, rowY, columns.share, rowHeight, 'right')
      setStroke(doc, C.line)
      doc.line(left, rowY + rowHeight, left + tableWidth, rowY + rowHeight)
      rowY += rowHeight
    })

    if (rows.length === 0) {
      setText(doc, C.muted)
      doc.setFont('helvetica', 'italic')
      doc.setFontSize(8)
      doc.text('Nothing saved here yet.', left + 3, rowY + 6)
    }
  }

  drawBreakdown(MARGIN, 'Monthly', (row) => row.monthly)
  drawBreakdown(MARGIN + tableWidth + gap, 'Annual', (row) => row.annual)

  return y + blockHeight
}

function drawNotes(doc: jsPDF, report: FinancialProfileReport, startY: number): number {
  const y = ensureRoom(doc, 26, startY, report)
  setFill(doc, C.surface)
  setStroke(doc, C.line)
  doc.roundedRect(MARGIN, y, CONTENT_WIDTH, 24, 3, 3, 'FD')

  setText(doc, C.ink)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(9)
  doc.text('How these numbers are calculated', MARGIN + 6, y + 7)
  setText(doc, C.muted)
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
    setStroke(doc, C.line)
    doc.line(MARGIN, PAGE_HEIGHT - 17, PAGE_WIDTH - MARGIN, PAGE_HEIGHT - 17)
    setText(doc, C.muted)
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
  C = options.theme === 'light' ? LIGHT_THEME : DARK_THEME
  const report = buildFinancialProfile(data, options)
  const doc = new PdfDocument({ unit: 'mm', format: 'a4' })
  doc.setProperties({
    title: 'Finance ThinkDash Financial Profile',
    subject: 'Local financial profile export',
    creator: 'Finance ThinkDash',
  })
  drawPageBackground(doc)
  let y = drawPageHeader(doc, report, MARGIN) + 8
  y = drawAnnualIncomeHero(doc, report, y) + 10
  y = drawStatCards(doc, report.stats, y) + 4
  y = ensureRoom(doc, 20, y, report)
  y = drawCompactMetrics(doc, report.incomeSnapshotMetrics, y) + 4
  const spendingRowsCount = Math.max(report.spendingRows.length, 1)
  const hasSpendingChart = report.spendingRows.some((row) => row.monthlyValue > 0)
  const spendingBlockHeight = 16 + (hasSpendingChart ? 50 : 0) + (20 + spendingRowsCount * 8) + 2
  y = ensureRoom(doc, spendingBlockHeight, y, report)
  y = drawSectionTitle(doc, 'Spending overview', 'Monthly and annualized amounts by category.', y) + 2
  y = drawSpendingPieChart(doc, report, y, false)
  y = drawSpendingBreakdowns(doc, report, y, false)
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
