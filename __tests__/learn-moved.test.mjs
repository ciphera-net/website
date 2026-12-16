import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

/**
 * The Learn articles moved to docs.ciphera.net in December 2026. Every /learn address is a permanent Tier 1 redirect
 * (next.config.ts, before proxy.ts and ahead of any CMS row), and nothing of the section stays on this site.
 */
const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const config = readFileSync(join(root, 'next.config.ts'), 'utf-8')

const rule = (source, destination) =>
  new RegExp(`\\{ source: '${source}', destination: '${destination}', permanent: true \\}`)

test('/learn, /learn/pulse/:slug and /learn/:path* are permanent redirects into docs.ciphera.net/pulse/audit', () => {
  assert.match(config, rule('/learn', 'https://docs\\.ciphera\\.net/pulse/audit'))
  assert.match(config, rule('/learn/pulse/:slug', 'https://docs\\.ciphera\\.net/pulse/audit/:slug'))
  assert.match(config, rule('/learn/:path\\*', 'https://docs\\.ciphera\\.net/pulse/audit'))
})

test('the specific article rule comes before the catch-all, and Tier 1 is spread ahead of the CMS redirects', () => {
  assert.ok(config.indexOf("source: '/learn/pulse/:slug'") < config.indexOf("source: '/learn/:path*'"))
  assert.ok(config.indexOf('...learnMoved,') < config.indexOf('...REDIRECTS,'))
})

test('nothing of the Learn section is left in the tree', () => {
  for (const gone of ['app/learn', 'content/learn', 'lib/learn.ts', 'lib/learn-articles.gen.ts', 'scripts/generate-learn-articles.ts']) {
    assert.ok(!existsSync(join(root, gone)), `${gone} still exists`)
  }
  assert.doesNotMatch(readFileSync(join(root, 'package.json'), 'utf-8'), /generate:learn/)
})
