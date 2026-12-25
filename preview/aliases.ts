import { fileURLToPath } from 'node:url'

const resolve = (relativePath: string) =>
  fileURLToPath(new URL(relativePath, import.meta.url))

export type HostAlias = { find: RegExp | string; replacement: string }

export const hostAliases: HostAlias[] = [
  {
    find: 'views/components/etc/window-env',
    replacement: resolve('./adapters/window-env.tsx'),
  },
  {
    find: 'views/utils/selectors',
    replacement: resolve('./adapters/host-selectors.ts'),
  },
]
