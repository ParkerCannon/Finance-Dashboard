import { useEffect, useState, type ChangeEvent } from 'react'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { useFinance } from '../hooks/useFinance'
import { exportData, parseImportedData } from '../lib/exportImport'
import { APP_VERSION } from '../version'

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
  const { data, replaceAll, resetAll } = useFinance()
  const [message, setMessage] = useState('')
  const [versionInfo, setVersionInfo] = useState<VersionInfo | null>(null)
  const [updateCheck, setUpdateCheck] = useState<UpdateCheck | null>(null)
  const [updateOutput, setUpdateOutput] = useState<string[]>([])
  const [checking, setChecking] = useState(false)
  const [updating, setUpdating] = useState(false)
  const [confirmReset, setConfirmReset] = useState(false)
  const [confirmUpdate, setConfirmUpdate] = useState(false)

  useEffect(() => {
    let active = true
    fetchVersion().then((info) => {
      if (active) setVersionInfo(info)
    })
    return () => {
      active = false
    }
  }, [])

  const handleExport = () => {
    exportData(data)
    setMessage('Backup downloaded. Store it somewhere outside this project folder.')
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
            <span className="eyebrow">Backup</span>
            <h2>Your data stays local</h2>
          </div>
        </div>
        <p className="muted">
          Finance ThinkDash stores income, expenses, and settings only in this browser. Export a
          backup regularly. Never commit backup files to the GitHub repository.
        </p>
        <div className="button-row">
          <button className="button primary" type="button" onClick={handleExport}>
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
            <strong>{updateCheck?.remoteCommit ?? 'Not checked'}</strong>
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
          Updates run only on this computer through a localhost-only service. The app sends no
          financial data to GitHub or anywhere else.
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
