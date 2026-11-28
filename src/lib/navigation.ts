import { SAVINGS_ALLOCATION_PREFIX } from './calculations'

export function getParentPath(pathname: string): string {
  const cleanPath = pathname.split(/[?#]/, 1)[0].replace(/\/+$/, '')
  if (!cleanPath || cleanPath === '/') return '/'

  const segments = cleanPath.split('/').filter(Boolean)
  if (segments[0] === 'calculators') {
    return segments.length > 1 ? '/calculators' : '/'
  }

  return '/'
}

export function allocationNavigationHref(allocationId: string): string | null {
  if (allocationId === 'loan') return '/calculators/loan'
  if (allocationId === 'mortgage') return '/calculators/mortgage'
  if (allocationId.startsWith(SAVINGS_ALLOCATION_PREFIX)) {
    const goalId = allocationId.slice(SAVINGS_ALLOCATION_PREFIX.length)
    return goalId
      ? `/calculators/discretionary-savings?goal=${encodeURIComponent(goalId)}`
      : null
  }
  return null
}
