import { addDaysToDateInput, parseDateInput } from './inputParsing'

export const MATH_INPUT_TITLE = 'Type math such as 100+50 and press Enter to calculate.'

interface MathToken {
  type: 'number' | 'operator'
  value: number | string
}

const TOKEN_PATTERN = /(\d+(?:\.\d+)?|\.\d+|[()+\-*/^%])/y
const DATE_PATTERNS = [/^\d{4}-\d{1,2}-\d{1,2}$/, /^\d{1,2}\/\d{1,2}\/\d{4}$/]
const DATE_WITH_OFFSET_PATTERN =
  /^(\d{4}-\d{1,2}-\d{1,2}|\d{1,2}\/\d{1,2}\/\d{4})\s*([+-])\s*(.+)$/
const OPERATORS = new Set(['+', '-', '*', '/', '^', '%'])

export function looksLikeMathExpression(raw: string): boolean {
  const trimmed = raw.trim()
  if (!trimmed || trimmed.length > 200 || /[A-Za-z]/.test(trimmed)) return false
  return /\d/.test(trimmed) && /[()+\-*/^%]/.test(trimmed.replace(/,/g, ''))
}

function tokenize(raw: string): MathToken[] | null {
  const compact = raw.replace(/[$,\s]/g, '')
  const tokens: MathToken[] = []
  let index = 0

  while (index < compact.length) {
    TOKEN_PATTERN.lastIndex = index
    const match = TOKEN_PATTERN.exec(compact)
    if (!match) return null

    const value = match[1]
    const isNumber = /^\d/.test(value) || value.startsWith('.')
    tokens.push({
      type: isNumber ? 'number' : 'operator',
      value: isNumber ? Number(value) : value,
    })
    index = TOKEN_PATTERN.lastIndex
  }

  return tokens.length > 0 ? tokens : null
}

class ExpressionParser {
  private index = 0
  private readonly tokens: MathToken[]

  constructor(tokens: MathToken[]) {
    this.tokens = tokens
  }

  parse(): number | null {
    const value = this.expression()
    if (value === null || this.index !== this.tokens.length) return null
    return Number.isFinite(value) ? value : null
  }

  private peek(): string | null {
    const token = this.tokens[this.index]
    return token?.type === 'operator' ? (token.value as string) : null
  }

  private consumeOperator(expected?: string): string | null {
    const operator = this.peek()
    if (operator === null || (expected !== undefined && operator !== expected)) return null
    this.index += 1
    return operator
  }

  private expression(): number | null {
    let left = this.term()
    if (left === null) return null

    while (this.peek() === '+' || this.peek() === '-') {
      const operator = this.consumeOperator()
      if (operator === null) return null
      const right = this.term()
      if (right === null) return null
      left = operator === '+' ? left + right : left - right
    }

    return left
  }

  private term(): number | null {
    let left = this.factor()
    if (left === null) return null

    while (this.peek() === '*' || this.peek() === '/') {
      const operator = this.consumeOperator()
      if (operator === null) return null
      const right = this.factor()
      if (right === null || (operator === '/' && right === 0)) return null
      left = operator === '*' ? left * right : left / right
    }

    return left
  }

  private factor(): number | null {
    const left = this.unary()
    if (left === null) return null

    if (this.peek() === '^') {
      this.consumeOperator('^')
      const right = this.factor()
      if (right === null) return null
      return Math.pow(left, right)
    }

    return left
  }

  private unary(): number | null {
    const operator = this.peek()
    if (operator === '+' || operator === '-') {
      this.consumeOperator()
      const value = this.unary()
      if (value === null) return null
      return operator === '-' ? -value : value
    }

    return this.primary()
  }

  private primary(): number | null {
    const token = this.tokens[this.index]
    if (!token) return null

    if (token.type === 'number') {
      this.index += 1
      let value = token.value as number
      while (this.peek() === '%') {
        this.consumeOperator('%')
        value /= 100
      }
      return value
    }

    if (token.value === '(') {
      this.index += 1
      const value = this.expression()
      if (value === null || this.consumeOperator(')') === null) return null
      let result = value
      while (this.peek() === '%') {
        this.consumeOperator('%')
        result /= 100
      }
      return result
    }

    return null
  }
}

export function evaluateMathExpression(raw: string): number | null {
  const trimmed = raw.trim()
  if (trimmed.length === 0 || trimmed.length > 200) return null

  const compact = trimmed.replace(/[$,\s]/g, '')
  if (DATE_PATTERNS.some((pattern) => pattern.test(trimmed) || pattern.test(compact))) return null

  const tokens = tokenize(trimmed)
  if (!tokens) return null
  if (!tokens.some((token) => token.type === 'operator' && OPERATORS.has(token.value as string))) {
    return null
  }

  return new ExpressionParser(tokens).parse()
}

function parseIntegerExpression(raw: string): number | null {
  const trimmed = raw.trim()
  if (/^[+-]?\d+$/.test(trimmed)) {
    const parsed = Number(trimmed)
    return Number.isSafeInteger(parsed) ? parsed : null
  }
  return evaluateMathExpression(trimmed)
}

export function evaluateDateMathExpression(raw: string, baseDate: string): string | null {
  const trimmed = raw.trim()
  if (!trimmed) return null

  const directDate = parseDateInput(trimmed)
  if (directDate) return directDate

  const dateOffsetMatch = DATE_WITH_OFFSET_PATTERN.exec(trimmed)
  if (dateOffsetMatch) {
    const date = parseDateInput(dateOffsetMatch[1])
    if (!date) return null
    const amount = parseIntegerExpression(dateOffsetMatch[3])
    if (amount === null || !Number.isInteger(amount)) return null
    return addDaysToDateInput(date, dateOffsetMatch[2] === '+' ? amount : -amount)
  }

  const offset = evaluateMathExpression(trimmed)
  if (offset === null || !Number.isInteger(offset)) return null
  return addDaysToDateInput(baseDate, offset)
}
