import { describe, expect, it } from 'vitest'
import {
  assertNoPortCollision,
  getApiProxyTarget,
  getRuntimePorts,
  proxyTargetForPort,
} from '../../config/ports.js'

describe('runtime port configuration', () => {
  it('keeps localhost defaults', () => {
    expect(getRuntimePorts({})).toEqual({
      host: '127.0.0.1',
      apiPort: 4173,
      vitePort: 5173,
      previewPort: 4173,
    })
  })

  it('reads each configured port and host', () => {
    expect(
      getRuntimePorts({
        HOST: '127.0.0.2',
        PORT: '7000',
        API_PORT: '7001',
        VITE_PORT: '7002',
        PREVIEW_PORT: '7003',
      }),
    ).toEqual({
      host: '127.0.0.2',
      apiPort: 7001,
      vitePort: 7002,
      previewPort: 7003,
    })
  })

  it('rejects invalid port values', () => {
    expect(() => getRuntimePorts({ VITE_PORT: 'abc' })).toThrow(/VITE_PORT/)
    expect(() => getRuntimePorts({ API_PORT: '0' })).toThrow(/API_PORT/)
    expect(() => getRuntimePorts({ PREVIEW_PORT: '65536' })).toThrow(/PREVIEW_PORT/)
    expect(() => getRuntimePorts({ PORT: '-1' })).toThrow(/API_PORT/)
  })

  it('detects dev and API port collisions', () => {
    expect(() =>
      assertNoPortCollision([
        { name: 'VITE_PORT', port: 5173 },
        { name: 'API_PORT', port: 5173 },
      ]),
    ).toThrow(/conflicts/)
  })

  it('proxies through loopback when binding to all interfaces', () => {
    expect(proxyTargetForPort('0.0.0.0', 4180)).toBe('http://127.0.0.1:4180')
    expect(getApiProxyTarget({ HOST: '0.0.0.0', PORT: '4181' })).toBe(
      'http://127.0.0.1:4181',
    )
  })
})
