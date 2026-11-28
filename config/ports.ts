export const DEFAULT_HOST = '127.0.0.1'
export const DEFAULT_API_PORT = 4173
export const DEFAULT_VITE_PORT = 5173
export const DEFAULT_PREVIEW_PORT = 4173

export type PortEnvironment = Record<string, string | undefined>

export interface RuntimePorts {
  host: string
  apiPort: number
  vitePort: number
  previewPort: number
}

function readPort(name: string, rawValue: string | undefined, fallback: number): number {
  if (rawValue === undefined || rawValue === '') return fallback
  if (!/^\d+$/.test(rawValue)) {
    throw new Error(`${name} must be an integer between 1 and 65535.`)
  }

  const port = Number(rawValue)
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`${name} must be an integer between 1 and 65535.`)
  }
  return port
}

function readHost(rawValue: string | undefined): string {
  const host = rawValue?.trim()
  return host || DEFAULT_HOST
}

export function getRuntimePorts(env: PortEnvironment): RuntimePorts {
  return {
    host: readHost(env.HOST),
    apiPort: readPort('API_PORT', env.API_PORT ?? env.PORT, DEFAULT_API_PORT),
    vitePort: readPort('VITE_PORT', env.VITE_PORT, DEFAULT_VITE_PORT),
    previewPort: readPort('PREVIEW_PORT', env.PREVIEW_PORT, DEFAULT_PREVIEW_PORT),
  }
}

export function assertNoPortCollision(
  ports: Array<{ name: string; port: number }>,
): void {
  const seen = new Map<number, string>()
  for (const { name, port } of ports) {
    const existing = seen.get(port)
    if (existing) {
      throw new Error(`${name} (${port}) conflicts with ${existing} (${port}).`)
    }
    seen.set(port, name)
  }
}

export function getProxyHost(host: string): string {
  return host === '0.0.0.0' || host === '::' ? DEFAULT_HOST : host
}

export function proxyTargetForPort(host: string, port: number): string {
  return `http://${getProxyHost(host)}:${port}`
}

export function getApiProxyTarget(env: PortEnvironment): string {
  const { host, apiPort } = getRuntimePorts(env)
  return proxyTargetForPort(host, apiPort)
}
