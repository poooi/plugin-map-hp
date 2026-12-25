import { afterEach } from 'vitest'

const emptyStore = {}

const poiWindow = {
  APPDATA_PATH: '/tmp/map-hp-test',
  ROOT: '/tmp/map-hp-test',
  config: {
    get: <T = any>(_path: string, defaultValue?: T): T => defaultValue as T,
    set: () => undefined,
  },
  getStore: () => emptyStore,
  isMain: false,
  language: 'en-US',
  toast: () => undefined,
  success: () => undefined,
}

if (typeof window !== 'undefined' && typeof window.document !== 'undefined') {
  Object.assign(window, poiWindow)
} else {
  ;(globalThis as any).window = poiWindow
}

afterEach(() => {
  if (typeof window !== 'undefined') {
    window.config = poiWindow.config
    window.toast = poiWindow.toast
    window.success = poiWindow.success
  }
})
