interface IConfig {
  get: <T = any>(path: string, defaultValue?: T) => T
  set: (path: string, value?: any) => void
}

interface ToastOptions {
  type?: string
  intent?: string
  title?: string
}

interface GameResponseDetail {
  method?: string
  path?: string
  body?: Record<string, any>
  postBody?: Record<string, any>
  time?: number
}

declare var config: IConfig

interface Window {
  ROOT: string
  APPDATA_PATH: string
  config: IConfig
  language: string
  getStore: (path?: string) => any
  isMain: boolean
  toast?: (message: string, options?: ToastOptions) => void
  success?: (message: string, options?: ToastOptions) => void
}

interface WindowEventMap {
  'game.response': CustomEvent<GameResponseDetail>
}
