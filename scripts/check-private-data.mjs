import { readdirSync, readFileSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'

const root = resolve(process.cwd())
const excludedDirectories = new Set(['.git', 'node_modules', 'dist', 'coverage', '.vite'])
const allowedJsonFiles = new Set([
  'package.json',
  'package-lock.json',
  'tsconfig.json',
  'tsconfig.app.json',
  'tsconfig.node.json',
  '.oxlintrc.json',
])
const forbiddenPathParts = ['backups', 'exports', 'data', 'screenshots']
const financeMarkers = ['monthlyTakeHome', 'currentSavings', 'expenses']

const problems = []
let fileCount = 0

function walk(directory) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const fullPath = join(directory, entry.name)
    const relativePath = relative(root, fullPath).replaceAll('\\', '/')

    if (entry.isDirectory()) {
      if (!excludedDirectories.has(entry.name)) walk(fullPath)
      continue
    }

    if (!entry.isFile()) continue
    fileCount += 1

    const lowerName = entry.name.toLowerCase()
    const pathParts = relativePath.toLowerCase().split('/')

    if (lowerName.includes('finance-dashboard-backup-') || lowerName.startsWith('.env')) {
      problems.push(`${relativePath}: looks like a private backup or environment file`)
      continue
    }

    if (pathParts.slice(0, -1).some((part) => forbiddenPathParts.includes(part))) {
      problems.push(`${relativePath}: lives in a directory reserved for private local files`)
      continue
    }

    if (entry.name.endsWith('.json') && !allowedJsonFiles.has(entry.name)) {
      const contents = readFileSync(fullPath, 'utf8')
      if (financeMarkers.every((marker) => contents.includes(marker))) {
        problems.push(`${relativePath}: looks like an exported finance data file`)
      }
    }
  }
}

walk(root)

if (problems.length > 0) {
  console.error('Privacy check failed:')
  for (const problem of problems) console.error(`  - ${problem}`)
  process.exit(1)
}

console.log(`Privacy check passed. Scanned ${fileCount} files; no private finance data found.`)
