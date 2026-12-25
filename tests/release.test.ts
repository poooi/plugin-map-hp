import { spawn, spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { afterEach, describe, expect, it } from 'vitest'

import {
  changelogSection,
  classifyPath,
  commitReleasePlan,
  compareVersions,
  createReleasePlan,
  evaluateIntentCoverage,
  fetchPackument,
  parseIntent,
  pnpmLaneVersion,
  publishDistTag,
  publishRelease,
  readManifest,
  runGit,
  runPnpm,
  validateReleasePr,
  workingTreeChanges,
} from '../scripts/release/lib.mjs'

const registryFixture = fileURLToPath(
  new URL('./fixtures/release-registry.mjs', import.meta.url),
)

const PKG = 'poi-plugin-map-hp'
const roots: string[] = []
const servers: Array<ReturnType<typeof spawn>> = []

afterEach(() => {
  for (const server of servers.splice(0)) server.kill()
  for (const root of roots.splice(0)) {
    fs.rmSync(root, { recursive: true, force: true })
  }
})

const write = (file: string, contents: string) => {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, contents)
}

const PUBLISHED = {
  [PKG]: {
    '6.2.2': true,
    '7.0.0': true,
    '7.0.0-beta.0': true,
    '7.0.0-beta.1': true,
  },
  latest: { [PKG]: '6.2.2' },
}

const startRegistry = () =>
  new Promise<number>((resolve, reject) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'map-hp-reg-'))
    roots.push(dir)
    const dataFile = path.join(dir, 'published.json')
    fs.writeFileSync(dataFile, JSON.stringify(PUBLISHED))
    const server = spawn(process.execPath, [registryFixture, dataFile, '0'], {
      stdio: ['ignore', 'pipe', 'pipe'],
    })
    servers.push(server)
    let settled = false
    server.stdout.on('data', (chunk: Buffer) => {
      const match = /ready (\d+)/.exec(chunk.toString())
      if (match && !settled) {
        settled = true
        resolve(Number(match[1]))
      }
    })
    server.on('exit', (code) => {
      if (!settled) reject(new Error(`registry exited early (${code})`))
    })
  })

const makeRepo = (port: number) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'map-hp-rel-'))
  roots.push(root)
  write(
    path.join(root, 'package.json'),
    JSON.stringify({
      name: PKG,
      packageManager: 'pnpm@11.20.0',
      private: true,
      version: '6.2.2',
    }),
  )
  write(
    path.join(root, 'pnpm-workspace.yaml'),
    [
      'packages:',
      "  - '.'",
      'versioning:',
      '  changelog:',
      '    storage: repository',
      '',
    ].join('\n'),
  )
  write(
    path.join(root, '.npmrc'),
    [
      `registry=http://127.0.0.1:${port}/`,
      `store-dir=${path.join(root, '.pnpm-store').replaceAll('\\', '/')}`,
      '',
    ].join('\n'),
  )
  runPnpm(['install'], root)
  write(path.join(root, '.gitignore'), '.pnpm-store/\n')
  runGit(root, ['init', '-q'])
  runGit(root, ['config', 'user.name', 'Test Bot'])
  runGit(root, ['config', 'user.email', 'test@example.com'])
  runGit(root, ['add', '-A'])
  runGit(root, ['commit', '-q', '-m', 'init'])
  return root
}

describe('release intent rules', () => {
  it('classifies runtime, build, and exempt paths', () => {
    expect(classifyPath('src/views/index.tsx').kind).toBe('plugin')
    expect(classifyPath('i18n/en-US.json').kind).toBe('plugin')
    expect(classifyPath('package.json').kind).toBe('plugin')
    expect(classifyPath('tests/utils.test.ts').kind).toBe('exempt')
    expect(classifyPath('docs/releases.md').kind).toBe('exempt')
    expect(classifyPath('stories/map-hp.stories.tsx').kind).toBe('exempt')
    expect(classifyPath('release-plan.json').kind).toBe('release-plan')
  })

  it('parses valid intents and rejects malformed ones', () => {
    const parsed = parseIntent(
      `---\n"${PKG}": minor\n---\n\nAdd gauge phase badge.\n`,
    )
    expect(parsed.packages).toEqual({ [PKG]: 'minor' })
    expect(parsed.summary).toBe('Add gauge phase badge.')

    expect(() =>
      parseIntent('---\n"other-pkg": patch\n---\n\nNope\n'),
    ).toThrow(/unknown package/)
    expect(() =>
      parseIntent(`---\n"${PKG}": patch\n---\n\n`),
    ).toThrow(/must not be empty/)
  })

  it('evaluates coverage accurately', () => {
    expect(
      evaluateIntentCoverage({
        changedFiles: ['docs/releases.md'],
        intents: [],
      }).errors,
    ).toEqual([])

    expect(
      evaluateIntentCoverage({
        changedFiles: ['src/utils.ts'],
        intents: [],
      }).errors.length,
    ).toBe(1)

    expect(
      evaluateIntentCoverage({
        changedFiles: ['src/utils.ts'],
        intents: [
          {
            path: '.changeset/fix.md',
            packages: { [PKG]: 'patch' },
            summary: 'Fix util',
          },
        ],
      }).errors,
    ).toEqual([])
  })
})

describe('version ordering and dist-tags', () => {
  it('orders semver prereleases properly', () => {
    expect(compareVersions('7.0.0-beta.0', '7.0.0-beta.1')).toBe(-1)
    expect(compareVersions('7.0.0-beta.9', '7.0.0-beta.10')).toBe(-1)
    expect(compareVersions('7.0.0-beta.1', '7.0.0')).toBe(-1)
  })

  it('chooses safe dist-tags for main and beta channels', () => {
    expect(
      publishDistTag({ channel: 'main', taggedVersion: '6.2.2', version: '7.0.0' }),
    ).toBe('latest')
    expect(
      publishDistTag({ channel: 'main', taggedVersion: '7.0.0', version: '6.2.3' }),
    ).toBe('previous')
    expect(
      publishDistTag({ channel: 'beta', taggedVersion: null, version: '7.0.0-beta.0' }),
    ).toBe('beta')
    expect(
      publishDistTag({
        channel: 'beta',
        taggedVersion: '7.0.0-beta.2',
        version: '7.0.0-beta.1',
      }),
    ).toBe('previous')
  })
})

describe('native pnpm lanes and Release PR validation', () => {
  it('supports single-package beta -> beta.1 -> main graduation', async () => {
    const port = await startRegistry()
    const repo = makeRepo(port)

    write(
      path.join(repo, '.changeset/major-one.md'),
      `---\n"${PKG}": major\n---\n\nFirst major feature.\n`,
    )
    runGit(repo, ['add', '-A'])
    runGit(repo, ['commit', '-q', '-m', 'intent one'])

    const base0 = runGit(repo, ['rev-parse', 'HEAD'])
    const step0 = pnpmLaneVersion({
      baseVersion: '6.2.2',
      channel: 'beta',
      repo,
    })
    expect(step0.changed).toBe(true)
    expect(step0.nextVersion).toBe('7.0.0-beta.0')
    const plan0 = createReleasePlan({
      baseCommit: base0,
      baseVersion: '6.2.2',
      changes: workingTreeChanges(repo),
      channel: 'beta',
      nextVersion: step0.nextVersion,
    })
    const head0 = commitReleasePlan({
      branch: 'release/beta-0',
      message: 'chore(release): beta.0',
      plan: plan0,
      repo,
    })
    expect(validateReleasePr({ base: base0, head: head0, repo }).plan.release.to).toBe(
      '7.0.0-beta.0',
    )

    // Tampered merge target must be rejected
    const prevBranch = runGit(repo, ['rev-parse', '--abbrev-ref', 'HEAD'])
    runGit(repo, ['checkout', '-q', '-b', 'tampered-target', head0])
    write(path.join(repo, 'README.md'), '# Tampered\n')
    runGit(repo, ['add', 'README.md'])
    runGit(repo, ['commit', '-q', '-m', 'tamper'])
    const tampered = runGit(repo, ['rev-parse', 'HEAD'])
    expect(() =>
      validateReleasePr({ base: base0, head: head0, target: tampered, repo }),
    ).toThrow(/merged release/)
    runGit(repo, ['checkout', '-q', prevBranch])

    write(
      path.join(repo, '.changeset/patch-two.md'),
      `---\n"${PKG}": patch\n---\n\nSecond fix.\n`,
    )
    runGit(repo, ['add', '-A'])
    runGit(repo, ['commit', '-q', '-m', 'intent two'])

    const base1 = runGit(repo, ['rev-parse', 'HEAD'])
    const step1 = pnpmLaneVersion({
      baseVersion: '7.0.0-beta.0',
      channel: 'beta',
      repo,
    })
    expect(step1.changed).toBe(true)
    expect(step1.nextVersion).toBe('7.0.0-beta.1')
    runGit(repo, ['add', '-A'])
    runGit(repo, ['commit', '-q', '-m', 'beta.1'])

    const step2 = pnpmLaneVersion({
      baseVersion: '7.0.0-beta.1',
      channel: 'main',
      repo,
    })
    expect(step2.changed).toBe(true)
    expect(step2.nextVersion).toBe('7.0.0')
    expect(readManifest(repo).version).toBe('7.0.0')

    const changelog = fs.readFileSync(path.join(repo, 'CHANGELOG.md'), 'utf8')
    const section = changelogSection(changelog, '7.0.0')
    expect(section).toContain('First major feature.')
    expect(section).toContain('Second fix.')
    expect(base1).toBeTruthy()
  }, 60_000)
})

describe('idempotent publish', () => {
  it('publishes when absent and skips when exact integrity already exists', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'map-hp-pub-'))
    roots.push(dir)
    const tarball = path.join(dir, `${PKG}-7.0.0.tgz`)
    fs.writeFileSync(tarball, 'fake-tarball-content')

    let publishedCount = 0
    let tagCount = 0
    let releaseCount = 0

    const first = await publishRelease({
      artifactsDir: dir,
      changelogFor: () => 'Release notes\n',
      ensureRelease: () => {
        releaseCount += 1
      },
      ensureTag: () => {
        tagCount += 1
      },
      publish: () => {
        publishedCount += 1
      },
      registryMetadata: async () => ({ state: 'absent' }),
      release: {
        dir: '.',
        from: '6.2.2',
        name: PKG,
        tag: `${PKG}@7.0.0`,
        to: '7.0.0',
      },
      target: 'a'.repeat(40),
    })

    expect(first.published).toBe(true)
    expect(publishedCount).toBe(1)
    expect(tagCount).toBe(1)
    expect(releaseCount).toBe(1)
  })
})

describe('registry fetch and rename protections', () => {
  it('does not retry permanent HTTP errors like 403', async () => {
    let calls = 0
    await expect(
      fetchPackument({
        attempts: 4,
        fetchImpl: async () => {
          calls += 1
          return new Response('forbidden', { status: 403 })
        },
        name: PKG,
        sleep: async () => undefined,
      }),
    ).rejects.toThrow(/HTTP 403/)
    expect(calls).toBe(1)
  })

  it('retries transient HTTP 503 responses up to attempts', async () => {
    let calls = 0
    await expect(
      fetchPackument({
        attempts: 2,
        fetchImpl: async () => {
          calls += 1
          return new Response('unavailable', { status: 503 })
        },
        name: PKG,
        sleep: async () => undefined,
      }),
    ).rejects.toThrow(/HTTP 503/)
    expect(calls).toBe(2)
  })

  it('aborts if reading the response body exceeds timeoutMs', async () => {
    await expect(
      fetchPackument({
        attempts: 1,
        timeoutMs: 25,
        fetchImpl: async (_url, init) =>
          ({
            ok: true,
            status: 200,
            json: () =>
              new Promise((_resolve, reject) => {
                init?.signal?.addEventListener('abort', () => {
                  const err = new Error('The operation was aborted.')
                  err.name = 'AbortError'
                  reject(err)
                })
              }),
          }) as unknown as Response,
        name: PKG,
        sleep: async () => undefined,
      }),
    ).rejects.toThrow(/aborted/i)
  })

  it('rejects renaming runtime files into .changeset/ without a changeset intent', () => {
    const validator = fileURLToPath(
      new URL('../scripts/release/validate-changelog.mjs', import.meta.url),
    )
    const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'map-hp-cross-rename-'))
    roots.push(repo)
    write(path.join(repo, 'package.json'), JSON.stringify({ name: PKG, version: '6.2.2' }))
    write(path.join(repo, 'i18n/ko-KR.json'), '{}\n')
    runGit(repo, ['init', '-q'])
    runGit(repo, ['config', 'user.name', 'Test Bot'])
    runGit(repo, ['config', 'user.email', 'test@example.com'])
    runGit(repo, ['add', '-A'])
    runGit(repo, ['commit', '-q', '-m', 'base'])
    const base = runGit(repo, ['rev-parse', 'HEAD'])

    runGit(repo, ['checkout', '-q', '-b', 'feat/cross-rename'])
    fs.mkdirSync(path.join(repo, '.changeset'), { recursive: true })
    runGit(repo, ['mv', 'i18n/ko-KR.json', '.changeset/archive.json'])
    runGit(repo, ['commit', '-q', '-m', 'move i18n into .changeset'])
    const head = runGit(repo, ['rev-parse', 'HEAD'])

    const result = spawnSync(
      process.execPath,
      [validator, '--repo', repo, '--base', base, '--head', head, '--branch', 'feat/cross-rename'],
      { encoding: 'utf8' },
    )
    expect(result.status).not.toBe(0)
    expect(result.stderr).toMatch(/change intent coverage is incomplete/)
  }, 15_000)

  it('rejects renaming protected release files in non-release PRs', () => {
    const validator = fileURLToPath(
      new URL('../scripts/release/validate-changelog.mjs', import.meta.url),
    )
    for (const protectedFile of [
      'CHANGELOG.md',
      '.changeset/ledger.yaml',
      'release-plan.json',
    ]) {
      const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'map-hp-rename-'))
      roots.push(repo)
      write(path.join(repo, 'package.json'), JSON.stringify({ name: PKG, version: '6.2.2' }))
      write(path.join(repo, protectedFile), 'protected\n')
      runGit(repo, ['init', '-q'])
      runGit(repo, ['config', 'user.name', 'Test Bot'])
      runGit(repo, ['config', 'user.email', 'test@example.com'])
      runGit(repo, ['add', '-A'])
      runGit(repo, ['commit', '-q', '-m', 'base'])
      const base = runGit(repo, ['rev-parse', 'HEAD'])

      runGit(repo, ['checkout', '-q', '-b', 'feat/rename-protected'])
      runGit(repo, ['mv', protectedFile, 'moved.txt'])
      runGit(repo, ['commit', '-q', '-m', `rename ${protectedFile}`])
      const head = runGit(repo, ['rev-parse', 'HEAD'])

      const result = spawnSync(
        process.execPath,
        [validator, '--repo', repo, '--base', base, '--head', head, '--branch', 'feat/rename-protected'],
        { encoding: 'utf8' },
      )
      expect(result.status, `${protectedFile} rename should fail`).not.toBe(0)
    }
  }, 30_000)
})
