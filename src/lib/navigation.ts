export function getParentPath(pathname: string): string {
  const cleanPath = pathname.split(/[?#]/, 1)[0].replace(/\/+$/, '')
  if (!cleanPath || cleanPath === '/') return '/'

  const segments = cleanPath.split('/').filter(Boolean)
  if (segments[0] === 'calculators') {
    return segments.length > 1 ? '/calculators' : '/'
  }

  return '/'
}
