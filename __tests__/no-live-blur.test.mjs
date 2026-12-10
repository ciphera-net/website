import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

/**
 * No live blur anywhere on the site (10-12-2026). Every glass surface is drawn solid: its own colour, fully opaque,
 * with no backdrop filter (a white tint takes its colour over the page's #0a0a0a).
 *
 * Why a test: on macOS in Low Power Mode a backdrop blur flickers where the page's movement starts and stops (the
 * header's band, its cluster and panels, the hero's and the closing bands' buttons). A headless browser never shows
 * it, so nothing else fails when a blur comes back: a Tailwind `backdrop-blur-*` on a new surface, a `backdrop-filter`
 * in a stylesheet, a style prop, or a Facet release that blurs a new surface.
 */

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const read = (p) => readFileSync(join(root, p), 'utf-8')

/** Where the site's own code lives: the pages, their parts, the stylesheets and the files it serves. */
const SCANNED = ['app', 'components', 'lib', 'styles', 'public'].filter((dir) => existsSync(join(root, dir)))
const SOURCE = /\.(?:tsx?|jsx?|mjs|cjs|css|html)$/

/** Comments may name a filter (the history above, "no backdrop-blur"); only code counts. */
function stripComments(source) {
  return source.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/(^|[^:'"`\\])\/\/[^\n]*/gm, '$1')
}

/** Each way a live blur is written, and what it is. Switched off (`none`, `backdrop-blur-none`), it passes. */
const LIVE_BLUR = [
  [/\bbackdrop-(?:blur|saturate|brightness|contrast|grayscale|hue-rotate|invert|opacity|sepia)\b(?!-none\b)/, 'a Tailwind backdrop utility'],
  [/(?:^|[\s'"`])backdrop-filter(?=[\s'"`])/m, 'the Tailwind backdrop-filter utility'],
  // The space after the colon sits INSIDE the lookahead: outside it, the pattern backs off the space and reads
  // " none" as not "none".
  [/backdrop-filter\s*:(?!\s*none\s*(?:!important\s*)?[;"'`}\n])/, 'a backdrop-filter other than none'],
  [/[bB]ackdropFilter\s*:(?!\s*['"`]none['"`])/, 'a backdropFilter style other than none'],
]

/** What in a file's code draws a live blur: one line per kind found, empty when none. */
function liveBlurs(source) {
  const code = stripComments(source)
  return LIVE_BLUR.filter(([pattern]) => pattern.test(code)).map(([, what]) => what)
}

/** A stylesheet's innermost rules (a rule inside @media included), comments removed. */
function rules(css) {
  return [...stripComments(css).matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({
    selectors: m[1].split(',').map((s) => s.trim()).filter(Boolean),
    body: m[2],
  }))
}

const blurs = (body) => /backdrop-filter\s*:(?!\s*none\b)/.test(body)
const OPAQUE = /background-color:\s*rgb\((?:var\(--[\w-]+\)|\d+ \d+ \d+)\);/

test('the guard catches each way of writing a blur, and passes one switched off (control)', () => {
  assert.deepEqual(liveBlurs("barGlass: 'border border-white/[0.08] bg-[#0f0f0f]/55 backdrop-blur-xl backdrop-saturate-150',"), ['a Tailwind backdrop utility'])
  assert.deepEqual(liveBlurs('<a className="bg-white/[0.04] px-6 backdrop-blur-md hover:bg-white/[0.08]">'), ['a Tailwind backdrop utility'])
  assert.deepEqual(liveBlurs('.band {\n  -webkit-backdrop-filter: blur(24px) saturate(1.5);\n}'), ['a backdrop-filter other than none'])
  assert.deepEqual(liveBlurs("style={{ backdropFilter: 'blur(8px)' }}"), ['a backdropFilter style other than none'])
  assert.deepEqual(liveBlurs('.sheet { backdrop-filter: none; -webkit-backdrop-filter: none; }'), [])
  assert.deepEqual(liveBlurs('<div className="backdrop-blur-none">'), [])
  assert.deepEqual(liveBlurs('/* glass: translucent + backdrop-blur, white CTA */'), [])
})

test('no file of the site draws a live blur', () => {
  const found = []
  const walk = (dir) => {
    for (const name of readdirSync(join(root, dir))) {
      if (name === 'node_modules' || name === '__tests__' || name.startsWith('.')) continue
      const rel = join(dir, name)
      if (statSync(join(root, rel)).isDirectory()) walk(rel)
      else if (SOURCE.test(name) && !/\.test\.[cm]?[jt]sx?$/.test(name)) {
        for (const what of liveBlurs(read(rel))) found.push(`${rel}: ${what}`)
      }
    }
  }
  for (const top of SCANNED) walk(top)
  assert.deepEqual(found, [])
})

/** The stylesheet's switch-off for one of Facet's selectors: no backdrop filter, an opaque fill. */
function switchedOff(ours, selector) {
  const body = ours.filter((r) => r.selectors.includes(`html:root ${selector}`)).map((r) => r.body).join('\n')
  return body.includes('-webkit-backdrop-filter: none;') && body.includes('backdrop-filter: none;') && OPAQUE.test(body)
}

test('Facet\'s three glass classes are switched off behind html:root and filled opaque', () => {
  // Facet 0.4 draws them at 75% over a 40 px blur. This holds wherever the tests run, CI included, which runs them
  // without node_modules: the test below, which reads Facet's installed sheet, cannot run there.
  const ours = rules(read('styles/globals.css'))
  assert.deepEqual(['.facet-glass', '.facet-glass-layer::before', '.facet-glass-dark'].filter((s) => !switchedOff(ours, s)), [])
})

test('every blurred rule of Facet\'s installed sheet is switched off too, a new one included', (t) => {
  let sheet
  try {
    sheet = createRequire(join(root, 'package.json')).resolve('@ciphera-net/facet/styles')
  } catch {
    t.skip('Facet is not installed here (CI runs the tests without node_modules); the test above still holds')
    return
  }
  const ours = rules(read('styles/globals.css'))
  const blurred = [...new Set(rules(readFileSync(sheet, 'utf-8')).filter((r) => blurs(r.body)).flatMap((r) => r.selectors))]
  assert.deepEqual(blurred.filter((selector) => !switchedOff(ours, selector)), [])
  // Control: the sheet's reader finds a blurred rule.
  assert.deepEqual(rules('.a { backdrop-filter: blur(40px); }\n.b { backdrop-filter: none; }').filter((r) => blurs(r.body)).flatMap((r) => r.selectors), ['.a'])
})
