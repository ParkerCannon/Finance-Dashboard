import { useEffect, useState, type ChangeEvent } from 'react'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { Modal } from '../components/Modal'
import { useFinance } from '../hooks/useFinance'
import { exportData, parseImportedData } from '../lib/exportImport'
import {
  FALLBACK_FIAT_CURRENCIES,
  fetchCurrencies,
  type FrankfurterCurrency,
} from '../lib/frankfurter'
import { normalizeCurrencyCode } from '../lib/formatters'
import { exportProfilePdf, type ProfilePdfTheme } from '../lib/profilePdf'
import { APP_VERSION } from '../version'

const rateFormatter = new Intl.NumberFormat('en-US', { maximumFractionDigits: 6 })

interface VersionInfo {
  version: string
  commit: string
  commitDate: string
  dirty: boolean
}

interface UpdateCheck {
  upToDate: boolean
  localCommit: string
  remoteCommit: string
}

interface UpdateResult {
  ok: boolean
  message: string
  output: string[]
}

function currencyOptionsFor(
  currencies: FrankfurterCurrency[],
  primaryCurrency: string,
): FrankfurterCurrency[] {
  const source = currencies.length > 0 ? currencies : FALLBACK_FIAT_CURRENCIES
  const options = [...source]
  if (!options.some((currency) => currency.iso_code === primaryCurrency)) {
    options.push({
      iso_code: primaryCurrency,
      name: primaryCurrency,
      symbol: '',
      type: 'currency',
    })
  }
  return options.sort((a, b) => a.iso_code.localeCompare(b.iso_code))
}

function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError'
}

const apiHeaders = {
  'Content-Type': 'application/json',
  'X-Finance-Dashboard': '1',
}

async function readJson<T>(response: Response): Promise<T> {
  if (!response.ok) {
    const body = await response.json().catch(() => ({}))
    throw new Error(body.error ?? `Request failed with status ${response.status}`)
  }
  return response.json() as Promise<T>
}

async function fetchVersion(): Promise<VersionInfo | null> {
  try {
    return await readJson<VersionInfo>(await fetch('/api/version'))
  } catch {
    return null
  }
}

export function Settings() {
  const { data, changePrimaryCurrency, replaceAll, resetAll } = useFinance()
  const [message, setMessage] = useState('')
  const [pdfDialogOpen, setPdfDialogOpen] = useState(false)
  const [currencyOptions, setCurrencyOptions] = useState<FrankfurterCurrency[]>([])
  const [convertingTo, setConvertingTo] = useState('')
  const [retryCurrency, setRetryCurrency] = useState('')
  const [currencyMessage, setCurrencyMessage] = useState('')
  const [currencyError, setCurrencyError] = useState('')
  const [versionInfo, setVersionInfo] = useState<VersionInfo | null>(null)
  const [updateCheck, setUpdateCheck] = useState<UpdateCheck | null>(null)
  const [updateOutput, setUpdateOutput] = useState<string[]>([])
  const [checking, setChecking] = useState(false)
  const [updating, setUpdating] = useState(false)
  const [confirmReset, setConfirmReset] = useState(false)
  const [confirmUpdate, setConfirmUpdate] = useState(false)
  const primaryCurrency = normalizeCurrencyCode(data.primaryCurrency)
  const converting = Boolean(convertingTo)

  useEffect(() => {
    let active = true
    const refreshVersion = () => {
      fetchVersion().then((info) => {
        if (active && info) setVersionInfo(info)
      })
    }

    refreshVersion()
    window.addEventListener('focus', refreshVersion)
    const handleVisibilityChange = () => {
      if (!document.hidden) refreshVersion()
    }
    document.addEventListener('visibilitychange', handleVisibilityChange)

    return () => {
      active = false
      window.removeEventListener('focus', refreshVersion)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    let active = true
    fetchCurrencies(controller.signal)
      .then((currencies) => {
        if (active) setCurrencyOptions(currencies)
      })
      .catch((fetchError: unknown) => {
        if (active && !isAbortError(fetchError)) setCurrencyOptions([])
      })
    return () => {
      active = false
      controller.abort()
    }
  }, [])

  const handleExport = () => {
    exportData(data)
    setMessage('Backup downloaded. Store it somewhere outside this project folder.')
  }

  const handleProfilePdf = async (theme: ProfilePdfTheme) => {
    setPdfDialogOpen(false)
    try {
      await exportProfilePdf(data, {
        versionLabel: versionInfo?.version ?? APP_VERSION,
        theme,
      })
      setMessage(
        `PDF profile downloaded in ${theme} mode. It was generated locally in your browser.`,
      )
    } catch {
      setMessage('Could not create the PDF profile. Try again.')
    }
  }

  const handleImport = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return
    try {
      const imported = await parseImportedData(await file.text())
      replaceAll(imported)
      setMessage('Backup imported successfully.')
    } catch {
      setMessage('Could not import that file. Make sure it is a Finance ThinkDash JSON backup.')
    } finally {
      event.target.value = ''
    }
  }

  const handleCurrencyChange = async (next: string) => {
    const target = normalizeCurrencyCode(next)
    if (converting || target === primaryCurrency) return

    setRetryCurrency(target)
    setConvertingTo(target)
    setCurrencyError('')
    setCurrencyMessage('')

    try {
      const rate = await changePrimaryCurrency(target)
      if (rate) {
        setCurrencyMessage(
          `Converted saved amounts at 1 ${rate.base} = ${rateFormatter.format(rate.rate)} ${rate.quote} (${rate.date}).`,
        )
        setRetryCurrency('')
      }
    } catch {
      setCurrencyError(
        `Could not load a ${primaryCurrency} → ${target} rate. Your currency and saved amounts are unchanged.`,
      )
    } finally {
      setConvertingTo('')
    }
  }

  const checkForUpdates = async () => {
    setChecking(true)
    setMessage('')
    try {
      const response = await fetch('/api/update-check')
      const result = await readJson<UpdateCheck>(response)
      setUpdateCheck(result)
      setMessage(result.upToDate ? 'You are up to date.' : 'A newer version is available on GitHub.')
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Update service is unavailable.')
    } finally {
      setChecking(false)
    }
  }

  const runUpdate = async () => {
    setConfirmUpdate(false)
    setUpdating(true)
    setUpdateOutput([])
    setMessage('')
    try {
      const response = await fetch('/api/update', {
        method: 'POST',
        headers: apiHeaders,
        body: '{}',
      })
      const result = await readJson<UpdateResult>(response)
      setUpdateOutput(result.output)
      setMessage(result.message)
      if (result.ok) {
        setUpdateCheck(null)
        setVersionInfo(await fetchVersion())
        window.setTimeout(() => window.location.reload(), 1200)
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Update failed.')
    } finally {
      setUpdating(false)
    }
  }

  return (
    <div className="page-stack">
      <section className="panel">
        <div className="panel-header">
          <div>
            <span className="eyebrow">Currency</span>
            <h2>Primary currency</h2>
          </div>
        </div>
        <div className="form-grid">
          <label className="field">
            <span>Display currency</span>
            <select
              value={primaryCurrency}
              disabled={converting}
              onChange={(event) => {
                void handleCurrencyChange(event.target.value)
              }}
            >
              {currencyOptionsFor(currencyOptions, primaryCurrency).map((currency) => (
                <option key={currency.iso_code} value={currency.iso_code}>
                  {currency.iso_code} — {currency.name}
                </option>
              ))}
            </select>
            {converting ? (
              <small>Converting saved amounts from {primaryCurrency} to {convertingTo}…</small>
            ) : (
              <small>
                Changing this converts saved amounts with the latest Frankfurter reference rate.
                Only currency codes are sent; your amounts stay local.
              </small>
            )}
          </label>
        </div>
        {currencyMessage ? <p className="inline-success">{currencyMessage}</p> : null}
        {currencyError ? (
          <div className="inline-warning fx-error">
            <span>{currencyError}</span>
            <button
              className="button secondary small"
              type="button"
              onClick={() => {
                void handleCurrencyChange(retryCurrency)
              }}
            >
              Retry
            </button>
          </div>
        ) : null}
      </section>

      <section className="panel">
        <div className="panel-header">
          <div>
            <span className="eyebrow">Backup</span>
            <h2>Your data stays local</h2>
          </div>
        </div>
        <p className="muted">
          Finance ThinkDash stores income, expenses, and settings only in this browser. Export a
          backup regularly. Need something shareable? Generate a polished PDF profile. Never commit
          backup files to the GitHub repository.
        </p>
        <div className="button-row">
          <button className="button primary" type="button" onClick={() => setPdfDialogOpen(true)}>
            Export PDF profile
          </button>
          <button className="button secondary" type="button" onClick={handleExport}>
            Export JSON backup
          </button>
          <label className="button secondary file-button">
            Import JSON backup
            <input type="file" accept=".json,application/json" onChange={handleImport} />
          </label>
        </div>
        {message ? <p className="inline-message">{message}</p> : null}
      </section>

      <section className="panel">
        <div className="panel-header">
          <div>
            <span className="eyebrow">Updates</span>
            <h2>Update from GitHub</h2>
          </div>
        </div>
        <div className="update-info">
          <div>
            <span>Local app version</span>
            <strong>{versionInfo?.version ?? APP_VERSION}</strong>
          </div>
          <div>
            <span>Local commit</span>
            <strong>{versionInfo?.commit ?? 'Unavailable'}</strong>
          </div>
          <div>
            <span>Remote commit</span>
            <strong>{updateCheck?.remoteCommit.slice(0, 12) ?? 'Not checked'}</strong>
          </div>
        </div>
        {versionInfo?.dirty ? (
          <p className="inline-warning">
            This working copy has local changes. The updater uses a fast-forward pull and will stop
            safely if those changes conflict.
          </p>
        ) : null}
        <div className="button-row">
          <button className="button secondary" type="button" disabled={checking || updating} onClick={checkForUpdates}>
            {checking ? 'Checking…' : 'Check for updates'}
          </button>
          <button
            className="button primary"
            type="button"
            disabled={updating || checking}
            onClick={() => setConfirmUpdate(true)}
          >
            {updating ? 'Updating…' : 'Update from GitHub'}
          </button>
        </div>
        {updateOutput.length > 0 ? (
          <pre className="update-log">{updateOutput.join('\n')}</pre>
        ) : null}
        <p className="muted">
          Updates run only on this computer through a localhost-only service. The FX converter and
          primary-currency conversion request reference rates from Frankfurter using only currency
          codes; they never send your amounts or saved financial data.
        </p>
      </section>

      <section className="panel danger-zone">
        <div className="panel-header">
          <div>
            <span className="eyebrow">Reset</span>
            <h2>Start over</h2>
          </div>
        </div>
        <p className="muted">
          Remove all locally stored income, expenses, categories, and emergency fund settings.
          Export a backup first if you may want it later.
        </p>
        <button className="button danger" type="button" onClick={() => setConfirmReset(true)}>
          Reset all local data
        </button>
      </section>

      {pdfDialogOpen ? (
        <Modal
          title="Export PDF profile"
          onClose={() => setPdfDialogOpen(false)}
          footer={
            <>
              <button className="button secondary" type="button" onClick={() => setPdfDialogOpen(false)}>
                Cancel
              </button>
              <button className="button secondary" type="button" onClick={() => void handleProfilePdf('dark')}>
                Dark mode
              </button>
              <button className="button primary" type="button" onClick={() => void handleProfilePdf('light')}>
                Light mode
              </button>
            </>
          }
        >
          <p>Choose a theme for the exported PDF. The file is generated locally in your browser.</p>
        </Modal>
      ) : null}

      {confirmReset ? (
        <ConfirmDialog
          title="Reset all local data?"
          message="This clears all data stored in this browser. It does not change the GitHub repository."
          confirmLabel="Reset data"
          onCancel={() => setConfirmReset(false)}
          onConfirm={() => {
            resetAll()
            setConfirmReset(false)
            setMessage('All local data has been reset.')
          }}
        />
      ) : null}

      {confirmUpdate ? (
        <ConfirmDialog
          title="Update from GitHub?"
          message="This will run git pull, reinstall dependencies, rebuild the app, and reload the page. Your browser-stored financial data will not be changed."
          confirmLabel="Update now"
          onCancel={() => setConfirmUpdate(false)}
          onConfirm={runUpdate}
        />
      ) : null}
    </div>
  )
}
