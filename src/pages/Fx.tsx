import { useEffect, useMemo, useState } from 'react'
import { NumberField } from '../components/NumberField'
import { ResultTile } from '../components/ResultTile'
import { useFinance } from '../hooks/useFinance'
import {
  FALLBACK_FIAT_CURRENCIES,
  fetchCurrencies,
  fetchRate,
  type FrankfurterCurrency,
  type FrankfurterRate,
} from '../lib/frankfurter'
import { formatCurrencyIn, formatNumber, normalizeCurrencyCode } from '../lib/formatters'

const rateFormatter = new Intl.NumberFormat('en-US', { maximumFractionDigits: 6 })

function formatRate(value: number): string {
  return rateFormatter.format(value)
}

function withSelectedCodes(
  currencies: FrankfurterCurrency[],
  codes: string[],
): FrankfurterCurrency[] {
  const byCode = new Map(currencies.map((currency) => [currency.iso_code, currency]))
  for (const code of codes) {
    const cleanCode = normalizeCurrencyCode(code)
    if (!byCode.has(cleanCode)) {
      byCode.set(cleanCode, {
        iso_code: cleanCode,
        name: cleanCode,
        symbol: '',
        type: 'currency',
      })
    }
  }
  return [...byCode.values()].sort((a, b) => a.iso_code.localeCompare(b.iso_code))
}

function currencyLabel(currency: FrankfurterCurrency): string {
  return `${currency.iso_code} — ${currency.name}`
}

function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError'
}

export function Fx() {
  const { data } = useFinance()
  const primaryCurrency = normalizeCurrencyCode(data.primaryCurrency)
  const [amount, setAmount] = useState(100)
  const [fromOverride, setFromOverride] = useState<string | null>(null)
  const [toOverride, setToOverride] = useState<string | null>(null)
  const [currencies, setCurrencies] = useState<FrankfurterCurrency[]>([])
  const [rate, setRate] = useState<FrankfurterRate | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)

  const defaultQuote = primaryCurrency === 'USD' ? 'EUR' : 'USD'
  const from = fromOverride ?? primaryCurrency
  const to = toOverride ?? (from === primaryCurrency ? defaultQuote : primaryCurrency)

  const currencyOptions = useMemo(
    () =>
      withSelectedCodes(
        currencies.length > 0 ? currencies : FALLBACK_FIAT_CURRENCIES,
        [from, to, primaryCurrency],
      ),
    [currencies, from, to, primaryCurrency],
  )

  useEffect(() => {
    const controller = new AbortController()
    let active = true
    fetchCurrencies(controller.signal)
      .then((values) => {
        if (active) setCurrencies(values)
      })
      .catch((fetchError: unknown) => {
        if (active && !isAbortError(fetchError)) setCurrencies([])
      })
    return () => {
      active = false
      controller.abort()
    }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    let active = true
    // oxlint-disable-next-line react/set-state-in-effect
    setLoading(true)
    // oxlint-disable-next-line react/set-state-in-effect
    setError('')

    fetchRate(from, to, controller.signal)
      .then((nextRate) => {
        if (active) setRate(nextRate)
      })
      .catch((fetchError: unknown) => {
        if (!active || isAbortError(fetchError)) return
        setRate(null)
        setError('Could not load the exchange rate. Check your connection and try again.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
      controller.abort()
    }
  }, [from, to, attempt])

  const swap = () => {
    setFromOverride(to)
    setToOverride(from)
  }

  const converted = rate ? amount * rate.rate : 0

  return (
    <div className="page-stack">
      <section className="panel">
        <div className="panel-header">
          <div>
            <span className="eyebrow">Currency exchange</span>
            <h2>FX converter</h2>
          </div>
        </div>

        <p className="muted">
          Convert between fiat currencies using reference rates from Frankfurter. Your conversion
          amount and financial data stay in this browser.
        </p>

        <div className="form-grid">
          <NumberField
            label="Amount"
            value={amount}
            onChange={setAmount}
            min={0}
            step={0.01}
            hint={`Enter an amount in ${from}.`}
          />
          <label className="field">
            <span>From</span>
            <select
              value={from}
              onChange={(event) => {
                const next = normalizeCurrencyCode(event.target.value)
                setFromOverride(next)
                if (next === to) setToOverride(from)
              }}
            >
              {currencyOptions.map((currency) => (
                <option key={currency.iso_code} value={currency.iso_code}>
                  {currencyLabel(currency)}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>To</span>
            <select
              value={to}
              onChange={(event) => {
                const next = normalizeCurrencyCode(event.target.value)
                setToOverride(next)
                if (next === from) setFromOverride(to)
              }}
            >
              {currencyOptions.map((currency) => (
                <option key={currency.iso_code} value={currency.iso_code}>
                  {currencyLabel(currency)}
                </option>
              ))}
            </select>
          </label>
          <div className="field">
            <span aria-hidden="true">&nbsp;</span>
            <button className="button secondary fx-swap-button" type="button" onClick={swap}>
              ⇄ Swap currencies
            </button>
          </div>
        </div>

        <div className="fx-rate-row">
          <strong>
            {rate
              ? `1 ${from} = ${formatRate(rate.rate)} ${to}`
              : loading
                ? 'Loading rate…'
                : 'Rate unavailable'}
          </strong>
          {rate ? <span>Reference rate date: {rate.date}</span> : null}
        </div>

        {error ? (
          <div className="inline-warning fx-error">
            <span>{error}</span>
            <button className="button secondary small" type="button" onClick={() => setAttempt((value) => value + 1)}>
              Retry
            </button>
          </div>
        ) : null}
      </section>

      <section className="panel narrow-panel">
        <div className="panel-header">
          <div>
            <span className="eyebrow">Result</span>
            <h2>Converted amount</h2>
          </div>
        </div>
        <div className="result-grid">
          <ResultTile
            label={`${formatNumber(amount)} ${from}`}
            value={rate ? formatCurrencyIn(converted, to) : '—'}
            emphasis
          />
          <ResultTile label="Exchange rate" value={rate ? formatRate(rate.rate) : '—'} />
        </div>
        <p className="muted">
          Frankfurter publishes reference rates from official sources once or a few times a day.
          These are not live quotes. The primary currency from Settings prefills the From currency.
        </p>
      </section>
    </div>
  )
}
